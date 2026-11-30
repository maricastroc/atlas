import type { Metadata } from "next";
import Estudo from "../../estudo/Estudo";
import { didone } from "../../estudo/fonts";
import { identityFonts } from "../../identity/fonts";

export const metadata: Metadata = { title: "Atlas, estudo da Vigília" };

export default function Page() {
  return (
    <div className={`${identityFonts} ${didone.variable}`}>
      <Estudo />
    </div>
  );
}
