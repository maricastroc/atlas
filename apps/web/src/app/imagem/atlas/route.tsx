import { readFile } from "node:fs/promises";
import type { ArchivePoint } from "@atlas/domain";
import { ImageResponse } from "next/og";
import { cardMap } from "../../../identity/card-map";
import land from "../../../identity/land.json";

const ENGINE_URL = process.env.ENGINE_URL ?? "http://127.0.0.1:4310";
const KEY = process.env.ENGINE_SECRET ? { "x-atlas-key": process.env.ENGINE_SECRET } : undefined;
const SIZE = { width: 1200, height: 630 };
const MAP = { size: 500, radius: 88, center: [-145, 2] as [number, number], minMagnitude: 8 };
const COLOR = { paper: "#efe9db", land: "#f4eedf", ocean: "#dfe3dc", ink: "#1c2a3f", soft: "#55617a", faint: "rgba(28,42,63,0.5)", cinnabar: "#b5361e" };

const loadFonts = () =>
  Promise.all([
    readFile(new URL("../../../identity/fonts/og/newsreader-regular.ttf", import.meta.url)),
    readFile(new URL("../../../identity/fonts/og/newsreader-italic.ttf", import.meta.url)),
    readFile(new URL("../../../identity/fonts/og/archivo-narrow-600.ttf", import.meta.url)),
  ]);

async function greatQuakes(): Promise<ArchivePoint[] | null> {
  try {
    const response = await fetch(`${ENGINE_URL}/archive/points?minmag=${MAP.minMagnitude}`, { headers: KEY, next: { revalidate: 86400 }, signal: AbortSignal.timeout(15_000) });
    return response.ok ? ((await response.json()) as { points: ArchivePoint[] }).points : null;
  } catch {
    return null;
  }
}

export async function GET() {
  const points = (await greatQuakes()) ?? [];
  const map = cardMap({ center: MAP.center, radiusDegrees: MAP.radius, sizePx: MAP.size }, (land as { rings: number[][] }).rings);
  const marks = points.map((point) => ({ xy: map.project([point.lon, point.lat]), magnitude: point.magnitude })).filter((mark) => mark.xy !== null);
  const [regular, italic, label] = await loadFonts();
  const label15 = { display: "flex", fontFamily: "Archivo Narrow", fontSize: 15, letterSpacing: 2.6, textTransform: "uppercase" as const, color: COLOR.soft, marginTop: 6 };

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: COLOR.paper, color: COLOR.ink, padding: "56px 56px 44px 56px", fontFamily: "Newsreader", fontWeight: 400 }}>
        <div style={{ display: "flex", width: MAP.size, height: MAP.size, marginTop: 8 }}>
          <svg width={MAP.size} height={MAP.size} viewBox={`0 0 ${MAP.size} ${MAP.size}`}>
            <defs>
              <clipPath id="disc">
                <circle cx={MAP.size / 2} cy={MAP.size / 2} r={MAP.size / 2} />
              </clipPath>
            </defs>
            <circle cx={MAP.size / 2} cy={MAP.size / 2} r={MAP.size / 2} fill={COLOR.ocean} />
            <g clipPath="url(#disc)">
              {map.graticule.map((d, i) => (
                <path key={`g${i}`} d={d} fill="none" stroke={COLOR.ink} strokeOpacity={0.16} strokeWidth={1} />
              ))}
              {map.land.map((d, i) => (
                <path key={`l${i}`} d={d} fill={COLOR.land} stroke={COLOR.ink} strokeOpacity={0.85} strokeWidth={1} strokeLinejoin="round" />
              ))}
              {marks.map((mark, i) => (
                <circle key={`q${i}`} cx={mark.xy![0]} cy={mark.xy![1]} r={3 + (mark.magnitude - MAP.minMagnitude) * 6} fill={COLOR.cinnabar} fillOpacity={0.62} />
              ))}
            </g>
            <circle cx={MAP.size / 2} cy={MAP.size / 2} r={MAP.size / 2 - 0.5} fill="none" stroke={COLOR.ink} strokeOpacity={0.5} strokeWidth={1} />
          </svg>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 52, justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontFamily: "Archivo Narrow", fontSize: 18, letterSpacing: 3.4, textTransform: "uppercase", color: COLOR.soft }}>
              <span style={{ color: COLOR.cinnabar, marginRight: 12 }}>Terremotos</span>
              <span>· agora e desde 1900</span>
            </div>
            <div style={{ display: "flex", marginTop: 18, fontSize: 54, lineHeight: 1.06, letterSpacing: -0.6 }}>Cada terremoto notável, reconstituído e explicado</div>
            <div style={{ display: "flex", marginTop: 22, fontStyle: "italic", fontSize: 26, lineHeight: 1.3, color: COLOR.soft }}>
              Um globo que encontra sozinho os terremotos que merecem atenção, mostra as ondas e as réplicas no tempo e conta o que aconteceu.
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {marks.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", fontSize: 56, lineHeight: 1 }}>{String(points.length)}</div>
                <div style={label15}>terremotos de magnitude 8 ou mais desde 1900</div>
              </div>
            )}
            <div style={{ display: "flex", marginTop: 26, paddingTop: 14, borderTop: `1px solid ${COLOR.ink}`, alignItems: "baseline" }}>
              <span style={{ fontFamily: "Archivo Narrow", fontSize: 18, letterSpacing: 7 }}>ATLAS</span>
              <span style={{ fontStyle: "italic", fontSize: 19, color: COLOR.soft, marginLeft: 12 }}>o planeta agora</span>
            </div>
            <div style={{ display: "flex", marginTop: 8, fontFamily: "Archivo Narrow", fontSize: 13, letterSpacing: 0.6, color: COLOR.faint }}>Tremores do catálogo do USGS desde 1900 · mapa do Natural Earth</div>
          </div>
        </div>
      </div>
    ),
    {
      ...SIZE,
      headers: { "cache-control": "public, max-age=86400" },
      fonts: [
        { name: "Newsreader", data: regular, weight: 400, style: "normal" },
        { name: "Newsreader", data: italic, weight: 400, style: "italic" },
        { name: "Archivo Narrow", data: label, weight: 600, style: "normal" },
      ],
    },
  );
}
