-- New trusted devices do not expire automatically. Existing values are kept
-- intact; authorization must depend on revocation, not this legacy column.
ALTER TABLE public.platform_trusted_devices ALTER COLUMN expires_at DROP NOT NULL;
