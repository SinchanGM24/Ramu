ALTER TABLE public.platform_trusted_devices ADD COLUMN label varchar(150) NOT NULL DEFAULT 'Browser';

CREATE FUNCTION public.platform_authenticator_ciphertext(p_actor uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE result text;
BEGIN
  PERFORM public.platform_assert_admin(p_actor);
  SELECT secret_ciphertext INTO result FROM public.platform_authenticators WHERE user_id=p_actor;
  RETURN result;
END $$;

CREATE FUNCTION public.platform_enroll_authenticator(p_actor uuid,p_ciphertext text,p_counter bigint,p_hashes text[]) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM public.platform_assert_admin(p_actor);
  IF p_ciphertext IS NULL OR p_counter IS NULL OR p_counter < 0 OR coalesce(array_length(p_hashes,1),0) <> 10 OR
    EXISTS (SELECT 1 FROM unnest(p_hashes) h WHERE h IS NULL OR h !~ '^[0-9a-f]{64}$') OR
    (SELECT count(DISTINCT h) FROM unnest(p_hashes) h) <> 10 THEN
    RAISE EXCEPTION 'Data autentikator tidak valid';
  END IF;
  INSERT INTO public.platform_authenticators(user_id,secret_ciphertext,last_accepted_counter)
    VALUES(p_actor,p_ciphertext,p_counter) ON CONFLICT (user_id) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.platform_recovery_codes(user_id,code_hash) SELECT p_actor,h FROM unnest(p_hashes) h;
  INSERT INTO public.platform_audit_logs(actor_user_id,action,entity_type,entity_id)
    VALUES(p_actor,'platform.authenticator_enrolled','user',p_actor);
  RETURN true;
END $$;

CREATE FUNCTION public.platform_disable_authenticator(p_actor uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM public.platform_assert_admin(p_actor);
  DELETE FROM public.platform_authenticators WHERE user_id=p_actor;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.platform_trusted_devices SET revoked_at=now() WHERE user_id=p_actor AND revoked_at IS NULL;
  INSERT INTO public.platform_audit_logs(actor_user_id,action,entity_type,entity_id)
    VALUES(p_actor,'platform.authenticator_disabled','user',p_actor);
  RETURN true;
END $$;

CREATE FUNCTION public.platform_is_trusted_device(p_actor uuid,p_hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM public.platform_assert_admin(p_actor);
  RETURN EXISTS(SELECT 1 FROM public.platform_trusted_devices WHERE user_id=p_actor AND token_hash=p_hash AND revoked_at IS NULL);
END $$;

CREATE FUNCTION public.platform_add_trusted_device(p_actor uuid,p_hash text,p_label text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM public.platform_assert_admin(p_actor);
  INSERT INTO public.platform_trusted_devices(user_id,token_hash,label) VALUES(p_actor,p_hash,left(coalesce(nullif(p_label,''),'Browser'),150));
  INSERT INTO public.platform_audit_logs(actor_user_id,action,entity_type,entity_id)
    VALUES(p_actor,'platform.device_trusted','user',p_actor);
END $$;

CREATE FUNCTION public.platform_list_trusted_devices(p_actor uuid)
RETURNS TABLE(id uuid,label varchar,created_at timestamptz) LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM public.platform_assert_admin(p_actor);
  RETURN QUERY SELECT d.id,d.label,d.created_at FROM public.platform_trusted_devices d WHERE d.user_id=p_actor AND d.revoked_at IS NULL ORDER BY d.created_at DESC;
END $$;

CREATE FUNCTION public.platform_revoke_trusted_device(p_actor uuid,p_device uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM public.platform_assert_admin(p_actor);
  UPDATE public.platform_trusted_devices SET revoked_at=now() WHERE id=p_device AND user_id=p_actor AND revoked_at IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.platform_audit_logs(actor_user_id,action,entity_type,entity_id)
    VALUES(p_actor,'platform.device_revoked','user',p_actor);
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.platform_authenticator_ciphertext(uuid), public.platform_enroll_authenticator(uuid,text,bigint,text[]), public.platform_disable_authenticator(uuid), public.platform_is_trusted_device(uuid,text), public.platform_add_trusted_device(uuid,text,text), public.platform_list_trusted_devices(uuid), public.platform_revoke_trusted_device(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_authenticator_ciphertext(uuid), public.platform_enroll_authenticator(uuid,text,bigint,text[]), public.platform_disable_authenticator(uuid), public.platform_is_trusted_device(uuid,text), public.platform_add_trusted_device(uuid,text,text), public.platform_list_trusted_devices(uuid), public.platform_revoke_trusted_device(uuid,uuid), public.platform_consume_authenticator_counter(uuid,text,bigint), public.platform_consume_recovery_code(uuid,text) TO ramu_app,ramu_runtime_permissions;
