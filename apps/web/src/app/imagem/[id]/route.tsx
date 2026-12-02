import { readFile } from "node:fs/promises";
import { screenAt, scriptAt, waveFrontDegrees } from "@atlas/core";
import { packageCaption, type MomentPage, type ReplayPackage } from "@atlas/domain";
import { ImageResponse } from "next/og";
import { cardMap } from "../../../identity/card-map";
import land from "../../../identity/land.json";
import { KIND } from "../../../identity/words";
import { magnitude, timecode } from "../../../vigilia/format";

const ENGINE_URL = process.env.ENGINE_URL ?? "http://127.0.0.1:4310";
const KEY = process.env.ENGINE_SECRET ? { "x-atlas-key": process.env.ENGINE_SECRET } : undefined;
const SIZE = { width: 1200, height: 630 };
const MAP = { size: 500, radius: 28 };
const COLOR = { paper: "#efe9db", land: "#f4eedf", ocean: "#dfe3dc", ink: "#1c2a3f", soft: "#55617a", faint: "rgba(28,42,63,0.5)", cinnabar: "#b5361e" };
const CACHE = { archive: "public, max-age=86400", closed: "public, max-age=3600", ongoing: "public, max-age=60" };

const loadFonts = () =>
  Promise.all([
    readFile(new URL("../../../identity/fonts/og/newsreader-regular.ttf", import.meta.url)),
    readFile(new URL("../../../identity/fonts/og/newsreader-italic.ttf", import.meta.url)),
    readFile(new URL("../../../identity/fonts/og/archivo-narrow-600.ttf", import.meta.url)),
    readFile(new URL("../../../identity/fonts/og/fragment-mono.ttf", import.meta.url)),
  ]);

