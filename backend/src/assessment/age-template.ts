import { BadRequestException } from "@nestjs/common";
import type { PoolClient } from "pg";
import { DEFAULT_TK_TEMPLATE_NAME, type DefaultTkArea } from "./default-tk-template";
import { defaultTkTemplateAge3To4 } from "./default-tk-template-age-3-4";
import { defaultTkTemplateAge5To6 } from "./default-tk-template-age-5-6";
import { ensureDefaultTkFramework } from "./ensure-default-tk-framework";

export function templateNameForAge(age: number): string {
  if (age === 3) return "DEFAULT_TK_REPORT_TEMPLATE_3_4_V1";
  if (age === 4) return DEFAULT_TK_TEMPLATE_NAME;
  if (age === 5) return "DEFAULT_TK_REPORT_TEMPLATE_5_6_V1";
  throw new BadRequestException("Pilih kategori usia kelompok sebelum membuat raport.");
}

/** Called under the tenant transaction when the first report of a variant is created. */
export async function ensureAgeTemplate(client: PoolClient, schoolId: string, age: number) {
  const name = templateNameForAge(age);
  await client.query("SELECT id FROM schools WHERE id=$1 FOR UPDATE", [schoolId]);
  const defaultFramework = await client.query<{ id: string }>(
    "SELECT id FROM assessment_frameworks WHERE school_id=$1 AND name=$2 AND is_active LIMIT 1",
    [schoolId, DEFAULT_TK_TEMPLATE_NAME],
  );
  const defaultFrameworkId = defaultFramework.rows[0]?.id ?? await ensureDefaultTkFramework(client, schoolId);
  if (age === 4) return defaultFrameworkId;
  // ensureDefaultTkFramework locks the school row, serializing creation per tenant.
  const existing = await client.query<{ id: string }>(
    "SELECT id FROM assessment_frameworks WHERE school_id=$1 AND name=$2 AND is_active", [schoolId, name],
  );
  if (existing.rows[0]) return existing.rows[0].id;
  const framework = await client.query<{ id: string }>(
    `INSERT INTO assessment_frameworks(school_id,scale_id,name)
     SELECT school_id,scale_id,$3 FROM assessment_frameworks WHERE id=$1 AND school_id=$2 RETURNING id`,
    [defaultFrameworkId, schoolId, name],
  );
  const frameworkId = framework.rows[0].id;
  const areas: DefaultTkArea[] = age === 3 ? defaultTkTemplateAge3To4 : defaultTkTemplateAge5To6;
  for (const [ai, area] of areas.entries()) {
    const areaId = (await client.query<{ id: string }>(
      "INSERT INTO development_areas(school_id,framework_id,name,position) VALUES($1,$2,$3,$4) RETURNING id",
      [schoolId, frameworkId, area.name, ai + 1],
    )).rows[0].id;
    for (const [si, subArea] of area.subAreas.entries()) {
      const subId = (await client.query<{ id: string }>(
        "INSERT INTO sub_areas(school_id,development_area_id,name,position) VALUES($1,$2,$3,$4) RETURNING id",
        [schoolId, areaId, subArea.name, si + 1],
      )).rows[0].id;
      await client.query(
        `INSERT INTO indicators(school_id,sub_area_id,description,position)
         SELECT $1,$2,item.description,item.position::smallint
         FROM jsonb_array_elements_text($3::jsonb) WITH ORDINALITY AS item(description,position)`,
        [schoolId, subId, JSON.stringify(subArea.indicators)],
      );
      // Growth measurements must not be converted into developmental judgments.
      if (ai === 1 && si === 2) {
        await client.query(
          `INSERT INTO indicator_narrative_metadata(school_id,indicator_id,semantic_group,competency_concept,narrative_label,observation_type,narrative_mode,recommendation_tags,metadata_version)
           SELECT $1,id,'pertumbuhan-fisik','pengukuran-pertumbuhan',left(description,240),'MEASUREMENT','DEVELOPMENTAL','{}',1
           FROM indicators WHERE school_id=$1 AND sub_area_id=$2 AND position<=4`,
          [schoolId, subId],
        );
      }
    }
  }
  return frameworkId;
}
