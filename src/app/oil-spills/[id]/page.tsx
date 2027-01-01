import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileImage, FileText, MapPin } from "lucide-react";
import { notFound, permanentRedirect } from "next/navigation";
import { NigeriaMap } from "@/components/map";
import { DataNote, SourceRail } from "@/components/ui";
import {
  findSpill,
  getFlareRows,
  getLgaGroups,
  getMetadata,
  getSpills,
  parseAttachments,
  spillCoordinates,
} from "@/lib/data";
import { codedLabel, formatDate, formatNumber, numberOrNull, slugify, spillPath, stateCodes } from "@/lib/format";
import type { MapPoint } from "@/types/domain";
import { isIndexableSpill, spillSeoDescription, spillSeoTitle, uniqueSpillTitle } from "@/lib/seo";
import { ogImagePath, pageMetadata } from "@/lib/metadata";
import { operatorPath } from "@/lib/operators";
import { parseW3cDate, trustedIncidentYear } from "@/lib/sitemap-date";
import { causeCategoryLabels, classifyCause } from "@/lib/spill-causes";
import { spillStateNames } from "@/lib/spill-state";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd } from "@/components/json-ld";
import { siteUrl } from "@/lib/site";
import { spillMentionsBlock } from "@/lib/geo-relations";
import { concessionIdentityNames } from "@/data/concession-lineage";

