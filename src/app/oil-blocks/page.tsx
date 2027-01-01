import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd } from "@/components/json-ld";
import { DataNote, SourceRail } from "@/components/ui";
import { getFlareRows, getMetadata } from "@/lib/data";
import { formatDate, formatNumber, formatVolume, numberOrNull, slugify } from "@/lib/format";
import { uniqueLatestRows } from "@/lib/geo-relations";
import { ogImagePath, pageMetadata } from "@/lib/metadata";
import { siteUrl } from "@/lib/site";
import type { FlareRow } from "@/types/domain";

const title = "Nigeria Oil Blocks: OML & OPL List with Flare Data";
const description = "Browse Nigerian oil blocks by OML and OPL number. Open a block for its gas flare estimates, mapped boundary and oil spill records that mention it.";
export const metadata: Metadata = pageMetadata({ title, description, path: "/oil-blocks", image: ogImagePath("page", "oil-blocks") });

export default async function BlocksPage() {
  const [rows, source] = await Promise.all([getFlareRows("block"), getMetadata()]);
  const latest = new Map(uniqueLatestRows(rows.filter((row) => row.month && numberOrNull(row.mscf) !== null)).map((row) => [row.name, row]));
  const names = [...new Set(rows.map((row) => row.name).filter(Boolean))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const groups: Array<[string, string, string[]]> = [
    ["Oil Mining Leases (OML)", "An OML allows a holder to produce oil and gas from an area.", names.filter((name) => /^OML/i.test(name))],
    ["Oil Prospecting Licences (OPL)", "An OPL covers exploration before a mining lease is granted.", names.filter((name) => /^OPL/i.test(name))],
    ["Other source block names", "Labels the tracker supplies without an OML or OPL prefix.", names.filter((name) => !/^O[MP]L/i.test(name))],
  ];
  const detail = (row?: FlareRow) => row ? `${formatVolume(row.mscf)} · ${formatDate(row.month, { month: "short", year: "numeric" })}` : "No monthly flare value supplied";
  return <>
    <JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${siteUrl}/oil-blocks#webpage`, url: `${siteUrl}/oil-blocks`, name: title, description, isPartOf: { "@id": `${siteUrl}/#website` } }} />
    <section className="page-hero"><div className="container"><Breadcrumbs items={[{ label: "Oil blocks", href: "/oil-blocks" }]} /><span className="eyebrow">Licence areas in the tracker data</span><h1>Oil blocks in Nigeria</h1><p>{formatNumber(names.length)} block names appear in the Nigeria Gas Flare Tracker. {formatNumber(latest.size)} have at least one monthly flare estimate; the rest are listed without one.</p></div></section>
    <SourceRail label="Gas Flare Tracker · block aggregation" observation={source.sources.flareBlock?.latestObservation} retrieved={source.retrievedAt} />
    <div className="container page-pad stack">
      <DataNote>This is the list of names in the tracker, not an official licence register. Licences are converted, split and renamed over time.</DataNote>
      {groups.filter(([, , items]) => items.length).map(([heading, body, items]) => <section className="panel" key={heading}><div className="panel-head"><div><h2>{heading}</h2><p>{body}</p></div><span className="mono">{formatNumber(items.length)} names</span></div><ul className="directory-grid">{items.map((name) => <li key={name}><Link href={`/oil-blocks/${slugify(name)}`}>{name}</Link><small>{detail(latest.get(name))}</small></li>)}</ul></section>)}
    </div>
  </>;
}
