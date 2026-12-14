import {
  AGE_NARRATIVE_METADATA_VERSION,
  ageNarrativeMetadata,
} from "./age-narrative-metadata";

type Queryable = {
  query: (text: string, values?: any[]) => Promise<{ rows: any[] }>;
};

/** Backfill existing variants as well as new ones, without touching assessments or narratives. */
export async function seedAgeNarrativeMetadata(
  client: Queryable,
  schoolId: string,
  age: number,
  templateName: string,
) {
  if (age !== 3 && age !== 5) return;
  const result = await client.query(
    `SELECT i.id,i.description,area.position AS area_position,
      sub.position AS sub_position,i.position AS indicator_position
    FROM indicators i
    JOIN sub_areas sub ON sub.id=i.sub_area_id AND sub.school_id=$1
    JOIN development_areas area ON area.id=sub.development_area_id AND area.school_id=$1
    JOIN assessment_frameworks framework ON framework.id=area.framework_id AND framework.school_id=$1
    WHERE i.school_id=$1 AND framework.name=$2 AND framework.is_active`,
    [schoolId, templateName],
  );
  const rows = result.rows.flatMap((row) => {
    const item = ageNarrativeMetadata(
      age,
      Number(row.area_position),
      Number(row.sub_position),
      Number(row.indicator_position),
      String(row.description),
    );
    return item ? [{ id: row.id, ...item }] : [];
  });
  if (!rows.length) return;
  await client.query(
    `INSERT INTO indicator_narrative_metadata
    (school_id,indicator_id,semantic_group,competency_concept,narrative_label,observation_type,narrative_mode,recommendation_tags,metadata_version)
    SELECT $1, item.id, item."semanticGroup", item."competencyConcept", item."narrativeLabel",
      item."observationType", item."narrativeMode", ARRAY(SELECT jsonb_array_elements_text(item."recommendationTags")), $3
    FROM jsonb_to_recordset($2::jsonb) AS item(id uuid,"semanticGroup" text,"competencyConcept" text,"narrativeLabel" text,"observationType" text,"narrativeMode" text,"recommendationTags" jsonb)
    ON CONFLICT(indicator_id) DO UPDATE SET semantic_group=EXCLUDED.semantic_group,
      competency_concept=EXCLUDED.competency_concept,narrative_label=EXCLUDED.narrative_label,
      observation_type=EXCLUDED.observation_type,narrative_mode=EXCLUDED.narrative_mode,
      recommendation_tags=EXCLUDED.recommendation_tags,metadata_version=EXCLUDED.metadata_version,updated_at=now()
    WHERE indicator_narrative_metadata.metadata_version IS DISTINCT FROM EXCLUDED.metadata_version`,
    [schoolId, JSON.stringify(rows), AGE_NARRATIVE_METADATA_VERSION],
  );
}
