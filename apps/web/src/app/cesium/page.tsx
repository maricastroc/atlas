import type { Metadata } from "next";
import Atlas from "../../atlas/Atlas";

export const metadata: Metadata = { title: "Atlas, comparação com Cesium" };

export default function Page() {
  return <Atlas engine="cesium" />;
}
