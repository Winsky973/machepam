import type { MetadataRoute } from "next";
import { messages } from "@/lib/i18n";
import { estLangue, LANGUE_DEFAUT, LANGUES, lienLangue } from "@/lib/langues";

// Manifeste de l'application, un par langue (/ht/manifest.webmanifest,
// /fr/…, /en/…) : nom, description et page de départ dans la langue de la page
// d'où on l'installe. Généré une fois au build.
export function generateStaticParams() {
  return LANGUES.map((langue) => ({ langue }));
}

export async function GET(_: Request, { params }: RouteContext<"/[langue]/manifest.webmanifest">) {
  const brute = (await params).langue;
  const langue = estLangue(brute) ? brute : LANGUE_DEFAUT;
  const t = messages(langue);
  const manifeste: MetadataRoute.Manifest = {
    // Même application quelle que soit la langue d'installation
    id: "/",
    name: t.site.title,
    short_name: "MachePam",
    description: t.site.description,
    lang: langue,
    start_url: lienLangue(langue, "/"),
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icones/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icones/masque-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Appui long sur l'icône
    shortcuts: [
      { name: t.header.publish, url: lienLangue(langue, "/mete-anons") },
      { name: t.header.favorites, url: lienLangue(langue, "/favori") },
    ],
  };
  return new Response(JSON.stringify(manifeste), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}
