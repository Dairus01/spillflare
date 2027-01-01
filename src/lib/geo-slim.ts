import type { FeatureCollection } from "@/types/domain";
import { memoBySource } from "@/lib/memo";

function slimRing(ring: number[][]) {
  const result: number[][] = [];
  for (const [lng, lat] of ring) {
    const point = [Math.round(lng * 100) / 100, Math.round(lat * 100) / 100];
    const previous = result.at(-1);
    if (!previous || previous[0] !== point[0] || previous[1] !== point[1]) result.push(point);
  }
  return result;
}

/** National-zoom outlines: about 1 km precision and no properties, for display only. */
export const slimBoundaries = memoBySource((collection: FeatureCollection): FeatureCollection => ({
  type: "FeatureCollection",
  features: collection.features.flatMap((feature) => {
    const geometry = feature.geometry;
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.type === "MultiPolygon" ? geometry.coordinates : [];
    const coordinates = polygons.map((rings) => rings.map(slimRing).filter((ring) => ring.length >= 4)).filter((rings) => rings.length);
    return coordinates.length ? [{ type: "Feature" as const, properties: {}, geometry: { type: "MultiPolygon" as const, coordinates } }] : [];
  }),
}));
