import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { getMetadata, getSpills } from "@/lib/data";
import {
  archiveGroups,
  archivePageCount,
  archivePageSize,
  archiveYearPath,
  undatedArchiveKey,
} from "@/lib/crawl-archive";
import { formatDate, formatNumber, slugify, spillPath } from "@/lib/format";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { DataNote } from "@/components/ui";
import { JsonLd } from "@/components/json-ld";
import { BarList, RecordCountNote, SpillMetrics } from "@/components/spill-profile";
import { ogImagePath, pageMetadata } from "@/lib/metadata";
import { operatorPath } from "@/lib/operators";
import { yearAwaitingRecords } from "@/lib/current-year";
import { siteUrl } from "@/lib/site";
import { buildSpillProfile, leadingCause } from "@/lib/spill-profile";
import { parseW3cDate } from "@/lib/sitemap-date";

type ArchiveSelection = { year?: string; page: number };

function parseSegments(segments: string[] | undefined): ArchiveSelection | null {
  if (!segments?.length) return { page: 1 };
  if (segments.length === 2 && segments[0] === "year") {
    return { year: segments[1], page: 1 };
  }
  if (
    segments.length === 4 &&
    segments[0] === "year" &&
    segments[2] === "page" &&
    /^\d+$/.test(segments[3])
  ) {
    return { year: segments[1], page: Number(segments[3]) };
  }
  return null;
}

export function generateStaticParams() { return []; }

export async function generateMetadata({
  params,
}: {
  params: Promise<{ segments?: string[] }>;
}): Promise<Metadata> {
  const selection = parseSegments((await params).segments);
  if (!selection) notFound();
  if (!selection.year) return pageMetadata({ title: "Nigeria Oil Spill Archive by Year", description: "Browse every public NOSDRA oil spill record for Nigeria by incident year, with totals and links to each source record.", path: "/oil-spills/archive", image: ogImagePath("page", "archive") });
  const [spills, metadata] = await Promise.all([getSpills(), getMetadata()]);
  const groups = archiveGroups(spills, parseW3cDate(metadata.retrievedAt));
  if (selection.page === 1 && selection.year === yearAwaitingRecords(groups.map(([year]) => year), metadata.retrievedAt)) {
    // Kept out of search results until the source supplies a record.
    return pageMetadata({ title: `Oil Spills in Nigeria in ${selection.year}`, description: `The public NOSDRA source has not supplied an oil spill record dated ${selection.year} yet. This page fills in when it does.`, path: archiveYearPath(selection.year), image: ogImagePath("page", "archive"), noindex: true });
  }
  const rows = groups.find(([year]) => year === selection.year)?.[1];
  if (!rows || selection.page < 1 || selection.page > archivePageCount(rows)) notFound();
  const undated = selection.year === undatedArchiveKey;
  const suffix = selection.page > 1 ? `, page ${selection.page}` : "";
  return pageMetadata({
    title: undated ? `Nigeria Oil Spill Records Without a Reliable Year${suffix}` : `Oil Spills in Nigeria in ${selection.year}: ${formatNumber(rows.length)} Records${suffix}`,
    description: undated
      ? `Browse ${formatNumber(rows.length)} public oil spill records whose incident date is missing or cannot be trusted${suffix}.`
      : `See ${formatNumber(rows.length)} public NOSDRA oil spill records dated ${selection.year} in Nigeria by month, state, company and reported cause${suffix}.`,
    path: archiveYearPath(selection.year, selection.page),
    image: undated ? ogImagePath("page", "archive") : ogImagePath("year", selection.year),
  });
}

