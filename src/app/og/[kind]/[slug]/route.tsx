import { ImageResponse } from "next/og";
import { archiveGroups } from "@/lib/crawl-archive";
import { getGeo, getMetadata, getSpills } from "@/lib/data";
import { formatNumber, slugify } from "@/lib/format";
import { operatorGroups } from "@/lib/operators";
import { isIndexableSpill } from "@/lib/seo";
import { parseW3cDate } from "@/lib/sitemap-date";
import { spillMatchesState } from "@/lib/spill-state";

// A small fixed set of cards, drawn once and then served from cache.
export const dynamic = "force-static";
export const revalidate = 86400;
export function generateStaticParams() { return []; }

const pages: Record<string, [string, string]> = {
  default: ["Nigeria oil spill and gas flare records", "Maps, trends and source evidence"],
  "oil-spills": ["Oil spills in Nigeria", "Search and map public NOSDRA records"],
  "gas-flares": ["Gas flaring in Nigeria", "Monthly estimates by state, LGA, cluster and block"],
  companies: ["Oil spill records by company", "Names kept as the source supplies them"],
  "oil-blocks": ["Oil blocks in Nigeria", "OML and OPL flare and spill records"],
  analytics: ["Nigeria oil spill statistics", "Yearly trends, states and companies"],
  causes: ["Causes of oil spills in Nigeria", "What the public records show"],
  "niger-delta": ["Niger Delta oil spills", "Records, trends and locations"],
  places: ["Nigeria environmental records by state", "Oil spills and gas flaring by place"],
  archive: ["Nigeria oil spill archive", "Browse every record by year"],
};

async function card(kind: string, slug: string): Promise<[string, string] | null> {
  if (kind === "page") return Object.hasOwn(pages, slug) ? pages[slug] : null;
  const spills = (await getSpills()).filter(isIndexableSpill);
  const count = (value: number) => `${formatNumber(value)} public oil spill records`;
  if (kind === "state") {
    const name = (await getGeo("states")).features.map((feature) => String(feature.properties.admin1name)).find((item) => slugify(item) === slug);
    return name ? [`Oil spills and gas flaring in ${name}`, count(spills.filter((row) => spillMatchesState(row, name)).length)] : null;
  }
  if (kind === "company") {
    const group = operatorGroups(await getSpills()).get(slug);
    return group ? [`${group.name} oil spill records`, count(group.rows.length)] : null;
  }
  if (kind === "year") {
    const rows = archiveGroups(spills, parseW3cDate((await getMetadata()).retrievedAt)).find(([year]) => year === slug && /^\d{4}$/.test(year))?.[1];
    return rows ? [`Oil spills in Nigeria in ${slug}`, count(rows.length)] : null;
  }
  return null;
}

export async function GET(_request: Request, { params }: { params: Promise<{ kind: string; slug: string }> }) {
  const { kind, slug } = await params;
  const content = await card(kind, slug);
  if (!content) return new Response("Not found", { status: 404 });
  const [heading, detail] = content;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#102027", color: "#F4F1EA" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 36 }}>
        <svg width="72" height="72" viewBox="0 0 96 96"><rect width="96" height="96" rx="22" fill="#1b323b" /><path d="M48 14C39 27 27 39 27 55c0 13 9 23 21 23s21-10 21-23c0-16-12-28-21-41Z" fill="#d75c23" /><path d="M20 57h15l7-10 9 18 8-12h17" fill="none" stroke="#70d0c3" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <div style={{ display: "flex" }}>SpillFlare</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ display: "flex", fontSize: heading.length > 42 ? 68 : 80, lineHeight: 1.08, letterSpacing: "-0.03em", maxWidth: 1020 }}>{heading}</div>
        <div style={{ display: "flex", fontSize: 34, color: "#A9BABB" }}>{detail}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#A9BABB" }}><div style={{ display: "flex" }}>Sources: NOSDRA and Nigeria Gas Flare Tracker</div><div style={{ display: "flex", color: "#F4F1EA" }}>spillflare.com.ng</div></div>
    </div>,
    { width: 1200, height: 630 },
  );
}
