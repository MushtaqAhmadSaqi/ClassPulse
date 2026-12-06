-- ClassPulse Core Schema: identity, cohorts, memberships, deadlines & personal completion

CREATE TYPE user_role AS ENUM ('student', 'cr', 'gr', 'admin');
CREATE TYPE assessment_category AS ENUM ('assignment', 'quiz', 'lab', 'project', 'exam');
CREATE TYPE deadline_lifecycle AS ENUM ('active', 'cancelled');
CREATE TYPE class_lifecycle AS ENUM ('active', 'archived');
CREATE TYPE membership_status AS ENUM ('active', 'removed');

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  department TEXT NOT NULL,
  semester TEXT NOT NULL,
  invite_code TEXT NOT NULL UNIQUE CHECK (invite_code ~ '^[A-Z0-9]{8,12}$'),
  status class_lifecycle NOT NULL DEFAULT 'active',
  owner_id UUID NOT NULL REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.class_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role user_role NOT NULL DEFAULT 'student',
  status membership_status NOT NULL DEFAULT 'active',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (class_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.users(id),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  course TEXT NOT NULL CHECK (char_length(course) BETWEEN 2 AND 80),
  category assessment_category NOT NULL,
  due_at TIMESTAMPTZ NOT NULL,
  instructions TEXT NOT NULL DEFAULT '' CHECK (char_length(instructions) <= 1000),
  portal_url TEXT CHECK (portal_url IS NULL OR portal_url ~ '^https://'),
  lifecycle deadline_lifecycle NOT NULL DEFAULT 'active',
  cancelled_by UUID REFERENCES public.users(id),
  cancelled_at TIMESTAMPTZ,
  scheduling_revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assignments_class_due
  ON public.assignments (class_id, due_at)
  WHERE lifecycle = 'active';

CREATE TABLE IF NOT EXISTS public.user_task_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  is_done BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, assignment_id)
);
