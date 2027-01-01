"use client";

import { useEffect, useRef } from "react";
import type { FeatureCollection, MapPoint } from "@/types/domain";

/** Leaflet tiles are visual map fragments, not standalone content images. */
export function markMapTileDecorative(tile: HTMLImageElement) {
  tile.alt = "";
}

export function createAccessibleTileLayer(
  L: typeof import("leaflet"),
  url: string,
  options: import("leaflet").TileLayerOptions,
) {
  class AccessibleTileLayer extends L.TileLayer {
    protected override createTile(
      coords: import("leaflet").Coords,
      done: import("leaflet").DoneCallback,
    ) {
      const tile = super.createTile(coords, done);
      if (tile instanceof HTMLImageElement) markMapTileDecorative(tile);
      return tile;
    }
  }

  return new AccessibleTileLayer(url, options);
}

export function NigeriaMap({
  points = [],
  polygons,
  height = 520,
  center = [6.25, 5.15],
  zoom = 7,
}: {
  points?: MapPoint[];
  polygons?: FeatureCollection;
  height?: number;
  center?: [number, number];
  zoom?: number;
}) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let cancelled = false;

    import("leaflet").then((L) => {
      if (cancelled || !container.current) return;

      map = L.map(container.current, {
        zoomControl: true,
        scrollWheelZoom: false,
        attributionControl: true,
      }).setView(center, zoom);

      // Leaflet's product prefix is optional. Esri's imagery attribution is not.
      map.attributionControl.setPrefix(false);
      const tileLayer = createAccessibleTileLayer(
        L,
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
          maxZoom: 18,
          attribution:
            '<a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">© Esri</a>',
        },
      );
      tileLayer.addTo(map);

      if (polygons) {
        L.geoJSON(polygons as GeoJSON.GeoJsonObject, {
          style: {
            color: "#f4eee4",
            weight: 1.2,
            fillColor: "#d85f25",
            fillOpacity: 0.08,
          },
        }).addTo(map);
      }

      points.forEach((point) => {
        const color = point.kind === "spill" ? "#d85f25" : "#1aa7a0";
        const marker = L.circleMarker([point.lat, point.lng], {
          radius: point.kind === "spill" ? 6 : 5,
          color: "#fff",
          weight: 1.5,
          fillColor: color,
          fillOpacity: 0.95,
        });
        // Build nodes, not HTML: source text must never be parsed as markup.
        const popup = document.createElement("div");
        const heading = document.createElement("strong");
        heading.textContent = point.title;
        const detail = document.createElement("div");
        detail.textContent = point.subtitle ?? "";
        popup.append(heading, detail);
        if (point.href) {
          const link = document.createElement("a");
          link.href = point.href;
          link.textContent = "Open record";
          popup.append(link);
        }
        marker
          .bindPopup(popup)
          .addTo(map!);
      });

      if (points.length === 1) {
        map.setView(
          [points[0].lat, points[0].lng],
          Math.max(zoom, 11),
        );
      }
    });

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [points, polygons, center, zoom]);

  return (
    <div className="map-shell" style={{ height }}>
      <div
        ref={container}
        className="leaflet-host"
        aria-label="Interactive map of Nigeria"
      />
      {points.length > 0 && <div className="map-key">
        {points.some((point) => point.kind === "spill") && <span><i className="spill-dot" />Oil spill</span>}
        {points.some((point) => point.kind === "flare") && <span><i className="flare-dot" />Gas flare</span>}
      </div>}
    </div>
  );
}
