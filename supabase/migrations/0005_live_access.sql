-- Secure live enrollment, non-recursive policies, and atomic admin operations.
-- Apply after 0001-0004. No accounts or sample data are created here.
BEGIN;

GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, UPDATE ON public.users, public.classes TO authenticated;
GRANT SELECT ON public.class_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assignments TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_task_status, public.notification_preferences TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT SELECT ON public.users, public.classes, public.class_members, public.assignments, public.notification_preferences TO service_role;
GRANT SELECT, UPDATE ON public.push_subscriptions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_jobs TO service_role;

CREATE OR REPLACE FUNCTION public.current_class_role(target_class uuid)
RETURNS public.user_role LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp AS $$
  SELECT role FROM public.class_members
  WHERE class_id = target_class AND user_id = auth.uid() AND status = 'active';
$$;
REVOKE ALL ON FUNCTION public.current_class_role(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_class_role(uuid) TO authenticated;

DROP POLICY IF EXISTS class_members_select ON public.class_members;
CREATE POLICY class_members_select ON public.class_members FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.current_class_role(class_id) IN ('admin', 'cr', 'gr'));

DROP POLICY IF EXISTS classes_member_select ON public.classes;
CREATE POLICY classes_member_select ON public.classes FOR SELECT TO authenticated
USING (public.current_class_role(id) IS NOT NULL);
DROP POLICY IF EXISTS classes_admin_update ON public.classes;
CREATE POLICY classes_admin_update ON public.classes FOR UPDATE TO authenticated
USING (public.current_class_role(id) = 'admin')
WITH CHECK (public.current_class_role(id) = 'admin');

DROP POLICY IF EXISTS assignments_member_select ON public.assignments;
DROP POLICY IF EXISTS assignments_privileged_write ON public.assignments;
CREATE POLICY assignments_member_select ON public.assignments FOR SELECT TO authenticated
USING (public.current_class_role(class_id) IS NOT NULL);
CREATE POLICY assignments_publish ON public.assignments FOR INSERT TO authenticated
WITH CHECK (author_id = auth.uid() AND public.current_class_role(class_id) IN ('admin', 'cr', 'gr')
  AND EXISTS (SELECT 1 FROM public.classes WHERE id = class_id AND status = 'active'));
CREATE POLICY assignments_edit ON public.assignments FOR UPDATE TO authenticated
USING (public.current_class_role(class_id) IN ('admin', 'cr', 'gr')
  AND EXISTS (SELECT 1 FROM public.classes WHERE id = class_id AND status = 'active'))
WITH CHECK (public.current_class_role(class_id) IN ('admin', 'cr', 'gr')
  AND EXISTS (SELECT 1 FROM public.classes WHERE id = class_id AND status = 'active'));
CREATE POLICY assignments_purge ON public.assignments FOR DELETE TO authenticated
USING (lifecycle = 'cancelled' AND public.current_class_role(class_id) = 'admin');

DROP POLICY IF EXISTS user_task_status_owner ON public.user_task_status;
CREATE POLICY user_task_status_owner_select ON public.user_task_status FOR SELECT TO authenticated
USING (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.assignments a WHERE a.id = assignment_id));
CREATE POLICY user_task_status_owner_insert ON public.user_task_status FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.assignments a JOIN public.classes c ON c.id = a.class_id
  WHERE a.id = assignment_id AND a.lifecycle = 'active' AND c.status = 'active'));
CREATE POLICY user_task_status_owner_update ON public.user_task_status FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.assignments a JOIN public.classes c ON c.id = a.class_id
  WHERE a.id = assignment_id AND a.lifecycle = 'active' AND c.status = 'active'));

