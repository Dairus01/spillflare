import { describe, expect, it } from "vitest";
import { findSpill, getLgaGroups, getSpills } from "@/lib/data";
import { slimBoundaries } from "@/lib/geo-slim";
import { buildLgaGroups } from "@/lib/lgas";
import { pageMetadata } from "@/lib/metadata";
import { operatorGroups, operatorPath } from "@/lib/operators";
import { buildSitemapGroups } from "@/lib/sitemaps";
import { buildSpillProfile, leadingCause } from "@/lib/spill-profile";
import type { FeatureCollection, SpillRow } from "@/types/domain";

const square = [[[5, 5], [5, 6], [6, 6], [6, 5], [5, 5]]];
const geo: FeatureCollection = { type: "FeatureCollection", features: [["Rivers", "Emohua"], ["Bayelsa", "Southern Ijaw"], ["Kwara", "Irepodun"], ["Osun", "Irepodun"]].map(([admin1name, admin2name]) => ({ type: "Feature", properties: { admin1name, admin2name }, geometry: { type: "Polygon", coordinates: square } })) };

describe("operator grouping", () => {
  it("joins spelling variants but never merges different labels", () => {
    const rows: SpillRow[] = [{ id: "1", company: "OANDO" }, { id: "2", company: "Oando" }, { id: "3", company: "NAOC" }, { id: "4", company: "NYD" }];
    const groups = operatorGroups(rows);
    expect(groups.get("oando")?.rows).toHaveLength(2);
    expect(groups.get("naoc")?.rows).toHaveLength(1);
    expect(groups.has("nyd")).toBe(false);
    expect(operatorPath("nyd")).toBeNull();
    expect(groups.get("naoc")?.indexable).toBe(false);
  });
});

describe("LGA grouping", () => {
  it("requires the LGA and state to agree, accepting reviewed spellings", () => {
    const rows: SpillRow[] = [
      { id: "1", company: "A", lga: "Emuoha", statesaffected: "RI" },
      { id: "2", company: "A", lga: "Southern-Ijaw", statesaffected: "BY" },
      { id: "3", company: "A", lga: "Southern Ijaw", statesaffected: "RI" },
      { id: "4", company: "A", lga: "Southern Ijaw" },
    ];
    const groups = buildLgaGroups(geo, rows, []);
    expect(groups.get("rivers/emohua")?.spills.map((row) => row.id)).toEqual(["1"]);
    expect(groups.get("bayelsa/southern-ijaw")?.spills.map((row) => row.id)).toEqual(["2"]);
  });

  it("does not attach flare values to a name shared by two states", () => {
    const flares = [{ name: "Irepodun", mscf: 5, month: "2025-01" }, { name: "Emohua", mscf: 7, month: "2025-01" }, { name: "Emohua", mscf: null, month: "2025-02" }];
    const groups = buildLgaGroups(geo, [], flares);
    expect(groups.get("kwara/irepodun")?.flares).toHaveLength(0);
    expect(groups.get("rivers/emohua")?.flares).toHaveLength(1);
  });
});

describe("spill profiles", () => {
  it("keeps missing causes and quantities out of the headline", () => {
    const profile = buildSpillProfile([
      { id: "1", incidentdate: "2024-01-02", cause: "cor", estimatedquantity: "0" },
      { id: "2", incidentdate: "2024-01-03", cause: "" },
      { id: "3", incidentdate: "bad", cause: "" },
    ], new Date("2025-01-01"));
    expect(profile).toMatchObject({ total: 3, dated: 2, withQuantity: 1, withCause: 1, earliest: "2024-01-02", latest: "2024-01-03" });
    expect(leadingCause(profile)?.category).toBe("corrosion");
  });
});

describe("addresses and metadata", () => {
  it("prefers a record ID over an identical incident number", async () => {
    const rows = await getSpills();
    const ids = new Set(rows.map((row) => row.id));
    const clash = rows.find((row) => row.incidentnumber && row.incidentnumber !== row.id && ids.has(row.incidentnumber));
    expect(clash).toBeDefined();
    expect((await findSpill(clash!.incidentnumber!))?.id).toBe(clash!.incidentnumber);
  });

  it("gives each page a canonical, a share image and matching social text", () => {
    const result = pageMetadata({ title: "T", description: "D", path: "/x", noindex: true });
    expect(result.alternates).toEqual({ canonical: "/x" });
    expect(result.robots).toEqual({ index: false, follow: true });
    expect(result.openGraph).toMatchObject({ title: "T", url: "/x" });
    expect(result.twitter).toMatchObject({ card: "summary_large_image", description: "D" });
  });

  it("lists only LGA and company pages with enough records", async () => {
    const [groups, lgas, spills] = await Promise.all([buildSitemapGroups(), getLgaGroups(), getSpills()]);
    const paths = (name: string) => groups.find((group) => group.name === name)!.entries.map((entry) => new URL(entry.url).pathname);
    expect(paths("lgas").sort()).toEqual([...lgas.values()].filter((group) => group.indexable).map((group) => group.path).sort());
    expect(paths("companies")).toHaveLength([...operatorGroups(spills).values()].filter((group) => group.indexable).length);
    expect(paths("companies")).toContain("/companies/naoc");
  });

  it("shrinks display boundaries without losing features", () => {
    const slim = slimBoundaries(geo);
    expect(slim.features).toHaveLength(geo.features.length);
    expect(slim.features[0].properties).toEqual({});
  });
});
