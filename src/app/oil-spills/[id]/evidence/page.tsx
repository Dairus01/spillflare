import type { Metadata } from "next";
import Image from "next/image";
import { ExternalLink, FileText } from "lucide-react";
import { notFound, permanentRedirect } from "next/navigation";
import { DataNote } from "@/components/ui";
import { findSpill, getSpills, parseAttachments } from "@/lib/data";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ogImagePath, pageMetadata } from "@/lib/metadata";
import { formatDate, spillPath } from "@/lib/format";
import { uniqueSpillTitle, spillStateName } from "@/lib/seo";

async function requireSpill(id: string) {
  const row = await findSpill(id);
  if (!row) notFound();
  if (row.id !== id) permanentRedirect(`${spillPath(row.id)}/evidence`);
  return row;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const row = await requireSpill(id);
  const attachments = parseAttachments(row);
  const place = [row.sitelocationname, row.lga, spillStateName(row)].filter(Boolean).join(", ") || "an unspecified location";
  return pageMetadata({
    title: `Evidence for ${uniqueSpillTitle(row, await getSpills())}`,
    description: `${attachments.length} source ${attachments.length === 1 ? "file" : "files"} for the oil spill at ${place}${row.incidentdate ? `, ${formatDate(row.incidentdate)}` : ""}: photographs and Joint Investigation Visit documents listed by NOSDRA. Incident ${row.incidentnumber ?? row.id}.`,
    path: `${spillPath(row.id)}/evidence`,
    noindex: !attachments.length,
    image: ogImagePath("page", "oil-spills"),
  });
}
export default async function EvidencePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const row = await requireSpill(id);
  const attachments = parseAttachments(row);
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <Breadcrumbs items={[{ label: "Oil spills", href: "/oil-spills" }, { label: `Incident ${row.incidentnumber ?? row.id}`, href: spillPath(row.id) }, { label: "Evidence", href: `${spillPath(row.id)}/evidence` }]} />
          <span className="eyebrow">Source attachments</span>
          <h1>Evidence for the oil spill at {row.sitelocationname ?? row.lga ?? "an unspecified location"}</h1>
          <p>
            Files listed in the NOSDRA source record for{" "}
            {row.sitelocationname ?? "this incident"}.
          </p>
        </div>
      </section>
      <div className="container page-pad">
        <DataNote>
          These files are hosted by the source website. Captions are reproduced
          as supplied, and attachment availability can change independently of
          this product.
        </DataNote>
        <div className="card-grid" style={{ marginTop: 22 }}>
          {attachments.map((item, index) => {
            const href = `https://oilspillmonitor.ng/${item.url.replace(/^\//, "")}`;
            const image = /\.(jpg|jpeg|png)$/i.test(item.url);
            return (
              <a
                className="card interactive"
                key={`${item.url}-${index}`}
                href={href}
                target="_blank"
                rel="noreferrer"
              >
                {image ? (
                  <Image
                    src={href}
                    alt={`${item.caption || `Photograph ${index + 1}`}: oil spill at ${row.sitelocationname ?? "an unspecified location"}`}
                    width={640}
                    height={430}
                    unoptimized
                    style={{
                      width: "100%",
                      height: 210,
                      objectFit: "cover",
                      borderRadius: 8,
                      marginBottom: 18,
                    }}
                  />
                ) : (
                  <div className="card-icon">
                    <FileText size={22} />
                  </div>
                )}
                <h3>{item.caption || `Attachment ${index + 1}`}</h3>
                <p>
                  {image
                    ? "Photograph linked by the source record."
                    : "Joint Investigation Visit document linked by the source record."}
                </p>
                <span className="text-link">
                  Open original <ExternalLink size={14} />
                </span>
              </a>
            );
          })}
        </div>
      </div>
    </>
  );
}
