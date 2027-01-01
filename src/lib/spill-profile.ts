import type { SpillRow } from "@/types/domain";
import { numberOrNull } from "@/lib/format";
import { operatorSlug } from "@/lib/operators";
import { trustedIncidentLastModified } from "@/lib/sitemap-date";
import { causeCategoryLabels, causeCategoryOrder, classifyCause, type CauseCategory } from "@/lib/spill-causes";
import { spillStateNames } from "@/lib/spill-state";

export type Ranked = { name: string; count: number };

const add = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);
const ranked = (map: Map<string, number>): Ranked[] => [...map.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Describe any subset of spill records using the shared trusted-date, state and cause rules. */
export function buildSpillProfile(rows: SpillRow[], retrievedAt?: Date) {
  const years = new Map<string, number>();
  const monthly = months.map((name) => ({ name, count: 0 }));
  const states = new Map<string, number>();
  const operators = new Map<string, number>();
  const causes = new Map<CauseCategory, number>();
  const dated: Array<{ row: SpillRow; date: Date }> = [];
  let withQuantity = 0;
  let markedInvalid = 0;
  for (const row of rows) {
    const date = trustedIncidentLastModified(row, retrievedAt);
    if (date) {
      dated.push({ row, date });
      add(years, String(date.getUTCFullYear()));
      monthly[date.getUTCMonth()].count += 1;
    }
    for (const state of spillStateNames(row)) add(states, state);
    if (operatorSlug(row.company)) add(operators, row.company!);
    const { category } = classifyCause(row.cause);
    causes.set(category, (causes.get(category) ?? 0) + 1);
    if (numberOrNull(row.estimatedquantity) !== null) withQuantity += 1;
    if (row.status?.trim().toLowerCase() === "invalid") markedInvalid += 1;
  }
  dated.sort((a, b) => b.date.getTime() - a.date.getTime() || String(a.row.id).localeCompare(String(b.row.id)));
  const withCause = rows.length - (causes.get("missing") ?? 0);
  return {
    total: rows.length,
    dated: dated.length,
    withQuantity,
    withCause,
    markedInvalid,
    earliest: dated.at(-1)?.row.incidentdate ?? null,
    latest: dated[0]?.row.incidentdate ?? null,
    yearly: [...years.entries()].map(([year, count]) => ({ year, count })).sort((a, b) => a.year.localeCompare(b.year)),
    monthly,
    states: ranked(states),
    operators: ranked(operators),
    causes: causeCategoryOrder.map((category) => ({ category, name: causeCategoryLabels[category], count: causes.get(category) ?? 0 })).filter((item) => item.count > 0),
    recent: dated.slice(0, 12).map(({ row }) => row),
  };
}

export type SpillProfile = ReturnType<typeof buildSpillProfile>;

/** The leading cause that actually explains something: blanks and undecided rows are not causes. */
export function leadingCause(profile: SpillProfile) {
  return profile.causes.filter((item) => item.category !== "missing" && item.category !== "yet_to_be_determined" && item.category !== "other").sort((a, b) => b.count - a.count)[0] ?? null;
}