export default async function OilSpillArchivePage({
  params,
}: {
  params: Promise<{ segments?: string[] }>;
}) {
  const selection = parseSegments((await params).segments);
  if (!selection) notFound();
  const [spills, metadata] = await Promise.all([getSpills(), getMetadata()]);
  const groups = archiveGroups(spills, parseW3cDate(metadata.retrievedAt));

  const newYear = yearAwaitingRecords(groups.map(([year]) => year), metadata.retrievedAt);

  if (!selection.year) {
    return <>
      <section className="page-hero"><div className="container"><span className="eyebrow">NOSDRA oil spill records</span><h1>Nigeria oil spill record archive</h1><p>Browse indexable source records by trustworthy incident year. Records without a trustworthy year remain available in a separate archive group.</p></div></section>
      <div className="container page-pad"><Breadcrumbs items={[{ label: "Oil spills", href: "/oil-spills" }, { label: "Archive", href: "/oil-spills/archive" }]} /><div className="card-grid">{newYear && <Link className="card interactive" href={archiveYearPath(newYear)}><h2>Oil spills in {newYear}</h2><p>No records supplied yet</p><div className="card-meta"><span>Waiting for the source</span><ArrowRight size={16} /></div></Link>}{groups.map(([year, rows]) => <Link className="card interactive" href={archiveYearPath(year)} key={year}><h2>{year === undatedArchiveKey ? "Year not reliably supplied" : `Oil spills in ${year}`}</h2><p>{formatNumber(rows.length)} indexable incident records</p><div className="card-meta"><span>{archivePageCount(rows)} archive {archivePageCount(rows) === 1 ? "page" : "pages"}</span><ArrowRight size={16} /></div></Link>)}</div></div>
    </>;
  }

  if (newYear && selection.year === newYear && selection.page === 1) {
    const previous = groups.find(([year]) => year !== undatedArchiveKey);
    return <>
      <section className="page-hero"><div className="container"><Breadcrumbs items={[{ label: "Oil spills", href: "/oil-spills" }, { label: "Archive", href: "/oil-spills/archive" }, { label: newYear, href: archiveYearPath(newYear) }]} /><span className="eyebrow">Nigeria oil spill archive</span><h1>Oil spills in Nigeria in {newYear}</h1><p>The public source has not supplied a record dated {newYear} yet. Records appear here automatically when it does.</p></div></section>
      <div className="container page-pad stack"><DataNote><strong>No record yet does not mean no spills.</strong> Incidents can take days or weeks to reach the source. SpillFlare last checked on {formatDate(metadata.retrievedAt.slice(0, 10))}.</DataNote>{previous && <div className="button-row"><Link className="button" href={archiveYearPath(previous[0])}>See {formatNumber(previous[1].length)} records from {previous[0]}</Link><Link className="button ghost" href="/oil-spills/archive">All years</Link></div>}</div>
    </>;
  }

  const rows = groups.find(([year]) => year === selection.year)?.[1];
  if (!rows) notFound();
  const totalPages = archivePageCount(rows);
  if (selection.page < 1 || selection.page > totalPages) notFound();
  const pageRows = rows.slice((selection.page - 1) * archivePageSize, selection.page * archivePageSize);
  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1);
  const undated = selection.year === undatedArchiveKey;
  const label = undated ? "Year not reliably supplied" : selection.year;
  const profile = buildSpillProfile(rows, parseW3cDate(metadata.retrievedAt));
  const cause = leadingCause(profile);
  const datedYears = groups.map(([year]) => year).filter((year) => year !== undatedArchiveKey);
  const position = datedYears.indexOf(selection.year);
  const newer = position > 0 ? datedYears[position - 1] : null;
  const older = position >= 0 ? datedYears[position + 1] ?? null : null;
  const partial = selection.year === metadata.retrievedAt.slice(0, 4);
  const showSummary = selection.page === 1 && !undated;
  const currentPath = archiveYearPath(selection.year, selection.page);

  return <>
    <section className="page-hero"><div className="container"><span className="eyebrow">Nigeria oil spill archive</span><h1>{undated ? "Oil spill records without a reliable year" : `Oil spills in Nigeria in ${label}`}</h1><p>{undated ? `${formatNumber(rows.length)} source records have an incident date that is missing or cannot be trusted.` : `${formatNumber(rows.length)} public NOSDRA records have a trusted incident date in ${label}${partial ? " so far. The year is not complete" : ""}.`}</p></div></section>
    <div className="container page-pad"><JsonLd data={{ "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${siteUrl}${currentPath}#webpage`, url: `${siteUrl}${currentPath}`, name: undated ? "Oil spill records without a reliable year" : `Oil spills in Nigeria in ${label}`, temporalCoverage: undated ? undefined : label, isPartOf: { "@id": `${siteUrl}/#website` }, about: { "@id": `${siteUrl}/oil-spills#dataset` } }} /><Breadcrumbs items={[{ label: "Oil spills", href: "/oil-spills" }, { label: "Archive", href: "/oil-spills/archive" }, { label, href: archiveYearPath(selection.year) }, ...(selection.page > 1 ? [{ label: `Page ${selection.page}`, href: currentPath }] : [])]} />
      {showSummary && <div className="stack" style={{ marginBottom: 22 }}>
        <SpillMetrics profile={profile} scope={`${label} oil spill records`} />
        <section className="panel"><div className="panel-head"><h2>{label} in summary</h2></div><div className="panel-body prose"><p>The snapshot holds <strong>{formatNumber(profile.total)} oil spill records dated {label}</strong>.{profile.states[0] ? <> {profile.states[0].name} is the state named most often, in {formatNumber(profile.states[0].count)} records.</> : null}{profile.operators[0] ? <> {profile.operators[0].name} is the company named most often, in {formatNumber(profile.operators[0].count)}.</> : null}{cause ? <> The most frequent supplied cause is {cause.name.toLowerCase()}, in {formatNumber(cause.count)} of the {formatNumber(profile.withCause)} records that give one.</> : null}{profile.markedInvalid ? <> The source marks {formatNumber(profile.markedInvalid)} of the records as invalid.</> : null}</p><p>{older ? <>Compare with <Link href={archiveYearPath(older)}>oil spills in {older}</Link>{newer ? " or " : "."}</> : null}{newer ? <>{older ? "" : "Compare with "}<Link href={archiveYearPath(newer)}>oil spills in {newer}</Link>.</> : null} Yearly totals change when the source is revised.</p></div></section>
        <div className="split"><BarList compact title={`Records by month, ${label}`} items={profile.monthly.map((item) => ({ label: item.name, count: item.count }))} /><BarList title="Reported causes" items={profile.causes.map((item) => ({ label: item.name, count: item.count }))} note="Causes are classifications supplied by the source, not independent findings." /></div>
        <div className="split"><BarList title="Records by state" items={profile.states.slice(0, 10).map((item) => ({ label: item.name, count: item.count, href: `/places/states/${slugify(item.name)}` }))} /><BarList title="Companies named" items={profile.operators.slice(0, 10).map((item) => ({ label: item.name, count: item.count, href: operatorPath(item.name) }))} /></div>
        <RecordCountNote />
      </div>}
      <section className="panel"><div className="panel-head"><h2>{undated ? "Incident records" : `All ${label} incident records`}</h2><span className="mono">Page {selection.page} of {totalPages}</span></div><div className="record-list">{pageRows.map((row) => <Link className="record-row" href={spillPath(row.id)} key={row.id}><time>{formatDate(row.incidentdate)}</time><div><strong>{row.incidentnumber ?? row.id} · {row.company ?? "Company not supplied"}</strong><p>{row.sitelocationname ?? "Location not supplied"}</p></div><span className="status">Record</span></Link>)}</div><nav className="state-pagination" aria-label={`${label} archive pages`}><div>{selection.page > 1 ? <Link className="button ghost" rel="prev" href={archiveYearPath(selection.year, selection.page - 1)}><ArrowLeft size={15} />Previous</Link> : <span className="button ghost disabled"><ArrowLeft size={15} />Previous</span>}{selection.page < totalPages ? <Link className="button ghost" rel="next" href={archiveYearPath(selection.year, selection.page + 1)}>Next<ArrowRight size={15} /></Link> : <span className="button ghost disabled">Next<ArrowRight size={15} /></span>}</div></nav></section><nav className="pagination-pages" aria-label="Archive page numbers">{pageNumbers.map((page) => page === selection.page ? <span aria-current="page" key={page}>{page}</span> : <Link href={archiveYearPath(selection.year!, page)} key={page}>{page}</Link>)}</nav></div>
  </>;
}
