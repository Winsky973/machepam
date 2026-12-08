import type { MetadataRoute } from "next";
import { LANGUES, lienLangue } from "@/lib/langues";
import { urlSite } from "@/lib/site";

const PRIVES = ["/anons-mwen", "/pwofil", "/favori", "/moderasyon", "/mete-anons", "/konekte", "/kontak/", "/auth/"];

// Les moteurs de recherche lisent les annonces publiques, jamais les pages de compte
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Dans chaque langue : /favori, /fr/favori, /en/favori…
      disallow: LANGUES.flatMap((langue) => PRIVES.map((chemin) => lienLangue(langue, chemin))),
    },
    sitemap: `${urlSite()}/sitemap.xml`,
  };
}
