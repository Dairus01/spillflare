import type { Metadata } from "next";
import Link from "next/link";
import { Flame, Layers3, Waves } from "lucide-react";
import { NigeriaMap } from "@/components/map";
import { Metric, SourceRail } from "@/components/ui";
import {
  flarePeriod,
  getGeo,
  getSpills,
  getMetadata,
  latestFlareMonth,
  spillCoordinates,
} from "@/lib/data";
import { formatDate, formatNumber, formatVolume, numberOrNull, slugify, spillPath } from "@/lib/format";
import { slimBoundaries } from "@/lib/geo-slim";
import { pageMetadata } from "@/lib/metadata";
import { spillsInLastTwelveMonths } from "@/lib/sitemap-date";
import { buildSourceSummary } from "@/lib/source-summary";
import type { MapPoint } from "@/types/domain";
export const metadata: Metadata = pageMetadata({ title: "Nigeria Oil Spill and Gas Flare Map", description: "See recent oil spills and state gas flare estimates on one interactive map of Nigeria, then open each record for its source, date and evidence.", path: "/explore" });
export default async function ExplorePage() {
  const [allSpills, flares, states, metadata, flareMonth] = await Promise.all([
    getSpills(),
    flarePeriod("state"),
    getGeo("states"),
    getMetadata(),
    latestFlareMonth("state"),
  ]);
  const spills = spillsInLastTwelveMonths(allSpills, new Date(metadata.retrievedAt));
  const flareMonthLabel = formatDate(flareMonth, { month: "long", year: "numeric" });
  const sourceSummary = buildSourceSummary(spills, metadata);
  const spillPoints: MapPoint[] = spills.flatMap((row) => {
    const coordinates = spillCoordinates(row);
    return coordinates
      ? [
          {
            id: row.id,
            ...coordinates,
            title: `Spill ${row.incidentnumber ?? row.id}`,
            subtitle: row.sitelocationname,
            kind: "spill" as const,
            href: spillPath(row.id),
          },
        ]
      : [];
  });
  const flarePoints: MapPoint[] = flares.flatMap((row) => {
    const lat = numberOrNull(row.y),
      lng = numberOrNull(row.x);
    return lat !== null && lng !== null
      ? [
          {
            id: `flare-${row.name}`,
            lat,
            lng,
            title: `${row.name} State`,
            subtitle: `${formatVolume(row.mscf)} · ${flareMonthLabel}`,
            kind: "flare" as const,
            href: `/places/states/${slugify(row.name)}`,
          },
        ]
      : [];
  });
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">National explorer</span>
          <h1>Map of oil spills and gas flares in Nigeria</h1>
          <p>
            Move from a national view to a spill, flare geography or place
            profile while keeping every source and time period visible.
          </p>
        </div>
      </section>
      <SourceRail
        label="Combined view · sources remain independent"
        observation={sourceSummary.latestObservation}
        retrieved={sourceSummary.retrievedAt}
      />
      <div className="wide-container page-pad">
        <div className="filter-bar">
          <span className="badge">
            <Layers3 size={13} /> Layers
          </span>
          <Link className="button ghost" href="/oil-spills">
            <Waves size={15} />
            Oil spills
          </Link>
          <Link className="button ghost" href="/gas-flares">
            <Flame size={15} />
            Gas flares
          </Link>
          <div className="filter-spacer" />
          <Link className="text-link" href="/data-and-methods">
            How this map works
          </Link>
        </div>
        <div className="metric-grid" style={{ marginBottom: 18 }}>
          <Metric
            label="Spill records mapped, last 12 months"
            value={formatNumber(spillPoints.length)}
            detail={`${formatNumber(spills.length)} records supplied to ${formatDate(metadata.retrievedAt.slice(0, 10))}; ${formatNumber(spills.length - spillPoints.length)} lack usable coordinates`}
          />
          <Metric
            label="States with detected flaring"
            value={formatNumber(flarePoints.length)}
            detail={`${flareMonthLabel}, the latest month published`}
          />
          <Metric
            label="Gas flare total"
            value={formatVolume(
              flares.reduce(
                (sum, row) => sum + (numberOrNull(row.mscf) ?? 0),
                0,
              ),
            )}
            detail="State aggregation only"
          />
          <Metric
            label="Geographic coverage"
            value="Nigeria"
            detail="Includes valid offshore points"
          />
        </div>
        <NigeriaMap
          points={[...spillPoints, ...flarePoints]}
          polygons={slimBoundaries(states)}
          height={680}
          center={[7.2, 8.3]}
          zoom={6}
        />
      </div>
    </>
  );
}
