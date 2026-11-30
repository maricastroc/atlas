import type { StyleSpecification } from "maplibre-gl";

const font = ["Noto Sans Regular"];

export function atlasStyle(): StyleSpecification {
  return {
    version: 8,
    name: "atlas-night",
    projection: { type: "globe" },
    transition: { duration: 0, delay: 0 },
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sky: {
      "sky-color": "#0b1d33",
      "horizon-color": "#a9cdf0",
      "sky-horizon-blend": 0.6,
      "horizon-fog-blend": 0.6,
      "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 0.3, 3.5, 0.3, 5.5, 0.55, 8, 0],
    },
    light: { anchor: "map", position: [1.5, 90, 80], intensity: 0.5 },
    sources: {
      openmaptiles: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      relief: {
        type: "raster",
        tiles: ["https://tiles.openfreemap.org/natural_earth/ne2sr/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 6,
      },
    },
    layers: [
      { id: "background", type: "background", paint: { "background-color": "#0e2233" } },
      {
        id: "relief",
        type: "raster",
        source: "relief",
        paint: {
          "raster-saturation": -0.55,
          "raster-contrast": 0.08,
          "raster-brightness-max": 0.82,
          "raster-brightness-min": 0.04,
          "raster-hue-rotate": 8,
          "raster-fade-duration": 0,
        },
      },
      {
        id: "water",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "water",
        filter: ["!=", ["get", "brunnel"], "tunnel"],
        paint: { "fill-color": "#0f2638", "fill-antialias": true },
      },
      {
        id: "coast-glow",
        type: "line",
        source: "openmaptiles",
        "source-layer": "water",
        minzoom: 2,
        paint: { "line-color": "#6f9cc0", "line-opacity": 0.12, "line-width": 0.6 },
      },
      {
        id: "rivers",
        type: "line",
        source: "openmaptiles",
        "source-layer": "waterway",
        minzoom: 5,
        filter: ["==", ["get", "class"], "river"],
        paint: { "line-color": "#1d4563", "line-width": 0.7, "line-opacity": 0.8 },
      },
      {
        id: "borders",
        type: "line",
        source: "openmaptiles",
        "source-layer": "boundary",
        filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1], ["!=", ["get", "disputed"], 1]],
        paint: {
          "line-color": "#c9d6e3",
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 1, 0.14, 5, 0.3],
          "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.4, 6, 1],
        },
      },
      {
        id: "country-labels",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "place",
        minzoom: 2.2,
        maxzoom: 7,
        filter: ["==", ["get", "class"], "country"],
        layout: {
          "text-field": ["coalesce", ["get", "name:pt"], ["get", "name:latin"], ["get", "name"]],
          "text-font": font,
          "text-size": ["interpolate", ["linear"], ["zoom"], 2, 9, 6, 13],
          "text-transform": "uppercase",
          "text-letter-spacing": 0.22,
          "text-max-width": 8,
        },
        paint: { "text-color": "#d7e2ec", "text-opacity": 0.55, "text-halo-color": "#02050a", "text-halo-width": 1.2, "text-halo-blur": 1 },
      },
      {
        id: "city-labels",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "place",
        minzoom: 4,
        filter: ["all", ["==", ["get", "class"], "city"], ["<=", ["coalesce", ["get", "rank"], 99], 4]],
        layout: {
          "text-field": ["coalesce", ["get", "name:pt"], ["get", "name:latin"], ["get", "name"]],
          "text-font": font,
          "text-size": 11,
          "text-letter-spacing": 0.06,
          "text-offset": [0, 0.8],
          "text-anchor": "top",
        },
        paint: { "text-color": "#e8eef4", "text-opacity": 0.7, "text-halo-color": "#02050a", "text-halo-width": 1.2 },
      },
    ],
  };
}

export const FIRST_LABEL_LAYER = "country-labels";
