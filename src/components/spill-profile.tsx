import Link from "next/link";
import { DataNote, Metric } from "@/components/ui";
import { formatDate, formatNumber, spillPath } from "@/lib/format";
import { spillStateName } from "@/lib/seo";
import type { SpillProfile } from "@/lib/spill-profile";
import type { SpillRow } from "@/types/domain";

export type BarItem = { label: string; count: number; href?: string | null };

/** Server-rendered horizontal bars: every value is real text, so it works without JavaScript. */
export function BarList({ title, note, items, unit = "records", compact = false }: { title: string; note?: string; items: BarItem[]; unit?: string; compact?: boolean }) {
  if (!items.length) return null;
  const max = Math.max(...items.map((item) => item.count), 1);
  return <section className="panel"><div className="panel-head"><h2>{title}</h2></div><div className="panel-body">
    <ul className={compact ? "bar-list compact" : "bar-list"}>{items.map((item) => <li key={item.label}><span>{item.href ? <Link href={item.href}>{item.label}</Link> : item.label.replace("/", "/\u200b")}</span><i aria-hidden="true"><b style={{ width: `${Math.max(1, (item.count / max) * 100)}%` }} /></i><strong>{formatNumber(item.count)}<span className="sr-only"> {unit}</span></strong></li>)}</ul>
    {note && <p className="bar-note">{note}</p>}
  </div></section>;
}

export function SpillMetrics({ profile, scope }: { profile: SpillProfile; scope: string }) {
  return <section className="metric-grid" aria-label={`${scope} summary`}>
    <Metric label="Oil spill records" value={formatNumber(profile.total)} detail="Source rows, not verified unique events" />
    <Metric label="Latest incident date" value={formatDate(profile.latest)} detail={profile.earliest ? `Earliest ${formatDate(profile.earliest)}` : "No trusted incident date"} />
    <Metric label="Cause supplied" value={`${formatNumber(profile.withCause)} of ${formatNumber(profile.total)}`} detail="Classification as supplied by the source" />
    <Metric label="Quantity supplied" value={`${formatNumber(profile.withQuantity)} of ${formatNumber(profile.total)}`} detail="A missing quantity is never counted as zero" />
  </section>;
}

export function SpillRecordList({ title, rows, note }: { title: string; rows: SpillRow[]; note?: string }) {
  if (!rows.length) return null;
  return <section className="panel"><div className="panel-head"><h2>{title}</h2>{note && <span className="mono">{note}</span>}</div><div className="record-list">{rows.map((row) => <Link className="record-row" href={spillPath(row.id)} key={row.id}><time>{formatDate(row.incidentdate)}</time><div><strong>{row.sitelocationname ?? row.lga ?? "Location not supplied"}</strong><p>{row.company ?? "Company not supplied"} · {[row.lga, spillStateName(row)].filter(Boolean).join(", ") || "State not supplied"}</p></div><span className="status">{row.status ?? "Record"}</span></Link>)}</div></section>;
}

export function RecordCountNote() {
  return <DataNote><strong>Read counts as records, not as rankings of harm.</strong> One row is one source record. Counts do not measure spill volume or environmental severity, and a company name in a record is not a finding of responsibility.</DataNote>;
}
