import type { MetadataRoute } from "next";
import { urlSite } from "@/lib/site";

// Les moteurs de recherche lisent les annonces publiques, jamais les pages de compte
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/anons-mwen", "/pwofil", "/favori", "/moderasyon", "/mete-anons", "/konekte", "/kontak/", "/auth/"],
    },
    sitemap: `${urlSite()}/sitemap.xml`,
  };
}
