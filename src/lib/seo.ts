import type { SpillRow } from "@/types/domain";
import { memoBySource } from "@/lib/memo";
import { formatDate, stateCodes } from "@/lib/format";

export function spillStateName(row: SpillRow) {
  return stateCodes[row.statesaffected ?? ""] ?? row.statesaffected ?? null;
}

export function spillYear(row: SpillRow) {
  return row.incidentdate?.match(/^\d{4}/)?.[0] ?? null;
}

export function isIndexableSpill(row: SpillRow) {
  return Boolean(row.incidentdate || row.sitelocationname || row.company);
}

function shorten(value: string, limit = 60) {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= limit) return text;
  return `${text.slice(0, limit).replace(/\s+\S*$/, "")}…`;
}

export function spillSeoTitle(row: SpillRow) {
  const place = row.sitelocationname || row.lga || spillStateName(row);
  const location = place ? shorten(place) : null;
  // The full date separates repeat incidents at one facility in the same year.
  const year = row.incidentdate ? formatDate(row.incidentdate) : null;
  const subject = location ? `Oil Spill at ${location}` : "Nigeria Oil Spill Record";
  const context = [row.company, year].filter(Boolean).join(", ");
  return context ? `${subject} – ${context}` : `${subject} ${row.incidentnumber ?? row.id}`;
}

const titleCounts = memoBySource((rows: SpillRow[]) => {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const title = spillSeoTitle(row);
    counts.set(title, (counts.get(title) ?? 0) + 1);
  }
  return counts;
});

/** Add the record ID only when another record would have the same title. */
export function uniqueSpillTitle(row: SpillRow, rows: SpillRow[]) {
  const title = spillSeoTitle(row);
  return (titleCounts(rows).get(title) ?? 0) > 1 ? `${title}, record ${row.id}` : title;
}

export function spillSeoDescription(row: SpillRow) {
  const location = row.sitelocationname || row.lga || "an unspecified location";
  const state = spillStateName(row);
  const details = [
    `View the NOSDRA oil spill record for ${location}${state ? `, ${state} State` : ""}`,
    row.company ? `involving ${row.company}` : null,
    row.incidentdate ? `dated ${formatDate(row.incidentdate)}` : null,
    row.cause ? `including reported cause, facility, quantity and source evidence where supplied` : `including source fields and evidence where supplied`,
  ].filter(Boolean);
  return `${details.join(" ")}. Incident ${row.incidentnumber ?? row.id}.`;
}
