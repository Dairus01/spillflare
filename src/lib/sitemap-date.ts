import type { SpillRow } from "@/types/domain";

const dateOnlyPattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const dateTimePattern = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function hasValidCalendarDate(year: number, month: number, day: number) {
  if (year < 1000 || month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function parseW3cDate(value?: string | null) {
  if (!value) return undefined;
  const match = value.match(dateOnlyPattern) ?? value.match(dateTimePattern);
  if (!match) return undefined;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!hasValidCalendarDate(year, month, day)) return undefined;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp) : undefined;
}

const incidentDateCache = new WeakMap<SpillRow, { date: Date | undefined }>();

/** Snapshot rows never change, so each date is parsed and checked once. */
export function trustedIncidentLastModified(
  spill: SpillRow,
  retrievedAt?: Date,
) {
  let cached = incidentDateCache.get(spill);
  if (!cached) {
    cached = { date: consistentIncidentDate(spill) };
    incidentDateCache.set(spill, cached);
  }
  // A source incident cannot reliably modify a snapshot before it occurred.
  if (retrievedAt && cached.date && cached.date.getTime() > retrievedAt.getTime()) {
    return undefined;
  }
  return cached.date;
}

function consistentIncidentDate(spill: SpillRow) {
  // Incident dates in the source are date-only fields. Reject permissive
  // JavaScript interpretations such as 2015-03-8 or slash-formatted dates.
  if (!dateOnlyPattern.test(spill.incidentdate ?? "")) return undefined;
  const incidentDate = parseW3cDate(spill.incidentdate);
  if (!incidentDate) return undefined;

  // Preserve legitimate historical incidents, but reject extreme internal
  // contradictions. The current dataset's next-largest report gap is 10 years;
  // the offending 1902 record reports the event in 2024 (a 122-year gap).
  const reportDate = parseW3cDate(spill.reportdate);
  if (reportDate) {
    const incidentYear = incidentDate.getUTCFullYear();
    const reportYear = reportDate.getUTCFullYear();
    if (reportYear - incidentYear > 10 || incidentDate > reportDate) {
      return undefined;
    }
  }

  return incidentDate;
}

/** Records whose trusted incident date falls in the 12 months ending at retrieval. */
export function spillsInLastTwelveMonths(spills: SpillRow[], retrievedAt: Date) {
  const start = new Date(retrievedAt);
  start.setUTCFullYear(start.getUTCFullYear() - 1);
  return spills
    .map((row) => ({ row, date: trustedIncidentLastModified(row, retrievedAt) }))
    .filter((item): item is { row: SpillRow; date: Date } => Boolean(item.date && item.date > start))
    .sort((a, b) => b.date.getTime() - a.date.getTime() || String(a.row.id).localeCompare(String(b.row.id)))
    .map(({ row }) => row);
}

/** Return the year only when the source incident date passes the trusted-date rules. */
export function trustedIncidentYear(spill: SpillRow, retrievedAt?: Date) {
  return trustedIncidentLastModified(spill, retrievedAt)
    ?.getUTCFullYear()
    .toString();
}
