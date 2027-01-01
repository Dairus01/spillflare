import { Fragment } from "react";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { siteUrl } from "@/lib/site";

export type Crumb = { label: string; href: string };

/** Visible breadcrumbs and matching BreadcrumbList markup from one source. The last item is the current page. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const trail = [{ label: "Home", href: "/" }, ...items];
  return <>
    <JsonLd data={{
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: trail.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.label, item: item.href === "/" ? siteUrl : `${siteUrl}${item.href}` })),
    }} />
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      {trail.map((item, index) => <Fragment key={item.href}>{index > 0 && " / "}{index === trail.length - 1 ? <span aria-current="page">{item.label}</span> : <Link href={item.href}>{item.label}</Link>}</Fragment>)}
    </nav>
  </>;
}
