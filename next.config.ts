import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: { "/*": ["./data/snapshots/**/*"] },
  async headers() {
    const publicSnapshotCache = [
      {
        key: "Cache-Control",
        value: "public, max-age=0, s-maxage=300, stale-while-revalidate=60",
      },
    ];
    return [
      "/api/spills",
      "/api/spills/:path*",
      "/api/flares",
      "/api/geo",
      "/api/search",
      "/api/export",
    ].map((source) => ({ source, headers: publicSnapshotCache }));
  },
  async redirects() {
    return [
      // One public host. Nginx can do this earlier; this covers it if it does not.
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.spillflare.com.ng" }],
        destination: "https://spillflare.com.ng/:path*",
        permanent: true,
      },
      {
        source: "/gas-flaring",
        destination: "/gas-flares",
        permanent: true,
      },
    ];
  },
  images: { remotePatterns: [
    { protocol: "https", hostname: "oilspillmonitor.ng", pathname: "/data/attachments/**" },
    { protocol: "https", hostname: "nosdra.oilspillmonitor.ng", pathname: "/osm-2019/data/attachments/**" },
  ] },
};

export default nextConfig;
