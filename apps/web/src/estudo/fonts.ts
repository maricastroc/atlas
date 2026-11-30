import localFont from "next/font/local";

export const didone = localFont({
  variable: "--f-didone",
  src: [
    { path: "./fonts/bodoni-moda-latin.woff2", weight: "400 600", style: "normal" },
    { path: "./fonts/bodoni-moda-italic-latin.woff2", weight: "400 600", style: "italic" },
  ],
});
