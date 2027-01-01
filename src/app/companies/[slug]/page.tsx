import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd } from "@/components/json-ld";
import { NigeriaMap } from "@/components/map";
import { BarList, RecordCountNote, SpillMetrics, SpillRecordList } from "@/components/spill-profile";
import { SourceRail } from "@/components/ui";
import { getMetadata, getSpills, spillCoordinates } from "@/lib/data";
import { formatDate, formatNumber, slugify, spillPath } from "@/lib/format";
import { ogImagePath, pageMetadata } from "@/lib/metadata";
import { operatorGroups } from "@/lib/operators";
import { parseW3cDate } from "@/lib/sitemap-date";
import { siteUrl } from "@/lib/site";
import { buildSpillProfile, leadingCause } from "@/lib/spill-profile";

type Props = { params: Promise<{ slug: string }> };

// Rendered on first visit, then cached until the data refresh clears it.
export function generateStaticParams() { return []; }

async function load(slug: string) {
  const [spills, source] = await Promise.all([getSpills(), getMetadata()]);
  const groups = operatorGroups(spills);
  const group = groups.get(slug);
  if (!group) {
    const canonical = slugify(decodeURIComponent(slug));
    if (canonical !== slug && groups.has(canonical)) permanentRedirect(`/companies/${canonical}`);
    notFound();
  }
  return { group, groups, source, profile: buildSpillProfile(group.rows, parseW3cDate(source.retrievedAt)) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { group, profile } = await load((await params).slug);
  const span = profile.yearly.length ? ` from ${profile.yearly[0].year} to ${profile.yearly.at(-1)!.year}` : "";
  return pageMetadata({
    title: `${group.name} Oil Spills in Nigeria: ${formatNumber(profile.total)} Records`,
    description: `${formatNumber(profile.total)} public NOSDRA oil spill records name ${group.identity?.fullName ?? group.name}${span}. See locations, reported causes, yearly counts and source evidence.`,
    path: `/companies/${group.slug}`,
    image: ogImagePath("company", group.slug),
    noindex: !group.indexable,
  });
}

export default async function CompanyProfilePage({ params }: Props) {
  const { group, groups, source, profile } = await load((await params).slug);
  const path = `/companies/${group.slug}`;
  const cause = leadingCause(profile);
  const identity = group.identity;
  const related = (identity?.related ?? []).flatMap((slug) => groups.get(slug) ?? []);
  const points = group.rows.length ? [...group.rows].sort((a, b) => String(b.incidentdate ?? "").localeCompare(String(a.incidentdate ?? ""))).slice(0, 250).flatMap((row) => {
    const coordinates = spillCoordinates(row);
    return coordinates ? [{ id: row.id, ...coordinates, title: `Spill ${row.incidentnumber ?? row.id}`, subtitle: row.sitelocationname, kind: "spill" as const, href: spillPath(row.id) }] : [];
  }) : [];
  return <>
    <JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${siteUrl}${path}#webpage`, url: `${siteUrl}${path}`, name: `${group.name} oil spill records in Nigeria`, isPartOf: { "@id": `${siteUrl}/#website` }, about: { "@type": "Organization", name: identity?.fullName ?? group.name }, temporalCoverage: profile.yearly.length ? `${profile.yearly[0].year}/${profile.yearly.at(-1)!.year}` : undefined, mainEntity: { "@type": "ItemList", itemListElement: profile.recent.map((row, index) => ({ "@type": "ListItem", position: index + 1, url: `${siteUrl}${spillPath(row.id)}` })) } }} />
    <section className="detail-hero"><div className="container"><Breadcrumbs items={[{ label: "Companies", href: "/companies" }, { label: group.name, href: path }]} /><div className="detail-title"><div><span className="badge">Company records</span><h1>{group.name} oil spill records in Nigeria</h1><p>{formatNumber(profile.total)} public NOSDRA records name {identity?.fullName ?? group.name} in the company field.</p></div></div></div></section>
    <SourceRail label="NOSDRA Oil Spill Monitor · company field" observation={profile.latest} retrieved={source.retrievedAt} />
    <div className="container page-pad stack">
      <SpillMetrics profile={profile} scope={group.name} />
      <section className="panel"><div className="panel-head"><h2>What the records show</h2></div><div className="panel-body prose">
        <p>{group.name} appears in <strong>{formatNumber(profile.total)} oil spill records</strong>{profile.earliest ? <>, with incident dates from {formatDate(profile.earliest)} to {formatDate(profile.latest)}</> : null}.{profile.states[0] ? <> The state named most often is <Link href={`/places/states/${slugify(profile.states[0].name)}`}>{profile.states[0].name}</Link>, in {formatNumber(profile.states[0].count)} records.</> : null}{cause ? <> Among records that give a cause, the most frequent classification is {cause.name.toLowerCase()} ({formatNumber(cause.count)} of {formatNumber(profile.withCause)}).</> : null}{profile.markedInvalid ? <> The source marks {formatNumber(profile.markedInvalid)} of these records as invalid.</> : null}</p>
        {identity?.history && <p><strong>Company history:</strong> {identity.history}{identity.source && <> Source: <a href={identity.source.url} target="_blank" rel="noreferrer">{identity.source.title}</a>.</>}</p>}
        {related.length > 0 && <p>Related labels, counted separately: {related.map((item, index) => <span key={item.slug}>{index ? ", " : ""}<Link href={`/companies/${item.slug}`}>{item.name} ({formatNumber(item.rows.length)})</Link></span>)}.</p>}
        {group.labels.length > 1 && <p>Spellings in the source grouped here: {group.labels.join(", ")}.</p>}
      </div></section>
      <RecordCountNote />
      <div className="split"><BarList compact title="Records by year" items={[...profile.yearly].reverse().map((item) => ({ label: item.year, count: item.count, href: `/oil-spills/archive/year/${item.year}` }))} note="Only records with a trusted incident date. The newest year can still grow." /><div className="stack"><BarList title="Records by state" items={profile.states.slice(0, 10).map((item) => ({ label: item.name, count: item.count, href: `/places/states/${slugify(item.name)}` }))} /><BarList title="Reported causes" items={profile.causes.map((item) => ({ label: item.name, count: item.count }))} note="Causes are classifications supplied by the source, not independent findings." /></div></div>
      {points.length > 0 && <section className="panel"><div className="panel-head"><h2>Mapped {group.name} records</h2><span className="mono">Up to 250 latest records with coordinates</span></div><NigeriaMap points={points} height={480} center={[points[0].lat, points[0].lng]} zoom={8} /></section>}
      <SpillRecordList title={`Latest oil spills naming ${group.name}`} rows={profile.recent} />
      <div className="button-row"><Link className="button" href={`/oil-spills?year=&company=${encodeURIComponent(group.labels[0])}`} rel="nofollow">Search all {group.name} records</Link><Link className="button ghost" href="/companies">All companies</Link></div>
    </div>
  </>;
}
