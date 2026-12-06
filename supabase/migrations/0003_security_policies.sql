-- ClassPulse Row-Level Security Policies: cohort isolation & role enforcement

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_task_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_jobs ENABLE ROW LEVEL SECURITY;

-- Users can read/update only their own profile
CREATE POLICY "users_self_select" ON public.users
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "users_self_update" ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- Cohort members can view their own classes
CREATE POLICY "classes_member_select" ON public.classes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_members cm
      WHERE cm.class_id = classes.id
        AND cm.user_id = auth.uid()
        AND cm.status = 'active'
    )
  );

-- Class admins can update their active class
CREATE POLICY "classes_admin_update" ON public.classes
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.class_members cm
      WHERE cm.class_id = classes.id
        AND cm.user_id = auth.uid()
        AND cm.role = 'admin'
        AND cm.status = 'active'
    )
  );

-- Members can view their own membership; CR/GR/Admin can view cohort roster
CREATE POLICY "class_members_select" ON public.class_members
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.class_members self
      WHERE self.class_id = class_members.class_id
        AND self.user_id = auth.uid()
        AND self.role IN ('cr', 'gr', 'admin')
        AND self.status = 'active'
    )
  );

-- Assignments are visible to active cohort members
CREATE POLICY "assignments_member_select" ON public.assignments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_members cm
      WHERE cm.class_id = assignments.class_id
        AND cm.user_id = auth.uid()
        AND cm.status = 'active'
    )
  );

-- Only active CR, GR, or Admin in an active class may publish or edit assignments
CREATE POLICY "assignments_privileged_write" ON public.assignments
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.class_members cm
      JOIN public.classes c ON c.id = cm.class_id
      WHERE cm.class_id = assignments.class_id
        AND cm.user_id = auth.uid()
        AND cm.role IN ('cr', 'gr', 'admin')
        AND cm.status = 'active'
        AND c.status = 'active'
    )
  );

-- Private personal completion status
CREATE POLICY "user_task_status_owner" ON public.user_task_status
  FOR ALL USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Personal push subscriptions and notification preferences
CREATE POLICY "push_subscriptions_owner" ON public.push_subscriptions
  FOR ALL USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "notification_preferences_owner" ON public.notification_preferences
  FOR ALL USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- notification_jobs is worker-only (no client policies granted)
