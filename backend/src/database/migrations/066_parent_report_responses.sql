-- One response belongs to the report (and therefore its student and semester),
-- independently of the immutable published versions.
CREATE TABLE public.parent_report_responses (
  school_id uuid NOT NULL,
  report_id uuid NOT NULL,
  content text NOT NULL CHECK (length(btrim(content)) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (school_id, report_id),
  FOREIGN KEY (school_id, report_id) REFERENCES public.reports(school_id, id) ON DELETE CASCADE
);
ALTER TABLE public.parent_report_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_report_responses FORCE ROW LEVEL SECURITY;
CREATE POLICY parent_report_responses_isolation ON public.parent_report_responses
  USING (school_id = NULLIF(current_setting('app.school_id', true), '')::uuid)
  WITH CHECK (school_id = NULLIF(current_setting('app.school_id', true), '')::uuid);
GRANT SELECT ON public.parent_report_responses TO ramu_app;
REVOKE INSERT, UPDATE, DELETE ON public.parent_report_responses FROM PUBLIC, ramu_app;

CREATE FUNCTION public.student_book_response(p_session_hash text, p_version_id uuid, p_content text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE selected_school uuid; selected_report uuid; response_row public.parent_report_responses%ROWTYPE;
BEGIN
  SELECT report.school_id, report.id INTO selected_school, selected_report
  FROM public.student_report_book_sessions session
  JOIN public.student_report_books book ON book.id=session.book_id AND book.token_hash=session.book_token_hash
  JOIN public.reports report ON report.school_id=book.school_id AND report.student_id=book.student_id
  JOIN public.report_versions version ON version.report_id=report.id AND version.school_id=report.school_id
  WHERE session.session_hash=p_session_hash AND session.expires_at>now() AND version.id=p_version_id
    AND NOT EXISTS (SELECT 1 FROM public.report_versions newer WHERE newer.report_id=report.id
      AND newer.school_id=report.school_id AND newer.version_number>version.version_number);
  IF selected_report IS NULL THEN RETURN NULL; END IF;
  PERFORM set_config('app.school_id', selected_school::text, true);
  IF p_content IS NOT NULL THEN
    IF length(btrim(p_content)) NOT BETWEEN 1 AND 5000 THEN
      RAISE EXCEPTION 'Tanggapan harus berisi 1 sampai 5000 karakter.' USING ERRCODE='22023';
    END IF;
    INSERT INTO public.parent_report_responses(school_id,report_id,content)
      VALUES(selected_school,selected_report,btrim(p_content))
      ON CONFLICT (school_id,report_id) DO UPDATE SET content=EXCLUDED.content,updated_at=now()
      RETURNING * INTO response_row;
    INSERT INTO public.audit_logs(school_id,actor_user_id,action,entity_type,entity_id,metadata)
      VALUES(selected_school,NULL,'parent_report_response.saved','report',selected_report,'{}'::jsonb);
  ELSE
    SELECT * INTO response_row FROM public.parent_report_responses
      WHERE school_id=selected_school AND report_id=selected_report;
  END IF;
  RETURN jsonb_build_object('content',response_row.content,'updatedAt',response_row.updated_at);
END $$;
REVOKE ALL ON FUNCTION public.student_book_response(text,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_book_response(text,uuid,text) TO ramu_app;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='ramu_runtime_permissions') THEN
    REVOKE INSERT, UPDATE, DELETE ON public.parent_report_responses FROM ramu_runtime_permissions;
    GRANT SELECT ON public.parent_report_responses TO ramu_runtime_permissions;
    GRANT EXECUTE ON FUNCTION public.student_book_response(text,uuid,text) TO ramu_runtime_permissions;
  END IF;
END $$;
