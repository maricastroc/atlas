import type { Metadata } from "next";
import { headers } from "next/headers";
import { cache } from "react";
import type { MomentPage } from "@atlas/domain";
import Atlas from "../atlas/Atlas";
import { identityFonts } from "../identity/fonts";
import { KIND } from "../identity/words";
import Vigilia, { type FirstCard } from "../vigilia/Vigilia";

const LEGACY = ["bench", "shot", "hud", "carga", "look", "debug"];
const ENGINE_URL = process.env.ENGINE_URL ?? "http://127.0.0.1:4310";
const KEY = process.env.ENGINE_SECRET ? { "x-atlas-key": process.env.ENGINE_SECRET } : undefined;
const SITE = { title: "Atlas, o planeta agora", description: "Um globo que mostra o planeta agora, encontra sozinho os terremotos que merecem atenção e reconstitui cada um." };

type Params = Promise<Record<string, string | string[] | undefined>>;

const readPage = cache(async (id: string): Promise<MomentPage | null> => {
  try {
    const response = await fetch(`${ENGINE_URL}/moments/${encodeURIComponent(id)}`, { cache: "no-store", headers: KEY, signal: AbortSignal.timeout(8000) });
    return response.ok ? ((await response.json()) as MomentPage) : null;
  } catch {
    return null;
  }
});

const dateLabel = (time: number, timeZone: string) =>
  new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric", timeZone }).format(time).replace(/\./g, "").replace(/ de /g, " ");

function firstCard(page: MomentPage): FirstCard {
  const kicker = [page.archive ? "Arquivo" : null, KIND[page.moment.kind], dateLabel(page.moment.anchor.time, page.description.timeZone), page.description.country ?? null].filter((part): part is string => Boolean(part));
  return { id: page.moment.id, kicker, title: page.description.title, lede: page.description.lede, highlights: page.description.highlights };
}

export async function generateMetadata({ searchParams }: { searchParams: Params }): Promise<Metadata> {
  const params = await searchParams;
  const head = await headers();
  const base = new URL(`${head.get("x-forwarded-proto") ?? "http"}://${head.get("host") ?? "localhost:3000"}`);
  const momento = typeof params.momento === "string" ? params.momento : null;
  const instante = typeof params.instante === "string" && Number.isFinite(Number(params.instante)) ? Math.round(Number(params.instante)) : null;
  if (!momento) {
    const cover = { url: "/imagem/atlas", width: 1200, height: 630, alt: "Os terremotos de magnitude 8 ou mais desde 1900 num hemisfério do globo" };
    return {
      metadataBase: base,
      title: SITE.title,
      description: SITE.description,
      openGraph: { title: SITE.title, description: SITE.description, siteName: "Atlas", type: "website", locale: "pt_BR", images: [cover] },
      twitter: { card: "summary_large_image", title: SITE.title, description: SITE.description, images: [cover.url] },
    };
  }
  const page = await readPage(momento);
  if (!page) return { metadataBase: base, title: SITE.title, description: SITE.description };
  const title = `${page.description.title} · Atlas`;
  const description = page.description.lede;
  const image = { url: `/imagem/${encodeURIComponent(momento)}${instante === null ? "" : `?instante=${instante}`}`, width: 1200, height: 630, alt: page.description.title };
  return {
    metadataBase: base,
    title,
    description,
    openGraph: { title, description, siteName: "Atlas", type: "article", locale: "pt_BR", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function Page({ searchParams }: { searchParams: Params }) {
  const params = await searchParams;
  if (LEGACY.some((key) => key in params)) return <Atlas engine="maplibre" />;
  const momento = typeof params.momento === "string" ? params.momento : null;
  const page = momento ? await readPage(momento) : null;
  return (
    <div className={identityFonts}>
      <Vigilia initialMoment={momento} firstCard={page ? firstCard(page) : null} />
    </div>
  );
}
