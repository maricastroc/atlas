import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readSheet, SHEET_ORDER } from "../../../momentos/fichas";
import { PageFrame } from "../../../momentos/Page";

type Props = { params: Promise<{ slug: string }> };

export const generateStaticParams = () => SHEET_ORDER.map((slug) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const sheet = await readSheet((await params).slug);
  return { title: sheet ? `Atlas, ${sheet.title.toLowerCase()}` : "Atlas, ficha" };
}

export default async function SheetPage({ params }: Props) {
  const sheet = await readSheet((await params).slug);
  if (!sheet) notFound();
  const index = SHEET_ORDER.indexOf(sheet.slug);
  const next = SHEET_ORDER[index + 1];
  return (
    <PageFrame crumb={<Link href="/fichas">Fichas</Link>}>
      <article className="ficha">
        <p className="kicker">
          <span>Ficha</span>
          <span>
            {index + 1} de {SHEET_ORDER.length}
          </span>
        </p>
        <h1 className="momento-title">{sheet.title}</h1>
        {sheet.blocks.map((block, i) =>
          block.kind === "heading" ? (
            <h2 key={i}>{block.text}</h2>
          ) : block.kind === "list" ? (
            <ul key={i}>
              {block.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p key={i} className={i === 0 ? "momento-lede" : undefined}>
              {block.text}
            </p>
          ),
        )}
        {next && (
          <p className="ficha-proxima">
            <Link href={`/fichas/${next}`}>Próxima ficha</Link>
          </p>
        )}
      </article>
    </PageFrame>
  );
}
