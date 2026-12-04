ALTER TABLE schools ADD COLUMN group_terminology text NOT NULL DEFAULT 'KELOMPOK'
  CHECK (group_terminology IN ('KELOMPOK', 'KELAS'));
