import Link from "next/link";

const columns = [
  ["Oil spills", [["All oil spill records", "/oil-spills"], ["Statistics and trends", "/oil-spills/analytics"], ["Causes", "/oil-spills/causes"], ["Niger Delta", "/oil-spills/niger-delta"], ["Archive by year", "/oil-spills/archive"], ["Companies", "/companies"]]],
  ["Gas flares and places", [["Gas flaring in Nigeria", "/gas-flares"], ["Flare clusters", "/gas-flares/clusters"], ["Oil blocks", "/oil-blocks"], ["Historical company flaring", "/gas-flares/companies"], ["States and LGAs", "/places"], ["Map", "/explore"]]],
  ["About the data", [["Data and methods", "/data-and-methods"], ["Data license and reuse", "/data-license"], ["About", "/about"], ["Help", "/help"]]],
] as const;

export function SiteFooter() {
  return <footer className="site-footer"><div className="footer-grid"><div><strong>SpillFlare</strong><p>Clear, source-backed public access to Nigeria&apos;s oil spill and gas flare records.</p></div>{columns.map(([heading, links]) => <nav key={heading} aria-label={heading}><span className="eyebrow">{heading}</span>{links.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}</nav>)}</div><div className="footer-base"><span>Open access · Nigeria only</span><span>Data belongs to the cited public sources.</span><span>Copyright © 2026–{new Date().getUTCFullYear()} Dairus Okoh</span></div></footer>;
}
