-- Existing hashes remain valid; tokens can only be recovered when the school
-- supplies the original token or explicitly rotates it.
ALTER TABLE public.student_report_books ADD COLUMN token_ciphertext text;
