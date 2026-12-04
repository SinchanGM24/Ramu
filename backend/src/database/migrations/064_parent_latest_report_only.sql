-- A correction creates a new immutable version; guardians only access the
-- latest published version of each report, including through direct URLs.
CREATE OR REPLACE FUNCTION public.get_student_report_book(p_session_hash text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('studentName',student.name,'reports',COALESCE((
    SELECT jsonb_agg(jsonb_build_object('id',version.id,'semester',semester.name,
      'academicYear',year.name,'publishedAt',version.published_at)
      ORDER BY year.starts_on DESC,semester.starts_on DESC)
    FROM public.reports report
    JOIN LATERAL (
      SELECT candidate.id,candidate.published_at
      FROM public.report_versions candidate
      WHERE candidate.report_id=report.id AND candidate.school_id=report.school_id
      ORDER BY candidate.version_number DESC LIMIT 1
    ) version ON true
    JOIN public.semesters semester ON semester.id=report.semester_id AND semester.school_id=report.school_id
    JOIN public.academic_years year ON year.id=semester.academic_year_id AND year.school_id=report.school_id
    WHERE report.student_id=book.student_id AND report.school_id=book.school_id
  ),'[]'::jsonb))
  FROM public.student_report_book_sessions session
  JOIN public.student_report_books book ON book.id=session.book_id AND book.token_hash=session.book_token_hash
  JOIN public.students student ON student.id=book.student_id AND student.school_id=book.school_id
  WHERE session.session_hash=p_session_hash AND session.expires_at>now();
$$;

CREATE OR REPLACE FUNCTION public.get_student_book_version(p_session_hash text, p_version_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('snapshot',version.snapshot,'pdfStorageKey',version.pdf_storage_key)
  FROM public.student_report_book_sessions session
  JOIN public.student_report_books book ON book.id=session.book_id AND book.token_hash=session.book_token_hash
  JOIN public.reports report ON report.student_id=book.student_id AND report.school_id=book.school_id
  JOIN public.report_versions version ON version.report_id=report.id AND version.school_id=report.school_id
  WHERE session.session_hash=p_session_hash AND session.expires_at>now() AND version.id=p_version_id
    AND NOT EXISTS (SELECT 1 FROM public.report_versions newer WHERE newer.report_id=version.report_id
      AND newer.school_id=version.school_id AND newer.version_number>version.version_number);
$$;

-- Legacy links remain scoped to their original version. Once superseded,
-- neither existing sessions nor newly verified sessions may expose it.
CREATE OR REPLACE FUNCTION public.verify_parent_report(p_token text, p_pin text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE access_row public.report_access%ROWTYPE;
BEGIN
  SELECT * INTO access_row FROM public.report_access
  WHERE token_hash=encode(public.digest(p_token,'sha256'),'hex') FOR UPDATE;
  IF NOT FOUND OR access_row.status='REVOKED'
    OR (access_row.expires_at IS NOT NULL AND access_row.expires_at<=now()) THEN RETURN NULL; END IF;
  IF access_row.status='LOCKED' THEN
    IF access_row.locked_until IS NULL OR access_row.locked_until>now() THEN RETURN NULL; END IF;
    UPDATE public.report_access SET status='ACTIVE',failed_attempts=0,locked_until=NULL WHERE id=access_row.id;
    access_row.status := 'ACTIVE';
    access_row.failed_attempts := 0;
  END IF;
  IF access_row.pin_hash<>encode(public.digest(p_pin,'sha256'),'hex') THEN
    UPDATE public.report_access SET failed_attempts=failed_attempts+1,
      status=CASE WHEN failed_attempts+1>=5 THEN 'LOCKED' ELSE 'ACTIVE' END,
      locked_until=CASE WHEN failed_attempts+1>=5 THEN now()+interval '15 minutes' ELSE NULL END
    WHERE id=access_row.id;
    RETURN NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM public.report_versions version
    JOIN public.report_versions newer ON newer.report_id=version.report_id AND newer.school_id=version.school_id
      AND newer.version_number>version.version_number
    WHERE version.id=access_row.report_version_id AND version.school_id=access_row.school_id) THEN RETURN NULL; END IF;
  UPDATE public.report_access SET failed_attempts=0,locked_until=NULL
    WHERE id=access_row.id AND (failed_attempts<>0 OR locked_until IS NOT NULL);
  RETURN jsonb_build_object('reportVersionId',access_row.report_version_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_parent_report(p_session_token text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT version.snapshot FROM public.parent_report_sessions session
  JOIN public.report_versions version ON version.id=session.report_version_id
  WHERE session.token_hash=encode(public.digest(p_session_token,'sha256'),'hex') AND session.expires_at>now()
    AND NOT EXISTS (SELECT 1 FROM public.report_versions newer WHERE newer.report_id=version.report_id
      AND newer.school_id=version.school_id AND newer.version_number>version.version_number)
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_parent_report_pdf_key(p_session_token text)
RETURNS text LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT version.pdf_storage_key FROM public.parent_report_sessions session
  JOIN public.report_versions version ON version.id=session.report_version_id
  WHERE session.token_hash=encode(public.digest(p_session_token,'sha256'),'hex') AND session.expires_at>now()
    AND NOT EXISTS (SELECT 1 FROM public.report_versions newer WHERE newer.report_id=version.report_id
      AND newer.school_id=version.school_id AND newer.version_number>version.version_number)
  LIMIT 1;
$$;
