/**
 * The snapshot's calendar year, but only while the source has no dated record
 * for it. Lets pages say "none yet" in January instead of looking out of date;
 * once a record arrives the year behaves like any other.
 */
export function yearAwaitingRecords(years: readonly string[], retrievedAt: string) {
  const year = retrievedAt.slice(0, 4);
  return years.includes(year) ? null : year;
}
