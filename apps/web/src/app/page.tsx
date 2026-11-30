import Atlas from "../atlas/Atlas";
import { identityFonts } from "../identity/fonts";
import Vigilia from "../vigilia/Vigilia";

const LEGACY = ["bench", "shot", "hud", "carga", "look", "debug"];

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  if (LEGACY.some((key) => key in params)) return <Atlas engine="maplibre" />;
  const momento = typeof params.momento === "string" ? params.momento : null;
  return (
    <div className={identityFonts}>
      <Vigilia initialMoment={momento} />
    </div>
  );
}
