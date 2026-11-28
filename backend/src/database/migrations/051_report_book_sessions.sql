-- Session validity is tied to the token hash current at login. Rotating a
-- book token invalidates existing sessions without modifying report versions.
CREATE TABLE public.student_report_book_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id uuid NOT NULL REFERENCES public.student_report_books(id) ON DELETE CASCADE,
  book_token_hash char(64) NOT NULL,
  session_hash char(64) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX student_report_book_sessions_expiry_idx ON public.student_report_book_sessions(expires_at);
REVOKE ALL ON public.student_report_book_sessions FROM PUBLIC, ramu_app;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='ramu_runtime_permissions') THEN
    REVOKE ALL ON public.student_report_book_sessions FROM ramu_runtime_permissions;
  END IF;
END $$;

CREATE FUNCTION public.open_student_report_book(p_number text, p_token text, p_session_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE selected_book public.student_report_books%ROWTYPE;
BEGIN
  SELECT b.* INTO selected_book FROM public.student_report_books b
  JOIN public.students s ON s.id=b.student_id AND s.school_id=b.school_id
  WHERE b.token_hash=encode(public.digest(p_token,'sha256'),'hex')
    AND s.student_number=p_number FOR UPDATE OF b;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.student_report_book_sessions(book_id,book_token_hash,session_hash,expires_at)
    VALUES(selected_book.id,selected_book.token_hash,p_session_hash,now()+interval '30 minutes');
  RETURN true;
END $$;

CREATE FUNCTION public.get_student_report_book(p_session_hash text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('studentName',student.name,'reports',COALESCE((
    SELECT jsonb_agg(jsonb_build_object('id',version.id,'semester',semester.name,
      'academicYear',year.name,'version',version.version_number,'publishedAt',version.published_at)
      ORDER BY year.starts_on DESC,semester.starts_on DESC,version.version_number DESC)
    FROM public.reports report
    JOIN public.report_versions version ON version.report_id=report.id AND version.school_id=report.school_id
    JOIN public.semesters semester ON semester.id=report.semester_id AND semester.school_id=report.school_id
    JOIN public.academic_years year ON year.id=semester.academic_year_id AND year.school_id=report.school_id
    WHERE report.student_id=book.student_id AND report.school_id=book.school_id
  ),'[]'::jsonb))
  FROM public.student_report_book_sessions session
  JOIN public.student_report_books book ON book.id=session.book_id AND book.token_hash=session.book_token_hash
  JOIN public.students student ON student.id=book.student_id AND student.school_id=book.school_id
  WHERE session.session_hash=p_session_hash AND session.expires_at>now();
$$;

CREATE FUNCTION public.get_student_book_version(p_session_hash text, p_version_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('snapshot',version.snapshot,'pdfStorageKey',version.pdf_storage_key)
  FROM public.student_report_book_sessions session
  JOIN public.student_report_books book ON book.id=session.book_id AND book.token_hash=session.book_token_hash
  JOIN public.reports report ON report.student_id=book.student_id AND report.school_id=book.school_id
  JOIN public.report_versions version ON version.report_id=report.id AND version.school_id=book.school_id
  WHERE session.session_hash=p_session_hash AND session.expires_at>now() AND version.id=p_version_id;
$$;

CREATE FUNCTION public.prune_expired_book_sessions()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE deleted_count integer;
BEGIN
  DELETE FROM public.student_report_book_sessions WHERE expires_at <= now();
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END $$;

REVOKE ALL ON FUNCTION public.open_student_report_book(text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_student_report_book(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_student_book_version(text,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.prune_expired_book_sessions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.open_student_report_book(text,text,text) TO ramu_app;
GRANT EXECUTE ON FUNCTION public.get_student_report_book(text) TO ramu_app;
GRANT EXECUTE ON FUNCTION public.get_student_book_version(text,uuid) TO ramu_app;
GRANT EXECUTE ON FUNCTION public.prune_expired_book_sessions() TO ramu_app;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='ramu_runtime_permissions') THEN
    GRANT EXECUTE ON FUNCTION public.open_student_report_book(text,text,text) TO ramu_runtime_permissions;
    GRANT EXECUTE ON FUNCTION public.get_student_report_book(text) TO ramu_runtime_permissions;
    GRANT EXECUTE ON FUNCTION public.get_student_book_version(text,uuid) TO ramu_runtime_permissions;
    GRANT EXECUTE ON FUNCTION public.prune_expired_book_sessions() TO ramu_runtime_permissions;
  END IF;
END $$;
