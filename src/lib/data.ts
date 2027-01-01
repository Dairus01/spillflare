import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type {
  FeatureCollection,
  FlareRow,
  SourceMetadata,
  SpillRow,
} from "@/types/domain";
import { numberOrNull, slugify, spillPath } from "@/lib/format";
import { buildLgaGroups } from "@/lib/lgas";
import { memoBySource } from "@/lib/memo";
import { operatorPath } from "@/lib/operators";
import { parseW3cDate, trustedIncidentLastModified } from "@/lib/sitemap-date";
import { mergeRuntimeMetadata, type RuntimeMetadata } from "@/lib/runtime-metadata";

const runtimeDataRoot = process.env.SPILLFLARE_DATA_DIR?.trim();
const snapshotDirectory = runtimeDataRoot
  ? join(runtimeDataRoot, "current")
  : join(process.cwd(), "data", "snapshots");
const snapshotCache = new Map<string, Promise<unknown>>();

// Keep each parsed release in memory so requests do not repeatedly read and
// parse the 15 MB spill dataset. Production switches immutable releases and
// reloads this single process only after a validated data change.
async function readSnapshot<T>(name: string): Promise<T> {
  let snapshot = snapshotCache.get(name);
  if (!snapshot) {
    snapshot = readFile(join(snapshotDirectory, `${name}.json`), "utf8").then(
      (contents) => JSON.parse(contents) as T,
    );
    snapshotCache.set(name, snapshot);
  }
  return snapshot as Promise<T>;
}

const getSnapshotMetadata = () => readSnapshot<SourceMetadata>("metadata");

export async function getMetadata() {
  const snapshot = await getSnapshotMetadata();
  if (!runtimeDataRoot) return snapshot;
  try {
    // Deliberately not process-memoized: this is a small operational document,
    // unlike the 15 MB immutable spill snapshot cached above.
    const runtime = JSON.parse(
      await readFile(join(runtimeDataRoot, "runtime-metadata.json"), "utf8"),
    ) as RuntimeMetadata;
    return mergeRuntimeMetadata(snapshot, runtime);
  } catch {
    return snapshot;
  }
}

