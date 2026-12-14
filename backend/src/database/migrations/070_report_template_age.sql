-- Existing reports use the original 4–5-year framework, regardless of the
-- current class age. New supported templates will be assigned on creation.
ALTER TABLE reports ADD COLUMN template_age_min smallint NOT NULL DEFAULT 4;
ALTER TABLE reports ADD COLUMN template_age_max smallint NOT NULL DEFAULT 5;
ALTER TABLE reports ADD CONSTRAINT report_template_age_range_check CHECK (
  template_age_min IN (3, 4, 5) AND template_age_max = template_age_min + 1
);
