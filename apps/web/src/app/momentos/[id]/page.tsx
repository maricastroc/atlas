import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readMoment } from "../../../momentos/engine";
import { readSheets } from "../../../momentos/fichas";
import { BasisMark } from "../../../identity/BasisMark";
import { Offline, PageFrame } from "../../../momentos/Page";
import { BASIS, KIND, STAGE } from "../../../identity/words";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await readMoment(decodeURIComponent((await params).id));
  return { title: result.ok ? `Atlas, ${result.data.description.title}` : "Atlas, momento" };
}

const SOURCE = { usgs: "USGS", emsc: "EMSC" } as const;

export default async function MomentPage({ params }: Props) {
  const id = decodeURIComponent((await params).id);
  const [result, sheets] = await Promise.all([readMoment(id), readSheets()]);
  if (!result.ok && result.reason === "missing") notFound();
  if (!result.ok) {
    return (
      <PageFrame>
        <Offline />
      </PageFrame>
    );
  }
  const { moment, description } = result.data;
  const related = sheets.filter((sheet) => description.sheets.includes(sheet.slug));
  const bases = [...new Set(description.facts.map((fact) => fact.basis))];
  const groups = new Map<string, { basis: (typeof description.facts)[number]["basis"]; labels: string[] }>();
  for (const fact of description.facts) {
    if (!fact.detail || !fact.label) continue;
    const group = groups.get(fact.detail);
    if (group) {
      if (!group.labels.includes(fact.label)) group.labels.push(fact.label);
    } else groups.set(fact.detail, { basis: fact.basis, labels: [fact.label] });
  }
  const notes = [...groups].map(([detail, group]) => ({ detail, basis: group.basis, title: group.labels.join(", ") }));
  return (
    <PageFrame crumb={<Link href="/momentos">Momentos</Link>}>
      <article className="momento">
        <p className="kicker">
          <span>{KIND[moment.kind]}</span>
          <span>{STAGE[moment.stage]}</span>
          <span>{description.place}</span>
        </p>
        <h1 className="momento-title">{description.title}</h1>
        <p className="momento-lede">{description.lede}</p>
        <p className="momento-globo">
          <Link href={`/?momento=${encodeURIComponent(moment.id)}`}>Ver no globo</Link>
        </p>
        <dl className="momento-numeros">
          {description.highlights.map((fact) => (
            <div key={fact.id}>
              <dt>{fact.display}</dt>
              <dd>
                <BasisMark hidden basis={fact.basis} />
                {fact.label}
              </dd>
            </div>
          ))}
        </dl>
        <div className="momento-corpo">
          {description.paragraphs.map((paragraph) => (
            <p key={paragraph.text}>
              <span className="momento-bases" aria-label={paragraph.bases.map((basis) => BASIS[basis]).join(", ")}>
                {paragraph.bases.map((basis) => (
                  <BasisMark hidden key={basis} basis={basis} />
                ))}
              </span>
              {paragraph.text}
            </p>
          ))}
        </div>
        <section className="momento-bloco">
          <h2>De onde vem cada coisa</h2>
          <p className="basis-legend">
            {bases.map((basis) => (
              <span key={basis}>
                <BasisMark hidden basis={basis} />
                {BASIS[basis]}
              </span>
            ))}
          </p>
          <ul className="momento-notas">
            {notes.map((note) => (
              <li key={note.detail}>
                <BasisMark hidden basis={note.basis} />
                <span>
                  <b>{note.title.charAt(0).toUpperCase() + note.title.slice(1)}.</b> {note.detail}
                </span>
              </li>
            ))}
          </ul>
          <p className="momento-fontes">Fontes do registro: {description.sources.map((source) => SOURCE[source]).join(" e ")}.</p>
        </section>
        <section className="momento-bloco">
          <h2>Para entender</h2>
          <ul className="momento-fichas">
            {related.map((sheet) => (
              <li key={sheet.slug}>
                <Link href={`/fichas/${sheet.slug}`}>
                  <b>{sheet.title}</b>
                  <span>{sheet.summary}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </article>
    </PageFrame>
  );
}
