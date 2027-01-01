import type { SpillRow } from "@/types/domain";
import { operatorIdentities, type OperatorIdentity } from "@/data/operators";
import { slugify } from "@/lib/format";
import { memoBySource } from "@/lib/memo";
import { isIndexableSpill } from "@/lib/seo";

/** Source placeholders ("not yet determined") that do not name an operator. */
const placeholders = new Set(["nyd", "ytd", "unknowned", "unknown"]);
/** Smaller groups stay reachable but are too thin to ask search engines to index. */
export const minimumIndexedOperatorRecords = 10;

export type OperatorGroup = {
  slug: string;
  name: string;
  labels: string[];
  identity?: OperatorIdentity;
  rows: SpillRow[];
  indexable: boolean;
};

export function operatorSlug(company?: string | null) {
  const slug = slugify(company ?? "");
  return slug && !placeholders.has(slug) ? slug : null;
}

export function operatorPath(company?: string | null) {
  const slug = operatorSlug(company);
  return slug ? `/companies/${slug}` : null;
}

/** Labels are grouped only when they differ by case, spacing or punctuation. */
export const operatorGroups = memoBySource((rows: SpillRow[]) => {
  const groups = new Map<string, { labels: Map<string, number>; rows: SpillRow[] }>();
  for (const row of rows) {
    const slug = operatorSlug(row.company);
    if (!slug || !isIndexableSpill(row)) continue;
    const group = groups.get(slug) ?? { labels: new Map<string, number>(), rows: [] as SpillRow[] };
    group.labels.set(row.company!, (group.labels.get(row.company!) ?? 0) + 1);
    group.rows.push(row);
    groups.set(slug, group);
  }
  return new Map([...groups.entries()]
    .sort(([a, left], [b, right]) => right.rows.length - left.rows.length || a.localeCompare(b))
    .map(([slug, group]): [string, OperatorGroup] => {
      const labels = [...group.labels.entries()].sort((a, b) => b[1] - a[1]).map(([label]) => label);
      const identity = operatorIdentities.find((item) => item.slug === slug);
      return [slug, { slug, name: identity?.display ?? labels[0].trim(), labels, identity, rows: group.rows, indexable: group.rows.length >= minimumIndexedOperatorRecords }];
    }));
});
