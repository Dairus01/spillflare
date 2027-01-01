import { expect, it } from "vitest";
import { spillsInLastTwelveMonths } from "@/lib/sitemap-date";
import type { SpillRow } from "@/types/domain";

// The same calendar day one year earlier belongs to the previous 12 months.
it("keeps only dated records from the 12 months before retrieval, newest first", () => {
  const rows = ["2026-01-01", "2026-01-02", "2026-12-21", "2027-02-01", null].map((incidentdate, index) => ({ id: String(index), incidentdate }) as SpillRow);
  expect(spillsInLastTwelveMonths(rows, new Date("2027-01-01T00:39:39Z")).map((row) => row.id)).toEqual(["2", "1"]);
});
