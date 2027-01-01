import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd } from "@/components/json-ld";
import { DataNote, SectionHeading, SourceRail } from "@/components/ui";
import { flarePeriod, getGeo, getLgaGroups, getMetadata, getSpills, latestFlareMonth } from "@/lib/data";
import { formatDate, formatNumber, formatVolume, slugify } from "@/lib/format";
import { ogImagePath, pageMetadata } from "@/lib/metadata";
import { parseW3cDate } from "@/lib/sitemap-date";
import { siteUrl } from "@/lib/site";
import { buildNationalSpillOverview } from "@/lib/spill-overview";

const title = "Oil Spills and Gas Flaring by State in Nigeria";
const description = "Open any Nigerian state or local government area to see its public oil spill records and monthly gas flare estimates, with sources and dates shown.";
export const metadata: Metadata = pageMetadata({ title, description, path: "/places", image: ogImagePath("page", "places") });

export default async function PlacesPage() {
  const [states, flares, flareMonth, metadata, spills, lgaGroups] = await Promise.all([getGeo("states"), flarePeriod("state"), latestFlareMonth("state"), getMetadata(), getSpills(), getLgaGroups()]);
  const flareByState = new Map(flares.map((row) => [row.name.toLowerCase(), row]));
  const counts = new Map(buildNationalSpillOverview(spills, parseW3cDate(metadata.retrievedAt)).states.map((item) => [item.name, item.count]));
  const names = states.features.map((feature) => String(feature.properties.admin1name ?? "")).filter(Boolean).sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || a.localeCompare(b));
  const topLgas = [...lgaGroups.values()].sort((a, b) => b.spills.length - a.spills.length).slice(0, 24);
  const month = formatDate(flareMonth, { month: "long", year: "numeric" });
  return <>
    <JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${siteUrl}/places#webpage`, url: `${siteUrl}/places`, name: title, description, isPartOf: { "@id": `${siteUrl}/#website` } }} />
    <section className="page-hero"><div className="container"><Breadcrumbs items={[{ label: "Places", href: "/places" }]} /><span className="eyebrow">State and LGA profiles</span><h1>Oil spills and gas flaring by state</h1><p>Open a Nigerian state to see its spill records and state-level flaring side by side. The two datasets and their dates stay separate.</p></div></section>
    <SourceRail label="NOSDRA + Nigeria Gas Flare Tracker" observation={metadata.sources.spillsPrimary.latestObservation} retrieved={metadata.retrievedAt} />
    <div className="container page-pad stack">
      <DataNote>States are ordered by number of spill records. That order reflects reporting, not pollution or harm. {month} is the latest month the Gas Flare Tracker has published.</DataNote>
      <div className="card-grid">{names.map((name) => {
        const flare = flareByState.get(name.toLowerCase());
        const count = counts.get(name) ?? 0;
        return <Link className="card interactive" href={`/places/states/${slugify(name)}`} key={name}><div className="card-icon"><MapPin size={20} /></div><h2>{name}</h2><p>{count ? `${formatNumber(count)} oil spill ${count === 1 ? "record" : "records"}.` : "No oil spill record names this state."} {flare ? `${formatVolume(flare.mscf)} of flaring estimated for ${month}.` : `No flaring detected by the tracker for ${month}.`}</p><div className="card-meta"><span>State profile</span><ArrowRight size={15} /></div></Link>;
      })}</div>
      <section><SectionHeading title="Local government areas with the most spill records" body="Matched only where the source names both the LGA and its state." /><div className="panel"><ul className="directory-grid">{topLgas.map((group) => <li key={group.path}><Link href={group.path}>{group.name}, {group.state}</Link><small>{formatNumber(group.spills.length)} spill records</small></li>)}</ul></div></section>
    </div>
  </>;
}
