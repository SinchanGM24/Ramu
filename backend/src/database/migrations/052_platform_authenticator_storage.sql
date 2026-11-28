-- Prepared storage only: no account is enrolled and no existing login is changed.
-- Direct access is denied to the API role until narrowly scoped operations are
-- introduced alongside the authenticated setup and login flows.
CREATE TABLE public.platform_authenticators (
  user_id uuid PRIMARY KEY REFERENCES public.platform_administrators(user_id) ON DELETE CASCADE,
  secret_ciphertext text NOT NULL,
  last_accepted_counter bigint NOT NULL CHECK (last_accepted_counter >= 0),
  enrolled_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.platform_recovery_codes (
  user_id uuid NOT NULL REFERENCES public.platform_authenticators(user_id) ON DELETE CASCADE,
  code_hash char(64) NOT NULL CHECK (code_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz,
  PRIMARY KEY (user_id, code_hash)
);

REVOKE ALL ON public.platform_authenticators, public.platform_recovery_codes FROM PUBLIC, ramu_app;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'ramu_runtime_permissions') THEN
    REVOKE ALL ON public.platform_authenticators, public.platform_recovery_codes FROM ramu_runtime_permissions;
  END IF;
END $$;
