ALTER TABLE students ADD COLUMN photo_storage_key text;
ALTER TABLE students ADD COLUMN photo_byte_size integer CHECK (photo_byte_size IS NULL OR photo_byte_size > 0);
