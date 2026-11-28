-- A device remains trusted across ordinary Wi-Fi or mobile-network changes.
-- Optional network data must never be used as a mandatory device identifier.
ALTER TABLE public.platform_trusted_devices ALTER COLUMN ip_fingerprint DROP NOT NULL;
