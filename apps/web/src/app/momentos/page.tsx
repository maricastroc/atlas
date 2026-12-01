import type { Metadata } from "next";
import Link from "next/link";
import { listMoments } from "../../momentos/engine";
import { Offline, PageFrame } from "../../momentos/Page";
import { KIND, NUMERALS } from "../../identity/words";
import { ago } from "../../vigilia/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Atlas, momentos" };

export default async function MomentsPage() {
  const result = await listMoments(7);
  if (!result.ok) {
    return (
      <PageFrame>
        <Offline />
      </PageFrame>
    );
  }
  const { now, moments } = result.data;
  return (
    <PageFrame crumb="Momentos">
      <section className="lista">
        <p className="kicker">
          <span>Momentos dos últimos 7 dias</span>
          <span>{moments.length} no total</span>
        </p>
        <h1 className="lista-title">O que aconteceu no planeta</h1>
        <p className="lista-lede">Tremores que se destacaram pela força, pela raridade no lugar ou pela gente que mora perto. Também sequências e enxames.</p>
        {moments.length === 0 ? (
          <p className="lista-vazia">Nenhum momento nos últimos 7 dias. Rode a detecção com pnpm engine detect.</p>
        ) : (
          <ol className="lista-itens">
            {moments.map((moment, index) => (
              <li key={moment.id}>
                <Link href={`/momentos/${encodeURIComponent(moment.id)}`} className="lista-item">
                  <span className="lista-numeral">{NUMERALS[index] ?? index + 1}</span>
                  <span className="lista-texto">
                    <span className="kicker">
                      <span>{KIND[moment.kind]}</span>
                      <span>{ago(now - moment.time)}</span>
                      <span>{moment.place}</span>
                    </span>
                    <span className="lista-nome">{moment.title}</span>
                    <span className="lista-resumo">{moment.lede}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
        <p className="lista-fichas">
          Para entender os termos, leia as <Link href="/fichas">fichas</Link>.
        </p>
      </section>
    </PageFrame>
  );
}
