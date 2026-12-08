-- Admin-verified member approval RPC (adds/reactivates a user in an active class as Admin)
BEGIN;

CREATE OR REPLACE FUNCTION public.approve_cohort_member(
  target_class uuid,
  target_user uuid,
  assigned_role public.user_role DEFAULT 'student'
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM 1 FROM public.classes WHERE id = target_class FOR UPDATE;
  IF public.current_class_role(target_class) IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.classes WHERE id = target_class AND status = 'active') THEN
    RAISE EXCEPTION 'Archived classes are read-only';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = target_user) THEN
    RAISE EXCEPTION 'User account not found';
  END IF;
  INSERT INTO public.class_members(class_id, user_id, role, status)
  VALUES (target_class, target_user, assigned_role, 'active')
  ON CONFLICT (class_id, user_id) DO UPDATE
    SET role = EXCLUDED.role, status = 'active', updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.approve_cohort_member(uuid, uuid, public.user_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_cohort_member(uuid, uuid, public.user_role) TO authenticated;

COMMIT;
