-- Retain the original placement as an empty interval when a student moves
-- again on its first day. The lifecycle event preserves the action timestamp.
ALTER TABLE student_enrollments DROP CONSTRAINT student_enrollments_effective_dates_check;
ALTER TABLE student_enrollments ADD CONSTRAINT student_enrollments_effective_dates_check
  CHECK (effective_end_on IS NULL OR effective_end_on > effective_start_on
    OR (effective_end_on = effective_start_on AND status = 'TRANSFERRED'));
