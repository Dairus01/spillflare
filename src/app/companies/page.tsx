import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd } from "@/components/json-ld";
import { RecordCountNote } from "@/components/spill-profile";
import { SourceRail } from "@/components/ui";
import { getMetadata, getSpills } from "@/lib/data";
import { formatDate, formatNumber } from "@/lib/format";
import { ogImagePath, pageMetadata } from "@/lib/metadata";
import { operatorGroups } from "@/lib/operators";
import { parseW3cDate } from "@/lib/sitemap-date";
import { siteUrl } from "@/lib/site";
import { buildSpillProfile } from "@/lib/spill-profile";

const title = "Oil Spill Records by Company in Nigeria";
const description = "Compare Nigeria oil spill records by company: NAOC (Agip), SPDC (Shell), Mobil, Chevron, Seplat, Oando and others, using public NOSDRA records.";

export const metadata: Metadata = pageMetadata({ title, description, path: "/companies", image: ogImagePath("page", "companies") });

export default async function CompaniesPage() {
  const [spills, source] = await Promise.all([getSpills(), getMetadata()]);
  const retrievedAt = parseW3cDate(source.retrievedAt);
  const groups = [...operatorGroups(spills).values()];
  const profiles = groups.filter((group) => group.indexable).map((group) => ({ group, profile: buildSpillProfile(group.rows, retrievedAt) }));
  const others = groups.filter((group) => !group.indexable);
  return <>
    <JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${siteUrl}/companies#webpage`, url: `${siteUrl}/companies`, name: title, description, isPartOf: { "@id": `${siteUrl}/#website` }, mainEntity: { "@type": "ItemList", numberOfItems: profiles.length, itemListElement: profiles.map(({ group }, index) => ({ "@type": "ListItem", position: index + 1, name: `${group.name} oil spill records`, url: `${siteUrl}/companies/${group.slug}` })) } }} />
    <section className="page-hero"><div className="container"><Breadcrumbs items={[{ label: "Oil spills", href: "/oil-spills" }, { label: "Companies", href: "/companies" }]} /><span className="eyebrow">NOSDRA company field</span><h1>Oil spill records by company in Nigeria</h1><p>Every company or operator named in Nigeria&apos;s public oil spill records, with the number of records, the years covered and the latest incident. Names are kept as the source supplies them, so an acquired business and its new owner stay separate.</p></div></section>
    <SourceRail label="NOSDRA Oil Spill Monitor" observation={source.sources.spillsPrimary.latestObservation} retrieved={source.retrievedAt} />
    <div className="container page-pad stack">
      <RecordCountNote />
      <div className="table-wrap"><table className="analytics-table"><caption className="sr-only">Companies named in Nigeria oil spill records</caption><thead><tr><th>Company</th><th className="numeric">Records</th><th>Years covered</th><th>Latest incident</th><th>State named most often</th></tr></thead><tbody>{profiles.map(({ group, profile }) => <tr key={group.slug}><td><Link className="text-link" href={`/companies/${group.slug}`}>{group.name}</Link>{group.identity?.fullName && <small>{group.identity.fullName}</small>}</td><td className="numeric">{formatNumber(profile.total)}</td><td>{profile.yearly.length ? `${profile.yearly[0].year}–${profile.yearly.at(-1)!.year}` : "Not supplied"}</td><td>{formatDate(profile.latest)}</td><td>{profile.states[0]?.name ?? "Not supplied"}</td></tr>)}</tbody></table></div>
      {others.length > 0 && <section className="panel"><div className="panel-head"><h2>Names with fewer than 10 records</h2></div><div className="panel-body link-cloud">{others.map((group) => <Link href={`/companies/${group.slug}`} key={group.slug}>{group.name} ({group.rows.length})</Link>)}</div></section>}
      <p>Looking for gas flaring instead? See <Link className="text-link" href="/gas-flares/companies">historical gas flaring by company</Link>, which ends in October 2020.</p>
    </div>
  </>;
}
