import type { FeatureCollection, FlareRow, GeoFeature, SpillRow } from "@/types/domain";
import { numberOrNull, slugify } from "@/lib/format";
import { isIndexableSpill } from "@/lib/seo";
import { spillStateNames } from "@/lib/spill-state";

/** Standard spellings for boundary-layer names that search users would not recognise. */
const displayNames: Record<string, string> = {
  Yenegoa: "Yenagoa",
  "Obia/Akpor": "Obio/Akpor",
  "Port-Harcourt": "Port Harcourt",
  "Esit - Eket": "Esit Eket",
};

/** Reviewed spelling variants and local-government acronyms in the spill feed, keyed by state. */
const spillAliases: Record<string, string> = {
  "rivers/emuoha": "emohua",
  "rivers/ikwere": "ikwerre",
  "rivers/onelga": "ogba-egbema-ndoni",
  "rivers/okirika": "okrika",
  "rivers/ahoda-west": "ahoada-west",
  "rivers/abua-odua": "abua-odual",
  "rivers/ogo-bolo": "ogu-bolo",
  "bayelsa/silga": "southern-ijaw",
  "edo/ohionmwon": "orhionmwon",
  "delta/bururtu": "burutu",
  "delta/ugheli-south": "ughelli-south",
};

export type LgaGroup = {
  slug: string;
  name: string;
  trackerName: string;
  state: string;
  stateSlug: string;
  path: string;
  feature: GeoFeature;
  spills: SpillRow[];
  flares: FlareRow[];
  indexable: boolean;
};

/**
 * Join records to an LGA only when the source names both the LGA and its state
 * and that pair exists in the boundary layer. Location text is never used.
 */
export function buildLgaGroups(geo: FeatureCollection, spills: SpillRow[], flares: FlareRow[]) {
  const groups = new Map<string, LgaGroup>();
  const nameCounts = new Map<string, number>();
  for (const feature of geo.features) {
    const trackerName = String(feature.properties.admin2name ?? "");
    const state = String(feature.properties.admin1name ?? "");
    if (!trackerName || !state) continue;
    const name = displayNames[trackerName] ?? trackerName;
    const slug = slugify(name);
    const stateSlug = slugify(state);
    nameCounts.set(trackerName, (nameCounts.get(trackerName) ?? 0) + 1);
    groups.set(`${stateSlug}/${slug}`, { slug, name, trackerName, state, stateSlug, path: `/places/states/${stateSlug}/${slug}`, feature, spills: [], flares: [], indexable: false });
  }
  for (const row of spills) {
    if (!row.lga || !isIndexableSpill(row)) continue;
    const lga = slugify(row.lga);
    for (const state of spillStateNames(row)) {
      const key = `${slugify(state)}/${lga}`;
      const alias = spillAliases[key];
      (groups.get(key) ?? (alias ? groups.get(`${slugify(state)}/${alias}`) : undefined))?.spills.push(row);
    }
  }
  // The flare series has no state field, so a name shared by two states cannot be joined safely.
  const byTrackerName = new Map([...groups.values()].filter((group) => nameCounts.get(group.trackerName) === 1).map((group) => [group.trackerName, group]));
  for (const row of flares) {
    if (row.month && numberOrNull(row.mscf) !== null) byTrackerName.get(row.name)?.flares.push(row);
  }
  for (const group of groups.values()) {
    group.flares.sort((a, b) => String(a.month).localeCompare(String(b.month)));
    group.indexable = group.spills.length >= 10 || group.flares.length >= 12;
  }
  return groups;
}
