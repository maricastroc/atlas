import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const sans = localFont({ variable: "--font-sans", src: [{ path: "./fonts/ibm-plex-sans-latin.woff2", weight: "400 600" }] });
const condensed = localFont({
  variable: "--font-display",
  src: [
    { path: "./fonts/ibm-plex-sans-condensed-500-latin.woff2", weight: "500" },
    { path: "./fonts/ibm-plex-sans-condensed-600-latin.woff2", weight: "600" },
  ],
});
const mono = localFont({
  variable: "--font-mono",
  src: [
    { path: "./fonts/ibm-plex-mono-400-latin.woff2", weight: "400" },
    { path: "./fonts/ibm-plex-mono-500-latin.woff2", weight: "500" },
  ],
});

export const metadata: Metadata = {
  title: "Atlas, o planeta agora",
  description: "Um globo que mostra o planeta agora: dia e noite, luzes das cidades, a Estação Espacial e os terremotos das últimas 24 horas.",
};

export const viewport: Viewport = {
  themeColor: "#02050a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${sans.variable} ${condensed.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
