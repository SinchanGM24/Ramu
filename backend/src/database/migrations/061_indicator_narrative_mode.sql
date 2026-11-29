ALTER TABLE indicator_narrative_metadata
  ADD COLUMN narrative_mode varchar(20) NOT NULL DEFAULT 'DEVELOPMENTAL'
  CHECK (narrative_mode IN ('DEVELOPMENTAL', 'INTEREST'));

UPDATE indicator_narrative_metadata AS metadata
SET
  narrative_mode = CASE
    WHEN area.position = 6
      AND ((sub_area.position = 1 AND indicator.position = 1)
        OR (sub_area.position = 2 AND indicator.position = 1))
      THEN 'INTEREST'
    ELSE 'DEVELOPMENTAL'
  END,
  narrative_label = CASE
    WHEN area.position = 5 AND sub_area.position = 1 AND indicator.position = 6
      THEN 'bangga terhadap hasil karya sendiri'
    WHEN area.position = 5 AND sub_area.position = 3 AND indicator.position = 1
      THEN 'menunjukkan antusiasme saat mengikuti permainan kompetitif secara positif'
    WHEN area.position = 6 AND sub_area.position = 1 AND indicator.position = 1
      THEN 'menikmati beragam musik'
    WHEN area.position = 6 AND sub_area.position = 2 AND indicator.position = 1
      THEN 'memilih lagu yang disukainya'
    WHEN area.position = 6 AND sub_area.position = 2 AND indicator.position = 3
      THEN 'menggunakan imajinasi untuk mencerminkan perasaan dalam bermain peran'
    WHEN area.position = 6 AND sub_area.position = 2 AND indicator.position = 4
      THEN 'membedakan peran fantasi dan kenyataan'
    WHEN area.position = 6 AND sub_area.position = 2 AND indicator.position = 5
      THEN 'menggunakan dialog, perilaku, dan berbagai media saat bercerita'
    WHEN area.position = 6 AND sub_area.position = 2 AND indicator.position = 6
      THEN 'mengekspresikan gerakan dengan irama yang bervariasi'
    WHEN area.position = 6 AND sub_area.position = 2 AND indicator.position = 8
      THEN 'membentuk karya berdasarkan objek yang diamati'
    WHEN area.position = 6 AND sub_area.position = 2 AND indicator.position = 9
      THEN 'mendeskripsikan sesuatu secara ekspresif dan berirama'
    WHEN area.position = 6 AND sub_area.position = 2 AND indicator.position = 10
      THEN 'memadukan berbagai warna saat menggambar atau mewarnai'
    ELSE metadata.narrative_label
  END,
  metadata_version = 4,
  updated_at = now()
FROM indicators AS indicator
JOIN sub_areas AS sub_area ON sub_area.id = indicator.sub_area_id
JOIN development_areas AS area ON area.id = sub_area.development_area_id
JOIN assessment_frameworks AS framework ON framework.id = area.framework_id
WHERE metadata.indicator_id = indicator.id
  AND metadata.school_id = framework.school_id
  AND indicator.school_id = metadata.school_id
  AND sub_area.school_id = metadata.school_id
  AND area.school_id = metadata.school_id
  AND framework.name = 'DEFAULT_TK_REPORT_TEMPLATE'
  AND framework.is_active = true
  AND (
    (area.position = 5 AND sub_area.position = 1 AND indicator.position = 6)
    OR (area.position = 5 AND sub_area.position = 3 AND indicator.position = 1)
    OR (area.position = 6 AND sub_area.position = 1 AND indicator.position = 1)
    OR (area.position = 6 AND sub_area.position = 2 AND indicator.position IN (1, 3, 4, 5, 6, 8, 9, 10))
  );