CREATE OR REPLACE FUNCTION public.class_roster(target_class uuid)
RETURNS TABLE(id uuid, user_id uuid, display_name text, email text, role public.user_role, joined_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT cm.id, cm.user_id, u.display_name,
    CASE WHEN public.current_class_role(target_class) = 'admin' OR cm.user_id = auth.uid() THEN u.email ELSE NULL END,
    cm.role, cm.joined_at
  FROM public.class_members cm JOIN public.users u ON u.id = cm.user_id
  WHERE cm.class_id = target_class AND cm.status = 'active'
    AND public.current_class_role(target_class) IS NOT NULL
    AND (public.current_class_role(target_class) IN ('admin', 'cr', 'gr') OR cm.user_id = auth.uid() OR cm.role IN ('admin', 'cr', 'gr'));
$$;
REVOKE ALL ON FUNCTION public.class_roster(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.class_roster(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.join_cohort(invite text)
RETURNS public.classes LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE cohort public.classes; existing public.class_members;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  -- Serialize enrollment by user; preserve an existing representative/admin role.
  PERFORM 1 FROM public.users WHERE id = auth.uid() FOR UPDATE;
  SELECT * INTO cohort FROM public.classes WHERE invite_code = upper(trim(invite)) FOR UPDATE;
  IF cohort.id IS NULL THEN RAISE EXCEPTION 'Invite code not found'; END IF;
  IF cohort.status <> 'active' THEN RAISE EXCEPTION 'This class is archived'; END IF;
  SELECT * INTO existing FROM public.class_members WHERE class_id = cohort.id AND user_id = auth.uid();
  IF existing.status = 'active' THEN RETURN cohort; END IF;
  IF existing.status = 'removed' THEN RAISE EXCEPTION 'Your membership was removed. Contact your class administrator.'; END IF;
  IF EXISTS (SELECT 1 FROM public.class_members cm JOIN public.classes c ON c.id = cm.class_id
    WHERE cm.user_id = auth.uid() AND cm.status = 'active' AND c.status = 'active')
  THEN RAISE EXCEPTION 'You already have an active class'; END IF;
  INSERT INTO public.class_members(class_id, user_id, role, status) VALUES (cohort.id, auth.uid(), 'student', 'active');
  RETURN cohort;
END;
$$;
REVOKE ALL ON FUNCTION public.join_cohort(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_cohort(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_cohort(class_name text, class_department text, class_semester text, class_invite text)
RETURNS public.classes LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE cohort public.classes;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.class_members WHERE user_id = auth.uid() AND role = 'admin' AND status = 'active')
  THEN RAISE EXCEPTION 'Admin access required'; END IF;
  IF length(trim(class_name)) NOT BETWEEN 2 AND 40 OR length(trim(class_department)) NOT BETWEEN 2 AND 80
    OR length(trim(class_semester)) NOT BETWEEN 2 AND 40 THEN RAISE EXCEPTION 'Invalid class fields'; END IF;
  INSERT INTO public.classes(name, department, semester, invite_code, owner_id)
  VALUES (upper(trim(class_name)), trim(class_department), trim(class_semester), class_invite, auth.uid()) RETURNING * INTO cohort;
  INSERT INTO public.class_members(class_id, user_id, role) VALUES (cohort.id, auth.uid(), 'admin');
  RETURN cohort;
END;
$$;
REVOKE ALL ON FUNCTION public.create_cohort(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_cohort(text, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.manage_cohort_member(target_class uuid, target_user uuid, next_role public.user_role DEFAULT NULL, remove_member boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE target public.class_members;
BEGIN
  PERFORM 1 FROM public.classes WHERE id = target_class FOR UPDATE;
  IF public.current_class_role(target_class) IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION 'Admin access required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.classes WHERE id = target_class AND status = 'active') THEN RAISE EXCEPTION 'Archived classes are read-only'; END IF;
  SELECT * INTO target FROM public.class_members WHERE class_id = target_class AND user_id = target_user AND status = 'active';
  IF target.id IS NULL THEN RAISE EXCEPTION 'Member not found'; END IF;
  IF target.role = 'admin' AND (remove_member OR next_role IS DISTINCT FROM 'admin')
    AND (SELECT count(*) FROM public.class_members WHERE class_id = target_class AND role = 'admin' AND status = 'active') <= 1
  THEN RAISE EXCEPTION 'The class must keep at least one admin'; END IF;
  IF remove_member THEN UPDATE public.class_members SET status = 'removed', updated_at = now() WHERE id = target.id;
  ELSIF next_role IS NOT NULL THEN UPDATE public.class_members SET role = next_role, updated_at = now() WHERE id = target.id;
  ELSE RAISE EXCEPTION 'Invalid action'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.manage_cohort_member(uuid, uuid, public.user_role, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.manage_cohort_member(uuid, uuid, public.user_role, boolean) TO authenticated;

-- Authenticated signups need a profile. Existing users are backfilled without creating accounts.
CREATE OR REPLACE FUNCTION public.sync_auth_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  INSERT INTO public.users(id, display_name, email)
  VALUES (NEW.id, coalesce(nullif(NEW.raw_user_meta_data->>'display_name', ''), nullif(NEW.raw_user_meta_data->>'full_name', ''), split_part(NEW.email, '@', 1)), NEW.email)
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, updated_at = now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_auth_profile() FROM PUBLIC;
DROP TRIGGER IF EXISTS classpulse_auth_profile ON auth.users;
CREATE TRIGGER classpulse_auth_profile AFTER INSERT OR UPDATE OF email ON auth.users FOR EACH ROW EXECUTE FUNCTION public.sync_auth_profile();
INSERT INTO public.users(id, display_name, email)
SELECT id, coalesce(nullif(raw_user_meta_data->>'display_name', ''), nullif(raw_user_meta_data->>'full_name', ''), split_part(email, '@', 1)), email
FROM auth.users WHERE email IS NOT NULL ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.assignments ADD COLUMN IF NOT EXISTS notify_on_create boolean NOT NULL DEFAULT true;
CREATE OR REPLACE FUNCTION public.queue_assignment_event() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE kind public.notification_event_type;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT NEW.notify_on_create THEN RETURN NEW; END IF;
    kind := 'created';
  ELSE
    NEW.updated_at := now();
    NEW.class_id := OLD.class_id;
    NEW.author_id := OLD.author_id;
    IF OLD.lifecycle = 'cancelled' THEN RAISE EXCEPTION 'Cancelled deadlines are read-only'; END IF;
    IF NEW.due_at IS DISTINCT FROM OLD.due_at THEN NEW.scheduling_revision := OLD.scheduling_revision + 1;
    ELSE NEW.scheduling_revision := OLD.scheduling_revision; END IF;
    IF NEW.lifecycle = 'cancelled' THEN
      NEW.cancelled_by := auth.uid(); NEW.cancelled_at := now(); kind := 'cancelled';
    ELSIF NEW.due_at IS DISTINCT FROM OLD.due_at THEN kind := 'updated';
    ELSE RETURN NEW; END IF;
    UPDATE public.notification_jobs SET status='skipped', completed_at=now(), last_error='Deadline changed'
    WHERE assignment_id=NEW.id AND status='pending';
  END IF;
  INSERT INTO public.notification_jobs(assignment_id,class_id,event_type,scheduling_revision,dedupe_key)
    VALUES(NEW.id,NEW.class_id,kind,NEW.scheduling_revision,NEW.id::text || ':' || kind::text || ':rev' || NEW.scheduling_revision::text)
    ON CONFLICT(dedupe_key) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.queue_assignment_event() FROM PUBLIC;
DROP TRIGGER IF EXISTS classpulse_assignment_insert ON public.assignments;
DROP TRIGGER IF EXISTS classpulse_assignment_update ON public.assignments;
CREATE TRIGGER classpulse_assignment_insert AFTER INSERT ON public.assignments FOR EACH ROW EXECUTE FUNCTION public.queue_assignment_event();
CREATE TRIGGER classpulse_assignment_update BEFORE UPDATE ON public.assignments FOR EACH ROW EXECUTE FUNCTION public.queue_assignment_event();
COMMIT;
