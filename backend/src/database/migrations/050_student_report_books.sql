-- Foundation for one guardian report book per student. Existing version-scoped
-- access remains intact until the new access workflow is ready to cut over.
CREATE TABLE public.student_report_books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL,
  token_hash char(64) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_report_books_student_unique UNIQUE (school_id, student_id),
  CONSTRAINT student_report_books_school_id_id_unique UNIQUE (school_id, id),
  CONSTRAINT student_report_books_student_same_school_fkey
    FOREIGN KEY (school_id, student_id)
    REFERENCES public.students (school_id, id) ON DELETE CASCADE
);

ALTER TABLE public.student_report_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_report_books FORCE ROW LEVEL SECURITY;
CREATE POLICY student_report_books_isolation ON public.student_report_books
  USING (school_id = NULLIF(current_setting('app.school_id', true), '')::uuid)
  WITH CHECK (school_id = NULLIF(current_setting('app.school_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_report_books TO ramu_app;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'ramu_runtime_permissions') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_report_books TO ramu_runtime_permissions;
  END IF;
END $$;
