import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "../scripts/build.mjs";
import { buildPages } from "../scripts/pages.mjs";

const csv = (...rows) => rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\r\n");
const CSV = {
  institutions: csv(
    ["CRICOS Provider Code", "Trading Name", "Institution Name", "Institution Type", "Website", "Postal Address City", "Postal Address State"],
    ["00001A", "Gone College", "Gone Pty Ltd", "Private", "", "Southport", "QLD"],
    ["00002B", "N/A", "Placeholder Pty Ltd", "Private", "", "Carlton", "VIC"],
    ["00003C", "Nava College", "Nava Pty Ltd", "Private", "", "Perth", "WA"]),
  courses: csv(
    ["CRICOS Provider Code", "CRICOS Course Code", "Course Name", "VET National Code", "Field of Education 1 Broad Field", "Field of Education 1 Detailed Field", "Field of Education 2 Detailed Field", "Course Level", "Duration (Weeks)", "Expired"],
    ...["A", "B", "C"].map((x, i) => [`0000${i + 1}${x}`, `10000${x}`, `Course ${x}`, "BSB1", "08", "0803", "", "Diploma", "52", "No"])),
  locations: csv(
    ["CRICOS Provider Code", "Location Name", "Address Line 1", "City", "State", "Postcode"],
    ["00001A", "Main", "1 St", "Southport", "QLD", "4215"], ["00002B", "Main", "2 St", "Carlton", "VIC", "3053"], ["00003C", "Main", "3 St", "Perth", "WA", "6000"]),
  courseLocations: csv(
    ["CRICOS Provider Code", "CRICOS Course Code", "Location Name"],
    ["00001A", "10000A", "Main"], ["00002B", "10000B", "Main"], ["00003C", "10000C", "Main"]),
};

test("CSVs to pages: excluded providers vanish, placeholder names fall back, pages show the data date", async () => {
  const dir = await mkdtemp(join(tmpdir(), "cricos-"));
  try {
    const data = build(CSV, "2026-12-01", new Map([["00001A", "test"]]));
    assert.equal(await buildPages(data, dir), 2);
    assert.deepEqual([data.meta.providers, data.meta.courses, data.meta.locations], [2, 2, 2]);
    const index = await readFile(join(dir, "providers", "index.html"), "utf8");
    const sitemap = await readFile(join(dir, "sitemap.xml"), "utf8");
    assert.doesNotMatch(JSON.stringify(data) + index + sitemap, /00001A|10000A|Gone/);
    await assert.rejects(stat(join(dir, "provider", "00001A")), { code: "ENOENT" });
    // Positions shift when a provider is removed: each course must keep its own provider.
    assert.deepEqual(data.courses.rows.map((r) => [r[0], data.providers.rows[r[2]][1]]),
      [["10000B", "Placeholder Pty Ltd"], ["10000C", "Nava College"]]);
    const page = await readFile(join(dir, "provider", "00002B", "index.html"), "utf8");
    assert.match(page, /<title>Placeholder Pty Ltd courses/);
    assert.match(page, /dataset as at 2026-12-01/);
    assert.notEqual(data.meta.version, build(CSV, "2026-12-01", new Map()).meta.version);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
