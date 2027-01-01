import type { Metadata } from "next";
import { siteName } from "@/lib/site";

export type OgKind = "page" | "state" | "company" | "year" | "incident";

export function ogImagePath(kind: OgKind, slug: string) {
  return `/og/${kind}/${encodeURIComponent(slug)}`;
}

/** One definition of title, description, canonical and share card for every public page. */
export function pageMetadata({
  title,
  description,
  path,
  image = ogImagePath("page", "default"),
  absoluteTitle = false,
  noindex = false,
  type = "website",
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  absoluteTitle?: boolean;
  noindex?: boolean;
  type?: "website" | "article";
}): Metadata {
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      title,
      description,
      type,
      url: path,
      siteName,
      locale: "en_NG",
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
