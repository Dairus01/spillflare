import type { Metadata } from "next";
import { IBM_Plex_Mono, Manrope } from "next/font/google";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { ThemeProvider } from "@/components/theme-provider";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { DataAssistantLauncher } from "@/components/data-assistant-launcher";
import { ogImagePath } from "@/lib/metadata";
import { homeDescription, siteName, siteUrl } from "@/lib/site";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", weight: ["400", "500", "600"], subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "SpillFlare", template: "%s · SpillFlare" },
  description: homeDescription,
  keywords: ["Nigeria oil spills", "Nigeria gas flares", "NOSDRA spill records", "Gas Flare Tracker", "environmental data Nigeria"],
  applicationName: siteName,
  authors: [{ name: "Dairus" }],
  creator: "Dairus",
  publisher: "Dairus",
  openGraph: { type: "website", siteName, locale: "en_NG", images: [{ url: ogImagePath("page", "default"), width: 1200, height: 630, alt: "SpillFlare: Nigeria oil spill and gas flare records" }] },
  twitter: { card: "summary_large_image", images: [ogImagePath("page", "default")] },
  robots: { googleBot: { "max-image-preview": "large", "max-snippet": -1 } },
};

// Public snapshot-backed pages retain a short fallback TTL. A successful
// production data refresh also triggers targeted route-cache invalidation.
export const revalidate = 300;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: siteName,
        url: siteUrl,
        logo: { "@type": "ImageObject", url: `${siteUrl}/brand/spillflare-512.png`, width: 512, height: 512 },
        founder: { "@type": "Person", name: "Dairus" },
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: siteName,
        url: siteUrl,
        description: "Searchable public records of Nigeria's oil spills and gas flares.",
        publisher: { "@id": `${siteUrl}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl}/search?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
  return <html lang="en" suppressHydrationWarning><head><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} /></head><body className={`${manrope.variable} ${plexMono.variable}`}><ThemeProvider><a className="skip-link" href="#main-content">Skip to content</a><SiteHeader /><main id="main-content">{children}</main><SiteFooter /><DataAssistantLauncher /></ThemeProvider></body></html>;
}
