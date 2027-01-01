import { notFound, permanentRedirect } from "next/navigation";
import { findSpill } from "@/lib/data";
import { spillPath } from "@/lib/format";

/**
 * Incident numbers such as 2026/LAR/025 contain slashes, so they arrive as
 * several segments. Send them permanently to the page for the record ID.
 */
export default async function LegacySpillRoute({ params }: { params: Promise<{ legacy: string[] }> }) {
  const legacy = (await params).legacy.map((part) => {
    try { return decodeURIComponent(part); } catch { return part; }
  });
  const wantsEvidence = legacy.at(-1) === "evidence";
  const row = await findSpill((wantsEvidence ? legacy.slice(0, -1) : legacy).join("/"));
  if (!row) notFound();
  permanentRedirect(`${spillPath(row.id)}${wantsEvidence ? "/evidence" : ""}`);
}
