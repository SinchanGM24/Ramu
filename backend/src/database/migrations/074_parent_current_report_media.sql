-- Resolve current profile images only after the existing version-scoped parent
-- access checks have succeeded. Published snapshots and PDFs remain unchanged.
CREATE OR REPLACE FUNCTION public.get_student_book_current_media(p_session_hash text, p_version_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('photoKey', student.photo_storage_key, 'logoKey', school.logo_storage_key)
  FROM public.report_versions version
  JOIN public.reports report ON report.id=version.report_id AND report.school_id=version.school_id
  JOIN public.students student ON student.id=report.student_id AND student.school_id=report.school_id
  JOIN public.schools school ON school.id=report.school_id
  WHERE version.id=p_version_id AND public.get_student_book_version(p_session_hash, p_version_id) IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.get_parent_current_media(p_session_token text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT jsonb_build_object('photoKey', student.photo_storage_key, 'logoKey', school.logo_storage_key)
  FROM public.parent_report_sessions session
  JOIN public.report_versions version ON version.id=session.report_version_id
  JOIN public.reports report ON report.id=version.report_id AND report.school_id=version.school_id
  JOIN public.students student ON student.id=report.student_id AND student.school_id=report.school_id
  JOIN public.schools school ON school.id=report.school_id
  WHERE session.token_hash=encode(public.digest(p_session_token,'sha256'),'hex')
    AND session.expires_at>now() AND public.get_parent_report(p_session_token) IS NOT NULL
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_student_book_current_media(text,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_parent_current_media(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_student_book_current_media(text,uuid) TO ramu_app;
GRANT EXECUTE ON FUNCTION public.get_parent_current_media(text) TO ramu_app;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='ramu_runtime_permissions') THEN
    GRANT EXECUTE ON FUNCTION public.get_student_book_current_media(text,uuid) TO ramu_runtime_permissions;
    GRANT EXECUTE ON FUNCTION public.get_parent_current_media(text) TO ramu_runtime_permissions;
  END IF;
END $$;
