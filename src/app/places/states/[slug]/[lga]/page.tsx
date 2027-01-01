import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { FlareTrend } from "@/components/flare-chart";
import { JsonLd } from "@/components/json-ld";
import { NigeriaMap } from "@/components/map";
import { BarList, RecordCountNote, SpillMetrics, SpillRecordList } from "@/components/spill-profile";
import { DataNote, SourceRail } from "@/components/ui";
import { getFlareRows, getLgaGroups, getMetadata, spillCoordinates } from "@/lib/data";
import { formatDate, formatNumber, formatVolume, numberOrNull, spillPath } from "@/lib/format";
import { featureContainsPoint, flareCoordinate, uniqueLatestRows } from "@/lib/geo-relations";
import { ogImagePath, pageMetadata } from "@/lib/metadata";
import { operatorPath } from "@/lib/operators";
import { parseW3cDate } from "@/lib/sitemap-date";
import { siteUrl } from "@/lib/site";
import { buildSpillProfile, leadingCause } from "@/lib/spill-profile";
import type { MapPoint } from "@/types/domain";

type Props = { params: Promise<{ slug: string; lga: string }> };

export function generateStaticParams() { return []; }

async function load({ slug, lga }: { slug: string; lga: string }) {
  const [groups, source] = await Promise.all([getLgaGroups(), getMetadata()]);
  const group = groups.get(`${slug}/${lga}`);
  if (!group || (!group.spills.length && !group.flares.length)) notFound();
  return { group, groups, source, profile: buildSpillProfile(group.spills, parseW3cDate(source.retrievedAt)) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { group, profile } = await load(await params);
  const latest = group.flares.at(-1);
  const subject = group.spills.length && group.flares.length ? "Oil Spills & Gas Flaring" : group.spills.length ? "Oil Spills" : "Gas Flaring";
  const facts = [
    group.spills.length ? `${formatNumber(profile.total)} oil spill records` : null,
    latest ? `monthly gas flare estimates through ${formatDate(latest.month, { month: "long", year: "numeric" })}` : null,
  ].filter(Boolean).join(" and ");
  return pageMetadata({
    title: `${subject} in ${group.name}, ${group.state} State`,
    description: `${facts[0].toUpperCase()}${facts.slice(1)} for ${group.name} LGA in ${group.state} State, Nigeria, with locations, companies and source evidence.`,
    path: group.path,
    image: ogImagePath("state", group.stateSlug),
    noindex: !group.indexable,
  });
}

export default async function LgaPage({ params }: Props) {
  const { group, groups, source, profile } = await load(await params);
  const latestFlare = group.flares.at(-1);
  const cause = leadingCause(profile);
  const clusters = uniqueLatestRows(await getFlareRows("cluster")).filter((row) => {
    const coordinate = flareCoordinate(row);
    return coordinate && featureContainsPoint(group.feature, coordinate);
  });
  const neighbours = [...groups.values()].filter((item) => item.stateSlug === group.stateSlug && item.slug !== group.slug && item.indexable).sort((a, b) => b.spills.length - a.spills.length || a.name.localeCompare(b.name));
  const points: MapPoint[] = group.spills.slice(0, 250).flatMap((row) => {
    const coordinates = spillCoordinates(row);
    return coordinates ? [{ id: row.id, ...coordinates, title: `Spill ${row.incidentnumber ?? row.id}`, subtitle: row.sitelocationname, kind: "spill" as const, href: spillPath(row.id) }] : [];
  });
  for (const row of clusters) points.push({ id: row.name, ...flareCoordinate(row)!, title: row.name, subtitle: `${formatVolume(row.mscf)} · ${row.month}`, kind: "flare", href: `/gas-flares/clusters/${encodeURIComponent(row.name)}` });
  const ring = group.feature.geometry.type === "Polygon" ? group.feature.geometry.coordinates[0] : group.feature.geometry.type === "MultiPolygon" ? group.feature.geometry.coordinates[0][0] : [[6.2, 5]];
  const center: [number, number] = [ring.reduce((sum, pair) => sum + pair[1], 0) / ring.length, ring.reduce((sum, pair) => sum + pair[0], 0) / ring.length];
  const place = `${group.name}, ${group.state} State`;
  return <>
    <JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${siteUrl}${group.path}#webpage`, url: `${siteUrl}${group.path}`, name: `Oil spills and gas flaring in ${place}`, isPartOf: { "@id": `${siteUrl}/#website` }, about: { "@type": "AdministrativeArea", name: `${group.name} Local Government Area`, containedInPlace: { "@type": "AdministrativeArea", name: `${group.state} State, Nigeria` } } }} />
    <section className="detail-hero"><div className="container"><Breadcrumbs items={[{ label: "Places", href: "/places" }, { label: group.state, href: `/places/states/${group.stateSlug}` }, { label: group.name, href: group.path }]} /><div className="detail-title"><div><span className="badge">Local government area</span><h1>{group.spills.length && group.flares.length ? "Oil spills and gas flaring" : group.spills.length ? "Oil spills" : "Gas flaring"} in {group.name}</h1><p>{group.name} is a local government area in <Link href={`/places/states/${group.stateSlug}`}>{group.state} State</Link>. Spill records and flare estimates come from two separate sources and are never added together.</p></div></div></div></section>
    <SourceRail label="NOSDRA spills + Gas Flare Tracker LGA aggregation" observation={profile.latest ?? latestFlare?.month} retrieved={source.retrievedAt} />
    <div className="container page-pad stack">
      {group.spills.length > 0 && <SpillMetrics profile={profile} scope={place} />}
      <section className="panel"><div className="panel-head"><h2>{group.name} at a glance</h2></div><div className="panel-body prose">
        {group.spills.length > 0 ? <p>The source names {group.name} in <strong>{formatNumber(profile.total)} oil spill records</strong>{profile.earliest ? <>, dated {formatDate(profile.earliest)} to {formatDate(profile.latest)}</> : null}.{profile.operators[0] ? <> The company named most often is {profile.operators[0].name}, in {formatNumber(profile.operators[0].count)} of them.</> : null}{cause ? <> The most frequent supplied cause is {cause.name.toLowerCase()} ({formatNumber(cause.count)} records).</> : null}</p> : <p>No oil spill record in the current snapshot names {group.name} together with {group.state} State.</p>}
        {latestFlare ? <p>The Gas Flare Tracker supplies <strong>{formatNumber(group.flares.length)} monthly estimates</strong> for this LGA. The latest is {formatVolume(latestFlare.mscf)} for {formatDate(latestFlare.month, { month: "long", year: "numeric" })}.</p> : <p>No monthly gas flare value is joined to this LGA. That is not evidence that no flaring took place.</p>}
      </div></section>
      <section className="panel"><div className="panel-head"><h2>Map of {group.name}</h2><span className="mono">Records with usable coordinates</span></div><NigeriaMap points={points} polygons={{ type: "FeatureCollection", features: [group.feature] }} height={480} center={center} zoom={10} /></section>
      {group.flares.length > 0 && <section className="panel"><div className="panel-head"><h2>Monthly gas flare estimates</h2><span className="mono">Latest 36 supplied months · MSCF</span></div><div className="panel-body"><FlareTrend data={group.flares.slice(-36).map((row) => ({ month: String(row.month).slice(2), value: numberOrNull(row.mscf)! }))} /></div></section>}
      {group.spills.length > 0 && <div className="split"><BarList compact title="Spill records by year" items={[...profile.yearly].reverse().map((item) => ({ label: item.year, count: item.count, href: `/oil-spills/archive/year/${item.year}` }))} note="Only records with a trusted incident date." /><div className="stack"><BarList title="Companies named" items={profile.operators.slice(0, 8).map((item) => ({ label: item.name, count: item.count, href: operatorPath(item.name) }))} /><BarList title="Reported causes" items={profile.causes.map((item) => ({ label: item.name, count: item.count }))} /></div></div>}
      <SpillRecordList title={`Latest oil spill records in ${group.name}`} rows={profile.recent} />
      {clusters.length > 0 && <section className="panel"><div className="panel-head"><h2>Gas flare clusters inside {group.name}</h2></div><div className="panel-body link-cloud">{clusters.map((row) => <Link href={`/gas-flares/clusters/${encodeURIComponent(row.name)}`} key={row.name}>{row.name}</Link>)}</div></section>}
      {neighbours.length > 0 && <section className="panel"><div className="panel-head"><h2>Other LGAs in {group.state} State</h2></div><div className="panel-body link-cloud">{neighbours.map((item) => <Link href={item.path} key={item.slug}>{item.name}</Link>)}</div></section>}
      <RecordCountNote />
      <DataNote><strong>How records are matched.</strong> A spill appears here only when the source names both this LGA, or a reviewed spelling of it, and {group.state} State. Records with a missing or conflicting state are left out, so the true number can be higher.{["Irepodun", "Ifelodun", "Bassa", "Nasarawa", "Obi", "Surulere"].includes(group.trackerName) ? " More than one Nigerian LGA has this name, and the flare source does not say which one it means, so its flare values are not shown." : ""} Boundaries are for orientation. See <Link href="/data-and-methods">data and methods</Link>.</DataNote>
    </div>
  </>;
}