/** One address per record: an incident number redirects to the page for its record ID. */
async function requireSpill(id: string) {
  const row = await findSpill(id);
  if (!row) notFound();
  if (row.id !== id) permanentRedirect(spillPath(row.id));
  return row;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const row = await requireSpill(id);
  const state = spillStateNames(row)[0];
  return pageMetadata({
    title: uniqueSpillTitle(row, await getSpills()),
    description: spillSeoDescription(row),
    path: spillPath(row.id),
    type: "article",
    noindex: !isIndexableSpill(row),
    image: state ? ogImagePath("state", slugify(state)) : ogImagePath("page", "oil-spills"),
  });
}
export default async function SpillDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [row, metadata, allSpills, blockRows, lgaGroups] = await Promise.all([requireSpill(id), getMetadata(), getSpills(), getFlareRows("block"), getLgaGroups()]);
  const stateName = spillStateNames(row)[0] ?? null;
  const year = trustedIncidentYear(row, parseW3cDate(metadata.retrievedAt));
  const lgaGroup = [...lgaGroups.values()].find((group) => group.spills.includes(row)) ?? null;
  const companyPath = operatorPath(row.company);
  const cause = classifyCause(row.cause);
  const quantity = numberOrNull(row.estimatedquantity);
  const coordinates = spillCoordinates(row);
  const attachments = parseAttachments(row);
  const point: MapPoint[] = coordinates
    ? [
        {
          id: row.id,
          ...coordinates,
          title: `Incident ${row.incidentnumber ?? row.id}`,
          subtitle: row.sitelocationname,
          kind: "spill",
        },
      ]
    : [];
  const relatedSpills = (lgaGroup && lgaGroup.spills.length > 1 ? lgaGroup.spills : allSpills)
    .filter((candidate) =>
      candidate.id !== row.id &&
      (lgaGroup !== null || (row.statesaffected && candidate.statesaffected === row.statesaffected) ||
        (row.company && candidate.company === row.company)),
    )
    .sort((a, b) => String(b.incidentdate ?? "").localeCompare(String(a.incidentdate ?? "")))
    .slice(0, 5);
  const relatedBlocks = [...new Set(blockRows.map((block) => block.name))]
    .filter((blockName) =>
      concessionIdentityNames(blockName).some((identity) =>
        spillMentionsBlock(row, identity),
      ),
    );
  const recordPath = spillPath(row.id);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${siteUrl}${recordPath}#webpage`,
        url: `${siteUrl}${recordPath}`,
        name: spillSeoTitle(row),
        description: spillSeoDescription(row),
        isPartOf: { "@id": `${siteUrl}/#website` },
        temporalCoverage: year ? row.incidentdate : undefined,
        about: row.company ? { "@type": "Organization", name: row.company } : undefined,
        spatialCoverage: stateName || coordinates ? { "@type": "Place", name: [row.sitelocationname, row.lga, stateName ? `${stateName} State` : null, "Nigeria"].filter(Boolean).join(", "), geo: coordinates ? { "@type": "GeoCoordinates", latitude: coordinates.lat, longitude: coordinates.lng } : undefined } : undefined,
      },
    ],
  };
  return (
    <>
      <JsonLd data={structuredData} />
      <section className="detail-hero">
        <div className="container">
          <Breadcrumbs items={[{ label: "Oil spills", href: "/oil-spills" }, ...(stateName ? [{ label: stateName, href: `/places/states/${slugify(stateName)}` }] : []), ...(lgaGroup ? [{ label: lgaGroup.name, href: lgaGroup.path }] : []), { label: `Incident ${row.incidentnumber ?? row.id}`, href: recordPath }]} />
          <div className="detail-title">
            <div>
              <span className="badge">{row.status ?? "Recorded"}</span>
              <h1>Oil Spill at {row.sitelocationname ?? row.lga ?? stateName ?? "Location Not Supplied"}</h1>
              <p>Incident {row.incidentnumber ?? row.id}{row.company ? ` · ${row.company}` : ""}{row.incidentdate ? ` · ${formatDate(row.incidentdate)}` : ""}</p>
            </div>
            <Link className="button secondary" href="/oil-spills">
              <ArrowLeft size={16} />
              Back to explorer
            </Link>
          </div>
        </div>
      </section>
      <SourceRail
        label="NOSDRA Oil Spill Monitor · source record"
        observation={row.incidentdate}
        retrieved={metadata.retrievedAt}
      />
      <div className="container page-pad">
        <div className="metric-grid" style={{ marginBottom: 22 }}>
          <div className="metric">
            <span>Incident date</span>
            <strong>
              {formatDate(row.incidentdate, {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </strong>
            <small>Source field: incidentdate</small>
          </div>
          <div className="metric">
            <span>Estimated quantity</span>
            <strong>
              {row.estimatedquantity
                ? `${formatNumber(row.estimatedquantity, 2)} bbl`
                : "Not supplied"}
            </strong>
            <small>An estimate where the source supplies one</small>
          </div>
          <div className="metric">
            <span>Quantity recovered</span>
            <strong>
              {row.quantityrecovered
                ? `${formatNumber(row.quantityrecovered, 2)} bbl`
                : "Not supplied"}
            </strong>
            <small>Not assumed to be zero</small>
          </div>
          <div className="metric">
            <span>Evidence</span>
            <strong>{formatNumber(attachments.length)}</strong>
            <small>Source attachment links</small>
          </div>
        </div>
        <section className="panel" style={{ marginBottom: 22 }}>
          <div className="panel-head"><h2>Record summary</h2></div>
          <div className="panel-body prose">
            <p>The NOSDRA Oil Spill Monitor lists an oil spill{row.sitelocationname ? <> at <strong>{row.sitelocationname}</strong></> : null}{lgaGroup ? <> in <Link href={lgaGroup.path}>{lgaGroup.name}</Link></> : row.lga ? <> in {row.lga}</> : null}{stateName ? <>, <Link href={`/places/states/${slugify(stateName)}`}>{stateName} State</Link></> : null}{row.incidentdate ? <>, with an incident date of {formatDate(row.incidentdate, { day: "numeric", month: "long", year: "numeric" })}</> : null}. {row.company ? <>The company field names {companyPath ? <Link href={companyPath}>{row.company}</Link> : row.company}. </> : null}{cause.category === "missing" ? "No cause is supplied. " : <>The supplied cause is {causeCategoryLabels[cause.category].toLowerCase()}. </>}{quantity === null ? "No estimated quantity is supplied, which does not mean zero." : <>The estimated quantity is {formatNumber(quantity, 2)} barrels.</>}</p>
            {row.status?.trim().toLowerCase() === "invalid" && <p><strong>The source marks this record as invalid.</strong> It stays visible for completeness.</p>}
          </div>
        </section>
        <div className="detail-layout">
          <div>
            <div className="panel">
              <div className="panel-head">
                <h2>Incident location</h2>
                {coordinates && (
                  <span className="mono">
                    <MapPin size={13} /> {coordinates.lat.toFixed(5)},{" "}
                    {coordinates.lng.toFixed(5)}
                  </span>
                )}
              </div>
              {coordinates ? (
                <NigeriaMap
                  points={point}
                  height={420}
                  center={[coordinates.lat, coordinates.lng]}
                  zoom={12}
                />
              ) : (
                <DataNote>
                  The source does not supply usable coordinates for this
                  incident. The textual location remains available below.
                </DataNote>
              )}
            </div>
            <div className="panel" style={{ marginTop: 22 }}>
              <div className="panel-head">
                <h2>Source fields in plain language</h2>
              </div>
              <div className="facts">
                <Fact label="Company" value={row.company} />
                <Fact label="Reported" value={formatDate(row.reportdate)} />
                <Fact
                  label="State"
                  value={
                    stateCodes[row.statesaffected ?? ""] ?? row.statesaffected
                  }
                />
                <Fact label="LGA" value={row.lga} />
                <Fact
                  label="Contaminant"
                  value={codedLabel("contaminant", row.contaminant)}
                />
                <Fact label="Cause" value={codedLabel("cause", row.cause)} />
                <Fact
                  label="Facility"
                  value={codedLabel("typeoffacility", row.typeoffacility)}
                />
                <Fact
                  label="Habitat"
                  value={codedLabel("spillareahabitat", row.spillareahabitat)}
                />
                <Fact
                  label="Estimated spill area"
                  value={row.estimatedspillarea}
                />
                <Fact label="JIV date" value={formatDate(row.jivdate)} />
              </div>
            </div>
            {row.descriptionofimpact && (
              <div className="panel" style={{ marginTop: 22 }}>
                <div className="panel-head">
                  <h2>Impact description supplied by source</h2>
                </div>
                <div className="panel-body">
                  <p>{row.descriptionofimpact}</p>
                </div>
              </div>
            )}
          </div>
          <aside>
            <div className="panel">
              <div className="panel-head">
                <h3>Record timeline</h3>
              </div>
              <div className="panel-body timeline">
                <Timeline title="Incident recorded" date={row.incidentdate} />
                <Timeline title="Report date" date={row.reportdate} />
                <Timeline
                  title="Joint Investigation Visit"
                  date={row.jivdate}
                />
                <Timeline title="Spill stop date" date={row.spillstopdate} />
              </div>
            </div>
            <div className="panel" style={{ marginTop: 22 }}>
              <div className="panel-head">
                <h3>Evidence & documents</h3>
              </div>
              <div className="panel-body">
                <p style={{ color: "var(--slate)", fontSize: 12 }}>
                  Attachments are linked from the source record. Open them on
                  the official monitor.
                </p>
                {attachments.slice(0, 5).map((item, index) => (
                  <a
                    className="record-row"
                    style={{
                      gridTemplateColumns: "32px 1fr",
                      padding: "12px 0",
                    }}
                    key={`${item.url}-${index}`}
                    href={`https://oilspillmonitor.ng/${item.url.replace(/^\//, "")}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {item.url.toLowerCase().endsWith(".pdf") ? (
                      <FileText size={19} />
                    ) : (
                      <FileImage size={19} />
                    )}
                    <div>
                      <strong>
                        {item.caption || `Attachment ${index + 1}`}
                      </strong>
                      <p>Open official source file</p>
                    </div>
                  </a>
                ))}
                {attachments.length > 0 && (
                  <Link
                    className="button ghost"
                    style={{ width: "100%", marginTop: 12 }}
                    href={`${spillPath(row.id)}/evidence`}
                  >
                    View all evidence
                  </Link>
                )}
              </div>
            </div>
            <DataNote>
              <strong>Source language retained.</strong> A confirmed record
              means confirmed in the source dataset; it is not an independent
              legal finding by this website.
            </DataNote>
            <div className="panel" style={{ marginTop: 22 }}>
              <div className="panel-head"><h3>Explore related records</h3></div>
              <div className="panel-body">
                <p style={{ color: "var(--slate)", fontSize: 12 }}>Continue through records connected by place or company. Similar records do not necessarily describe the same event.</p>
                <div className="button-row">
                  {stateName && <Link className="button ghost" href={`/places/states/${slugify(stateName)}`}>All {stateName} records</Link>}
                  {lgaGroup && <Link className="button ghost" href={lgaGroup.path}>{lgaGroup.name} records</Link>}
                  {companyPath && <Link className="button ghost" href={companyPath}>{row.company} records</Link>}
                  {year && <Link className="button ghost" href={`/oil-spills/archive/year/${year}`}>{year} oil spills</Link>}
                  {relatedBlocks.map((blockName) => <Link className="button ghost" href={`/oil-blocks/${slugify(blockName)}`} key={blockName}>{blockName} profile</Link>)}
                </div>
                {relatedSpills.length > 0 && <div className="record-list" style={{ marginTop: 12 }}>{relatedSpills.map((related) => <Link className="record-row" key={related.id} href={spillPath(related.id)}><time>{formatDate(related.incidentdate, { year: "numeric", month: "short" })}</time><div><strong>{related.incidentnumber ?? related.id}</strong><p>{related.sitelocationname ?? related.lga ?? "Location not supplied"}</p></div></Link>)}</div>}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
function Fact({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="fact">
      <span>{label}</span>
      <strong>{value || "Not supplied"}</strong>
    </div>
  );
}
function Timeline({ title, date }: { title: string; date?: string | null }) {
  return (
    <div className="timeline-item">
      <h4>{title}</h4>
      <p>{formatDate(date)}</p>
    </div>
  );
}
