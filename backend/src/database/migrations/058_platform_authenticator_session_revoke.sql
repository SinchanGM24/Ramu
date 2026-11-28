CREATE FUNCTION public.platform_enroll_authenticator(p_actor uuid,p_session uuid,p_ciphertext text,p_counter bigint,p_hashes text[]) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE created boolean;
BEGIN
  PERFORM public.platform_assert_admin(p_actor);
  IF NOT EXISTS (SELECT 1 FROM public.platform_sessions WHERE id=p_session AND user_id=p_actor AND revoked_at IS NULL AND expires_at > now()) THEN
    RAISE EXCEPTION 'Sesi platform tidak valid' USING ERRCODE='42501';
  END IF;
  SELECT public.platform_enroll_authenticator(p_actor,p_ciphertext,p_counter,p_hashes) INTO created;
  IF created THEN
    UPDATE public.platform_sessions SET revoked_at=now() WHERE user_id=p_actor AND id<>p_session AND revoked_at IS NULL;
  END IF;
  RETURN created;
END $$;
REVOKE ALL ON FUNCTION public.platform_enroll_authenticator(uuid,uuid,text,bigint,text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_enroll_authenticator(uuid,uuid,text,bigint,text[]) TO ramu_app,ramu_runtime_permissions;
REVOKE ALL ON FUNCTION public.platform_enroll_authenticator(uuid,text,bigint,text[]) FROM ramu_app,ramu_runtime_permissions;
