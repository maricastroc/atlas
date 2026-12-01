import type { Map as MapLibreMap, StyleSpecification } from "maplibre-gl";
import { graticule, type Look } from "./looks";

const font = ["Noto Sans Regular"];
export const GIBS = (layer: string, z: number | string, y: number | string, x: number | string) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layer}/default/GoogleMapsCompatible_Level8/${z}/${y}/${x}.jpeg`;

const gibs = (layer: string) => `gibs://${layer}/{z}/{y}/{x}`;

type Paint = Record<string, Record<string, unknown>>;

const dayPaint = (look: Look) => ({
  "raster-opacity": look.day?.opacity ?? 0,
  "raster-saturation": look.day?.saturation ?? 0,
  "raster-contrast": look.day?.contrast ?? 0,
  "raster-brightness-max": look.day?.brightnessMax ?? 1,
  "raster-brightness-min": look.day?.brightnessMin ?? 0,
  "raster-hue-rotate": look.day?.hue ?? 0,
});

export function lookPaint(look: Look): Paint {
  return {
    background: { "background-color": look.land },
    relief: {
      "raster-opacity": look.relief.opacity,
      "raster-saturation": look.relief.saturation,
      "raster-contrast": look.relief.contrast,
      "raster-brightness-max": look.relief.brightnessMax,
      "raster-brightness-min": look.relief.brightnessMin,
    },
    "day-base": dayPaint(look),
    day: dayPaint(look),
    water: { "fill-color": look.ocean, "fill-opacity": look.day ? 1 - look.day.opacity * (1 - look.day.tint) : 1 },
    "coast-glow": { "line-color": look.coast.color, "line-opacity": look.coast.opacity, "line-width": look.coast.width },
    borders: { "line-color": look.borders?.color ?? "#c9d6e3", "line-opacity": look.borders?.opacity ?? 0 },
    graticule: { "line-color": look.graticule?.color ?? "#ffffff", "line-opacity": look.graticule?.opacity ?? 0 },
  };
}

export function applyLook(map: MapLibreMap, look: Look, previous: Paint | null): Paint {
  const next = lookPaint(look);
  for (const [layer, paint] of Object.entries(next)) {
    if (!map.getLayer(layer)) continue;
    for (const [property, value] of Object.entries(paint)) {
      if (previous?.[layer]?.[property] === value) continue;
      map.setPaintProperty(layer, property as never, value as never, { validate: false });
    }
  }
  return next;
}

export function atlasStyle(look: Look): StyleSpecification {
  const style: StyleSpecification = {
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
      "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, look.atmosphere, 3.5, look.atmosphere, 5.5, look.atmosphere * 1.8, 8, 0],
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
      ...(look.day
        ? {
            day: { type: "raster" as const, tiles: [gibs(look.day.layer)], tileSize: 256, maxzoom: 8, attribution: "NASA Blue Marble" },
            "day-base": { type: "raster" as const, tiles: [gibs(look.day.layer)], tileSize: 256, maxzoom: 2 },
          }
        : {}),
    },
    layers: [
      { id: "background", type: "background", paint: { "background-color": look.land } },
      {
        id: "relief",
        type: "raster",
        source: "relief",
        paint: {
          "raster-opacity": look.relief.opacity,
          "raster-saturation": look.relief.saturation,
          "raster-contrast": look.relief.contrast,
          "raster-brightness-max": look.relief.brightnessMax,
          "raster-brightness-min": look.relief.brightnessMin,
          "raster-hue-rotate": 8,
          "raster-fade-duration": 300,
        },
      },
      ...(look.day
        ? [
            { id: "day-base", type: "raster" as const, source: "day-base", paint: { ...dayPaint(look), "raster-fade-duration": 0 } },
            { id: "day", type: "raster" as const, source: "day", paint: { ...dayPaint(look), "raster-fade-duration": 0 } },
          ]
        : []),
      {
        id: "water",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "water",
        filter: ["!=", ["get", "brunnel"], "tunnel"],
        paint: { "fill-color": look.ocean, "fill-antialias": true, "fill-opacity": look.day ? 1 - look.day.opacity * (1 - look.day.tint) : 1 },
      },
      {
        id: "coast-glow",
        type: "line",
        source: "openmaptiles",
        "source-layer": "water",
        minzoom: 2,
        paint: { "line-color": look.coast.color, "line-opacity": look.coast.opacity, "line-width": look.coast.width },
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
          "line-color": look.borders?.color ?? "#c9d6e3",
          "line-opacity": look.borders?.opacity ?? 0,
          "line-width": ["interpolate", ["linear"], ["zoom"], 1, 0.4, 6, 1],
          ...(look.borders?.dash || look.full ? { "line-dasharray": [3, 2] } : {}),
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
  if (!look.labels) style.layers = style.layers.filter((layer) => layer.type !== "symbol");
  if (!look.borders && !look.full) style.layers = style.layers.filter((layer) => layer.id !== "borders");
  if (look.relief.opacity === 0 && !look.full) style.layers = style.layers.filter((layer) => layer.id !== "relief");
  if (look.graticule || look.full) {
    style.sources.graticule = { type: "geojson", data: graticule() };
    style.layers.push({
      id: "graticule",
      type: "line",
      source: "graticule",
      paint: { "line-color": look.graticule?.color ?? "#ffffff", "line-opacity": look.graticule?.opacity ?? 0, "line-width": 0.6 },
    });
  }
  return style;
}

export const FIRST_LABEL_LAYER = "country-labels";
