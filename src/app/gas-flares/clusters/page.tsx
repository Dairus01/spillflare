import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd } from "@/components/json-ld";
import { DataNote, SourceRail } from "@/components/ui";
import { getFlareRows, getGeo, getMetadata } from "@/lib/data";
import { formatDate, formatNumber, formatVolume, numberOrNull, slugify } from "@/lib/format";
import { featureContainsPoint, flareCoordinate, uniqueLatestRows } from "@/lib/geo-relations";
import { ogImagePath, pageMetadata } from "@/lib/metadata";
import { siteUrl } from "@/lib/site";
import type { FlareRow } from "@/types/domain";

const title = "Gas Flare Clusters in Nigeria by State";
const description = "Browse every gas flare cluster published by the Nigeria Gas Flare Tracker, grouped by state, with the latest monthly estimate for each site cluster.";
export const metadata: Metadata = pageMetadata({ title, description, path: "/gas-flares/clusters", image: ogImagePath("page", "gas-flares") });

export default async function ClustersPage() {
  const [rows, states, source] = await Promise.all([getFlareRows("cluster"), getGeo("states"), getMetadata()]);
  const latest = uniqueLatestRows(rows.filter((row) => row.month && numberOrNull(row.mscf) !== null)).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
  const groups = new Map<string, FlareRow[]>();
  for (const row of latest) {
    const coordinate = flareCoordinate(row);
    const state = coordinate ? states.features.find((feature) => featureContainsPoint(feature, coordinate)) : undefined;
    const name = state ? String(state.properties.admin1name) : "Offshore or outside a mapped state";
    groups.set(name, [...(groups.get(name) ?? []), row]);
  }
  const sorted = [...groups.entries()].sort((a, b) => Number(a[0].startsWith("Offshore")) - Number(b[0].startsWith("Offshore")) || b[1].length - a[1].length || a[0].localeCompare(b[0]));
  return <>
    <JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${siteUrl}/gas-flares/clusters#webpage`, url: `${siteUrl}/gas-flares/clusters`, name: title, description, isPartOf: { "@id": `${siteUrl}/#website` } }} />
    <section className="page-hero"><div className="container"><Breadcrumbs items={[{ label: "Gas flaring", href: "/gas-flares" }, { label: "Clusters", href: "/gas-flares/clusters" }]} /><span className="eyebrow">Nigeria Gas Flare Tracker</span><h1>Gas flare clusters in Nigeria</h1><p>A cluster is a group of nearby flares defined by the tracker. This directory lists {formatNumber(latest.length)} clusters with at least one supplied monthly value, grouped by the state that contains the cluster&apos;s coordinate.</p></div></section>
    <SourceRail label="Gas Flare Tracker · cluster aggregation" observation={source.sources.flareCluster?.latestObservation} retrieved={source.retrievedAt} />
    <div className="container page-pad stack">
      <DataNote>Each value is the latest month supplied for that cluster, and the month can differ between clusters. An absent month is not a zero.</DataNote>
      {sorted.map(([state, items]) => <section className="panel" key={state}><div className="panel-head"><h2>{groups.has(state) && !state.startsWith("Offshore") ? <Link href={`/places/states/${slugify(state)}`}>{state}</Link> : state}</h2><span className="mono">{formatNumber(items.length)} {items.length === 1 ? "cluster" : "clusters"}</span></div><ul className="directory-grid">{items.map((row) => <li key={row.name}><Link href={`/gas-flares/clusters/${encodeURIComponent(row.name)}`}>{row.name}</Link><small>{formatVolume(row.mscf)} · {formatDate(row.month, { month: "short", year: "numeric" })}</small></li>)}</ul></section>)}
    </div>
  </>;
}
