import Link from "next/link";

export default function NotFound() {
  return <div className="container page-pad"><span className="eyebrow">404 · Page not found</span><h1 style={{ fontSize: "clamp(34px, 5vw, 54px)", letterSpacing: "-.05em" }}>We could not find that page.</h1><p style={{ color: "var(--slate)", maxWidth: 650 }}>The address may be wrong, or the source may have removed the record. Try one of these instead.</p><div className="button-row"><Link className="button" href="/oil-spills">Oil spill records</Link><Link className="button ghost" href="/gas-flares">Gas flares</Link><Link className="button ghost" href="/places">States and LGAs</Link><Link className="button ghost" href="/companies">Companies</Link><Link className="button ghost" href="/search">Search</Link></div></div>;
}
