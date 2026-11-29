import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("narrative mode migration", () => {
  it("defaults existing metadata to developmental wording and allows interest wording", async () => {
    const migration = await readFile(
      resolve(
        process.cwd(),
        "src/database/migrations/061_indicator_narrative_mode.sql",
      ),
      "utf8",
    );

    expect(migration).toContain(
      "ADD COLUMN narrative_mode varchar(20) NOT NULL DEFAULT 'DEVELOPMENTAL'",
    );
    expect(migration).toContain(
      "CHECK (narrative_mode IN ('DEVELOPMENTAL', 'INTEREST'))",
    );
    expect(migration).toContain("metadata.school_id = framework.school_id");
    expect(migration).toMatch(
      /WHEN area\.position = 6\s+AND \(\(sub_area\.position = 1 AND indicator\.position = 1\)/,
    );
  });
});
