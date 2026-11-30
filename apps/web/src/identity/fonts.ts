import localFont from "next/font/local";

export const serif = localFont({
  variable: "--f-serif",
  src: [
    { path: "./fonts/newsreader-latin.woff2", weight: "300 600", style: "normal" },
    { path: "./fonts/newsreader-italic-latin.woff2", weight: "300 600", style: "italic" },
  ],
});

export const narrow = localFont({ variable: "--f-narrow", src: [{ path: "./fonts/archivo-narrow-latin.woff2", weight: "400 700", style: "normal" }] });

export const mono = localFont({ variable: "--f-code", src: [{ path: "./fonts/fragment-mono-latin.woff2", weight: "400", style: "normal" }] });

export const identityFonts = `${serif.variable} ${narrow.variable} ${mono.variable}`;
