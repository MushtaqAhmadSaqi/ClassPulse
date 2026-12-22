-- ClassPulse Migration 0008: Two-level Manager/Student RLS & RPC support for 'teacher'.
-- Apply after 0007_add_teacher_role.sql.
-- Preserves all existing users, memberships, and Admin-only governance boundaries.

BEGIN;

-- 1. Central database helper for Manager access level (Teacher, CR, GR, Admin)
CREATE OR REPLACE FUNCTION public.is_class_manager(target_class uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    public.current_class_role(target_class) IN ('teacher', 'cr', 'gr', 'admin'),
    false
  );
$$;

REVOKE ALL ON FUNCTION public.is_class_manager(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_class_manager(uuid) TO authenticated;

-- 2. Cohort roster select policy: members read own row; all Managers (including Teacher) read class memberships
DROP POLICY IF EXISTS class_members_select ON public.class_members;
CREATE POLICY class_members_select ON public.class_members
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_class_manager(class_id)
  );

-- 3. Deadline publishing & editing policies: active Managers (Teacher, CR, GR, Admin) in active classes
DROP POLICY IF EXISTS assignments_publish ON public.assignments;
CREATE POLICY assignments_publish ON public.assignments
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND public.is_class_manager(class_id)
    AND EXISTS (
      SELECT 1 FROM public.classes
      WHERE id = class_id AND status = 'active'
    )
  );

DROP POLICY IF EXISTS assignments_edit ON public.assignments;
CREATE POLICY assignments_edit ON public.assignments
  FOR UPDATE TO authenticated
  USING (
    public.is_class_manager(class_id)
    AND EXISTS (
      SELECT 1 FROM public.classes
      WHERE id = class_id AND status = 'active'
    )
  )
  WITH CHECK (
    public.is_class_manager(class_id)
    AND EXISTS (
      SELECT 1 FROM public.classes
      WHERE id = class_id AND status = 'active'
    )
  );

-- Note: assignments_purge (0005) and classes_admin_update (0005) intentionally remain
-- restricted to public.current_class_role(...) = 'admin'.
-- Note: join_cohort (0005), create_cohort (0005), manage_cohort_member (0005), and
-- approve_cohort_member (0006) already accept public.user_role, enforce 'student' on
-- self-join, and enforce current_class_role = 'admin' on role/member/class governance.

-- 4. Update class_roster RPC:
--    a) Teachers (via is_class_manager) can view the read-only class roster.
--    b) Classmate emails remain visible ONLY to Class Admins (or the user's own row).
--    c) Students receive manager rows (including 'teacher') so Teacher-authored or
--       Teacher-cancelled deadlines resolve real author names and 'teacher' badges.
CREATE OR REPLACE FUNCTION public.class_roster(target_class uuid)
RETURNS TABLE(
  id uuid,
  user_id uuid,
  display_name text,
  email text,
  role public.user_role,
  joined_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    cm.id,
    cm.user_id,
    u.display_name,
    CASE
      WHEN public.current_class_role(target_class) = 'admin' OR cm.user_id = auth.uid()
      THEN u.email
      ELSE NULL
    END,
    cm.role,
    cm.joined_at
  FROM public.class_members cm
  JOIN public.users u ON u.id = cm.user_id
  WHERE cm.class_id = target_class
    AND cm.status = 'active'
    AND public.current_class_role(target_class) IS NOT NULL
    AND (
      public.is_class_manager(target_class)
      OR cm.user_id = auth.uid()
      OR cm.role IN ('teacher', 'cr', 'gr', 'admin')
    );
$$;

REVOKE ALL ON FUNCTION public.class_roster(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.class_roster(uuid) TO authenticated;

COMMIT;
