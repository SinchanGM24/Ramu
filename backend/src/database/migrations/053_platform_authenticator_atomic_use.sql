-- Private building blocks. The application role is not granted execution until
-- the password challenge and authorization flow is wired and tested.
CREATE FUNCTION public.platform_consume_authenticator_counter(
  p_user_id uuid, p_expected_ciphertext text, p_counter bigint
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM public.platform_assert_admin(p_user_id);
  UPDATE public.platform_authenticators
     SET last_accepted_counter = p_counter
   WHERE user_id = p_user_id
     AND secret_ciphertext = p_expected_ciphertext
     AND p_counter > last_accepted_counter;
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.platform_consume_recovery_code(
  p_user_id uuid, p_code_hash text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM public.platform_assert_admin(p_user_id);
  UPDATE public.platform_recovery_codes
     SET used_at = now()
   WHERE user_id = p_user_id AND code_hash = p_code_hash AND used_at IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.platform_audit_logs(actor_user_id, action, entity_type, entity_id)
  VALUES (p_user_id, 'platform.recovery_code_used', 'user', p_user_id);
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.platform_consume_authenticator_counter(uuid, text, bigint) FROM PUBLIC, ramu_app;
REVOKE ALL ON FUNCTION public.platform_consume_recovery_code(uuid, text) FROM PUBLIC, ramu_app;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'ramu_runtime_permissions') THEN
    REVOKE ALL ON FUNCTION public.platform_consume_authenticator_counter(uuid, text, bigint) FROM ramu_runtime_permissions;
    REVOKE ALL ON FUNCTION public.platform_consume_recovery_code(uuid, text) FROM ramu_runtime_permissions;
  END IF;
END $$;