export async function getRefreshStatus() {
  if (!runtimeDataRoot) return null;
  try {
    return JSON.parse(await readFile(join(runtimeDataRoot, "status.json"), "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}
export const getSpills = () => readSnapshot<SpillRow[]>("spillsPrimary");
export const getFlareRows = (
  area: "state" | "lga" | "cluster" | "block" | "company" | "onshore_offshore",
) =>
  readSnapshot<FlareRow[]>(
    `flare${area === "lga" ? "Lga" : area === "onshore_offshore" ? "OnshoreOffshore" : `${area[0].toUpperCase()}${area.slice(1)}`}`,
  );
export const getGeo = (
  area:
    | "states"
    | "lgas"
    | "blocks"
    | "clusters"
    | "onshore_offshore"
    | "locations"
    | "population"
    | "oilfields",
) =>
  readSnapshot<FeatureCollection>(
    `geo${area === "lgas" ? "Lgas" : area === "onshore_offshore" ? "OnshoreOffshore" : `${area[0].toUpperCase()}${area.slice(1)}`}`,
  );

export async function getLatestSpills(limit = 8) {
  const [spills, metadata] = await Promise.all([getSpills(), getMetadata()]);
  const retrievedAt = parseW3cDate(metadata.retrievedAt);
  return spills
    .map((row) => ({ row, date: trustedIncidentLastModified(row, retrievedAt) }))
    .filter((item): item is { row: SpillRow; date: Date } => Boolean(item.date))
    .sort((a, b) => b.date.getTime() - a.date.getTime() || String(a.row.id).localeCompare(String(b.row.id)))
    .map(({ row }) => row)
    .slice(0, limit);
}

const spillIndex = memoBySource((rows: SpillRow[]) => {
  const byId = new Map<string, SpillRow>();
  const byIncidentNumber = new Map<string, SpillRow>();
  for (const row of rows) {
    if (!byId.has(row.id)) byId.set(row.id, row);
    if (row.incidentnumber && !byIncidentNumber.has(row.incidentnumber)) byIncidentNumber.set(row.incidentnumber, row);
  }
  return { byId, byIncidentNumber };
});

/** Record IDs win: some incident numbers are identical to another record's ID. */
export async function findSpill(id: string) {
  const index = spillIndex(await getSpills());
  return index.byId.get(id) ?? index.byIncidentNumber.get(id) ?? null;
}

let lgaCache: { spills: SpillRow[]; groups: ReturnType<typeof buildLgaGroups> } | undefined;

export async function getLgaGroups() {
  const [geo, spills, flares] = await Promise.all([getGeo("lgas"), getSpills(), getFlareRows("lga")]);
  if (lgaCache?.spills !== spills) lgaCache = { spills, groups: buildLgaGroups(geo, spills, flares) };
  return lgaCache.groups;
}

const latestMonth = memoBySource((rows: FlareRow[]) =>
  rows.reduce((latest, row) => (row.month && row.month > latest && numberOrNull(row.mscf) !== null ? row.month : latest), ""),
);

export async function latestFlareMonth(area: Parameters<typeof getFlareRows>[0]) {
  return latestMonth(await getFlareRows(area));
}

export async function flarePeriod(
  area: Parameters<typeof getFlareRows>[0],
  period?: string,
) {
  const month = period ?? (await latestFlareMonth(area));
  return (await getFlareRows(area))
    .filter((row) => row.month === month && numberOrNull(row.mscf) !== null)
    .sort((a, b) => (numberOrNull(b.mscf) ?? 0) - (numberOrNull(a.mscf) ?? 0));
}

export async function flareSeries(
  area: Parameters<typeof getFlareRows>[0],
  name: string,
) {
  return (await getFlareRows(area))
    .filter(
      (row) =>
        row.name.toLowerCase() === name.toLowerCase() &&
        row.month &&
        numberOrNull(row.mscf) !== null,
    )
    .sort((a, b) => String(a.month).localeCompare(String(b.month)));
}

export function spillCoordinates(row: SpillRow) {
  const lat = numberOrNull(row.latitude);
  const lng = numberOrNull(row.longitude);
  return lat !== null &&
    lng !== null &&
    lat >= -5 &&
    lat <= 16 &&
    lng >= -2 &&
    lng <= 16
    ? { lat, lng }
    : null;
}

export function parseAttachments(row: SpillRow) {
  if (!row.attachments) return [] as Array<{ url: string; caption: string }>;
  try {
    const parsed = JSON.parse(row.attachments);
    return Array.isArray(parsed) ? parsed.filter((item) => item?.url) : [];
  } catch {
    return [];
  }
}

export async function searchAll(query: string, limit = 30) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const [spills, state, lga, cluster, block, companies, oilfields] =
    await Promise.all([
      getSpills(),
      getFlareRows("state"),
      getFlareRows("lga"),
      getFlareRows("cluster"),
      getFlareRows("block"),
      getFlareRows("company"),
      getGeo("oilfields"),
    ]);
  const results: Array<{
    type: string;
    title: string;
    subtitle: string;
    href: string;
  }> = [];
  for (const row of spills) {
    if (
      [
        row.incidentnumber,
        row.company,
        row.sitelocationname,
        row.lga,
        row.statesaffected,
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle)
    )
      results.push({
        type: "Oil spill",
        title: `Incident ${row.incidentnumber ?? row.id}`,
        subtitle: row.sitelocationname ?? "Location not supplied",
        href: spillPath(row.id),
      });
    if (results.length >= limit) break;
  }
  const operators = new Map(
    spills.flatMap((row) => {
      const path = operatorPath(row.company);
      return path && row.company!.toLowerCase().includes(needle) ? [[path, row.company!] as const] : [];
    }),
  );
  for (const [href, title] of operators) results.unshift({ type: "Operator", title, subtitle: "Oil spill records by operator", href });
  const groups = [
    ["State", state, "/places/states/"],
    ["LGA", lga, "/gas-flares?area=lga&q="],
    ["Flare cluster", cluster, "/gas-flares/clusters/"],
    ["Oil block", block, "/oil-blocks/"],
    ["Company", companies, "/gas-flares/companies?name="],
  ] as const;
  for (const [type, rows, prefix] of groups)
    for (const row of rows)
      if (
        row.name.toLowerCase().includes(needle) &&
        !results.some((item) => item.title === row.name && item.type === type)
      )
        results.push({
          type,
          title: row.name,
          subtitle: "Source-backed tracker record",
          href: `${prefix}${type === "LGA" || type === "Flare cluster" ? encodeURIComponent(row.name) : slugify(row.name)}`,
        });
  for (const feature of oilfields.features) {
    const name = String(feature.properties.name ?? "");
    if (name.toLowerCase().includes(needle))
      results.push({
        type: "Oilfield",
        title: name,
        subtitle: "Gas Flare Tracker geography",
        href: `/search?q=${encodeURIComponent(name)}`,
      });
  }
  return results.slice(0, limit);
}
