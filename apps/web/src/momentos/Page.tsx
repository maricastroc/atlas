import Link from "next/link";
import type { ReactNode } from "react";
import "../identity/tokens.css";
import { identityFonts } from "../identity/fonts";
import "./pagina.css";

export function PageFrame({ children, crumb }: { children: ReactNode; crumb?: ReactNode }) {
  return (
    <div className={identityFonts}>
      <main className="pagina" data-atlas-theme="prancha">
        <header className="pagina-head">
          <Link href="/momentos" className="pagina-mark">
            Atlas
          </Link>
          <span className="pagina-sub">o planeta agora</span>
          {crumb && <span className="pagina-crumb">{crumb}</span>}
        </header>
        {children}
        <footer className="pagina-foot">
          Terremotos do USGS e do EMSC. Cidades do GeoNames (CC BY 4.0). Mares e países do Natural Earth. Placas do modelo PB2002, de Peter Bird, convertido por Hugo Ahlenius e Nordpil (ODC-BY).
        </footer>
      </main>
    </div>
  );
}

export function Offline() {
  return (
    <section className="pagina-aviso">
      <h1>O motor não está respondendo</h1>
      <p>As páginas de momentos leem o motor do Atlas. Para ver os momentos, deixe o motor rodando:</p>
      <pre>pnpm engine serve</pre>
    </section>
  );
}

export function BasisMark({ basis }: { basis: "observed" | "calculated" | "approximate" }) {
  return <i className={`basis basis-${basis}`} aria-hidden />;
}
