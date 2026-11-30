import type { Metadata } from "next";
import Link from "next/link";
import { readSheets } from "../../momentos/fichas";
import { PageFrame } from "../../momentos/Page";

export const metadata: Metadata = { title: "Atlas, fichas" };

export default async function SheetsPage() {
  const sheets = await readSheets();
  return (
    <PageFrame crumb="Fichas">
      <section className="lista">
        <p className="kicker">
          <span>Fichas</span>
          <span>Terremotos</span>
        </p>
        <h1 className="lista-title">Para entender os terremotos</h1>
        <ul className="momento-fichas">
          {sheets.map((sheet) => (
            <li key={sheet.slug}>
              <Link href={`/fichas/${sheet.slug}`}>
                <b>{sheet.title}</b>
                <span>{sheet.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </PageFrame>
  );
}
