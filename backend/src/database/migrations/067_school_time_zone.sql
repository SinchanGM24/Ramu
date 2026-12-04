-- Existing and newly provisioned schools retain the Lombok default until an
-- administrator explicitly selects the school's own IANA time zone.
ALTER TABLE public.schools ADD COLUMN time_zone text NOT NULL DEFAULT 'Asia/Makassar';

CREATE FUNCTION public.validate_school_time_zone() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = NEW.time_zone) THEN
    RAISE EXCEPTION 'Zona waktu sekolah tidak valid.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER schools_validate_time_zone BEFORE INSERT OR UPDATE OF time_zone ON public.schools
FOR EACH ROW EXECUTE FUNCTION public.validate_school_time_zone();
