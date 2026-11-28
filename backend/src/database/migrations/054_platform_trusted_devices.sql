-- Storage is private until the complete login and enrollment flows are ready.
CREATE TABLE public.platform_trusted_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.platform_administrators(user_id) ON DELETE CASCADE,
  token_hash char(64) NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  ip_fingerprint char(64) NOT NULL CHECK (ip_fingerprint ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  CHECK (expires_at > created_at)
);
CREATE INDEX platform_trusted_devices_user_idx ON public.platform_trusted_devices(user_id, expires_at) WHERE revoked_at IS NULL;
REVOKE ALL ON public.platform_trusted_devices FROM PUBLIC, ramu_app;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='ramu_runtime_permissions') THEN
    REVOKE ALL ON public.platform_trusted_devices FROM ramu_runtime_permissions;
  END IF;
END $$;
