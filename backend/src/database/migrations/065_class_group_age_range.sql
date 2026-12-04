ALTER TABLE class_groups ADD COLUMN age_min smallint, ADD COLUMN age_max smallint;
ALTER TABLE class_groups ADD CONSTRAINT class_group_age_range_check CHECK (
  (age_min IS NULL AND age_max IS NULL) OR
  (age_min IS NOT NULL AND age_max IS NOT NULL AND age_min >= 0 AND age_max <= 18 AND age_min <= age_max)
);
