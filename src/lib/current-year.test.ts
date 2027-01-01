import { expect, it } from "vitest";
import { yearAwaitingRecords } from "@/lib/current-year";

it("names a new year only until its first record arrives", () => {
  expect(yearAwaitingRecords(["2025", "2026"], "2027-01-01T00:39:39Z")).toBe("2027");
  expect(yearAwaitingRecords(["2026", "2027"], "2027-01-09T00:00:00Z")).toBeNull();
});
