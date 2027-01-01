import type { MetadataRoute } from "next";
import { homeDescription, siteName } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SpillFlare: Nigeria oil spill and gas flare records",
    short_name: siteName,
    description: homeDescription,
    start_url: "/",
    display: "browser",
    background_color: "#F4F1EA",
    theme_color: "#102027",
    icons: [
      { src: "/brand/spillflare-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/spillflare-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