async function engine<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${ENGINE_URL}/${path}`, { cache: "no-store", headers: KEY, signal: AbortSignal.timeout(15_000) });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

const dateLabel = (time: number, timeZone: string) =>
  new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone }).format(time).replace(/\./g, "").replace(/ de /g, " ");

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  const raw = new URL(request.url).searchParams.get("instante");
  const instant = raw !== null && raw.trim() !== "" && Number.isFinite(Number(raw)) ? Math.round(Number(raw)) : null;
  const [page, replay] = await Promise.all([engine<MomentPage>(`moments/${encodeURIComponent(id)}`), engine<ReplayPackage>(`moments/${encodeURIComponent(id)}/replay`)]);
  if (!page || !replay) return new Response("moment not found", { status: 404 });

  const anchor = page.moment.anchor;
  const description = page.description;
  const at = instant === null ? null : anchor.time + instant * 1000;
  const map = cardMap({ center: anchor.position, radiusDegrees: MAP.radius, sizePx: MAP.size }, (land as { rings: number[][] }).rings);
  const depth = anchor.depthKm ?? 0;
  const p = instant !== null && instant > 0 ? waveFrontDegrees("P", instant, depth) : null;
  const s = instant !== null && instant > 0 ? waveFrontDegrees("S", instant, depth) : null;
  const rings = [p, s].filter((degrees): degrees is number => degrees !== null && degrees < MAP.radius);
  const point = instant === null ? null : scriptAt(replay.script, screenAt(replay.script, instant) ?? (instant < 0 ? 0 : replay.script.total));
  const caption = point ? packageCaption(replay, point) : description.lede;
  const quakes = replay.events.filter((event) => event.time !== anchor.time && (at === null || event.time <= at)).map((event) => ({ xy: map.project(event.position), magnitude: event.magnitude }));
  const epicenter = map.project(anchor.position)!;
  const kicker = [page.archive ? "Arquivo" : null, KIND[page.moment.kind], dateLabel(anchor.time, description.timeZone), description.country ?? null].filter(Boolean) as string[];
  const notes = ["Terremotos observados pelo USGS", "mapa do Natural Earth", rings.length ? "ondas reconstruídas pelo modelo ak135" : null].filter(Boolean).join(" · ");

  const [regular, italic, label, mono] = await loadFonts();
  const cache = page.archive ? CACHE.archive : page.moment.stage === "ongoing" ? CACHE.ongoing : CACHE.closed;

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
              {rings.flatMap((degrees, n) =>
                map.ring(anchor.position, degrees).map((d, i) => <path key={`r${n}${i}`} d={d} fill="none" stroke={COLOR.cinnabar} strokeWidth={n === 0 ? 1.6 : 2.2} strokeDasharray={n === 0 ? "9 6" : "3 4"} />),
              )}
              {quakes.map((quake, i) =>
                quake.xy ? <circle key={`q${i}`} cx={quake.xy[0]} cy={quake.xy[1]} r={Math.max(1.2, 1.2 + (quake.magnitude - 4) * 0.9)} fill={COLOR.cinnabar} fillOpacity={0.55} /> : null,
              )}
              <circle cx={epicenter[0]} cy={epicenter[1]} r={16} fill="none" stroke={COLOR.cinnabar} strokeWidth={2} />
              <circle cx={epicenter[0]} cy={epicenter[1]} r={6} fill={COLOR.cinnabar} />
            </g>
            <circle cx={MAP.size / 2} cy={MAP.size / 2} r={MAP.size / 2 - 0.5} fill="none" stroke={COLOR.ink} strokeOpacity={0.5} strokeWidth={1} />
          </svg>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 52, justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Archivo Narrow", fontSize: 18, letterSpacing: 3.4, textTransform: "uppercase", color: COLOR.soft }}>
              {kicker.map((part, i) => (
                <span key={part} style={{ color: i === 0 && page.archive ? COLOR.cinnabar : COLOR.soft, marginRight: 12 }}>
                  {i === 0 ? part : `· ${part}`}
                </span>
              ))}
            </div>
            <div style={{ display: "flex", marginTop: 18, fontSize: description.title.length > 40 ? 50 : 58, lineHeight: 1.06, letterSpacing: -0.6 }}>{description.title}</div>
            {instant !== null && (
              <div style={{ display: "flex", marginTop: 22, fontFamily: "Fragment Mono", fontSize: 34, color: COLOR.ink }}>{timecode(instant)}</div>
            )}
            <div style={{ display: "flex", marginTop: instant !== null ? 10 : 22, fontFamily: "Newsreader", fontStyle: "italic", fontSize: 26, lineHeight: 1.3, color: COLOR.soft }}>{caption}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "flex-end" }}>
              <div style={{ display: "flex", flexDirection: "column", marginRight: 44 }}>
                <div style={{ display: "flex", fontSize: 56, lineHeight: 1 }}>{magnitude(anchor.magnitude)}</div>
                <div style={{ display: "flex", fontFamily: "Archivo Narrow", fontSize: 15, letterSpacing: 2.6, textTransform: "uppercase", color: COLOR.soft, marginTop: 6 }}>magnitude</div>
              </div>
              {anchor.depthKm !== null && !caption.includes(`${Math.round(anchor.depthKm)} km`) && (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <div style={{ display: "flex", fontSize: 56, lineHeight: 1 }}>{`${Math.round(anchor.depthKm)} km`}</div>
                  <div style={{ display: "flex", fontFamily: "Archivo Narrow", fontSize: 15, letterSpacing: 2.6, textTransform: "uppercase", color: COLOR.soft, marginTop: 6 }}>de profundidade</div>
                </div>
              )}
            </div>
            <div style={{ display: "flex", marginTop: 26, paddingTop: 14, borderTop: `1px solid ${COLOR.ink}`, alignItems: "baseline", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "baseline" }}>
                <span style={{ fontFamily: "Archivo Narrow", fontSize: 18, letterSpacing: 7 }}>ATLAS</span>
                <span style={{ fontStyle: "italic", fontSize: 19, color: COLOR.soft, marginLeft: 12 }}>o planeta agora</span>
              </div>
            </div>
            <div style={{ display: "flex", marginTop: 8, fontFamily: "Archivo Narrow", fontSize: 13, letterSpacing: 0.6, color: COLOR.faint }}>{notes}</div>
          </div>
        </div>
      </div>
    ),
    {
      ...SIZE,
      headers: { "cache-control": cache },
      fonts: [
        { name: "Newsreader", data: regular, weight: 400, style: "normal" },
        { name: "Newsreader", data: italic, weight: 400, style: "italic" },
        { name: "Archivo Narrow", data: label, weight: 600, style: "normal" },
        { name: "Fragment Mono", data: mono, weight: 400, style: "normal" },
      ],
    },
  );
}
