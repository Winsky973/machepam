import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { TAG_ANNONCES } from "@/lib/annonces";
import { cheminAnnonce } from "@/lib/liens";
import { urlSite } from "@/lib/site";
import { supabasePublic } from "@/lib/supabase/public";

// Accueil et annonces actives (la RLS cache les autres). Refait au plus toutes
// les heures, et dès qu'une annonce est publiée ou modifiée (TAG_ANNONCES).
// Supabase renvoie 1 000 lignes au plus par requête : assez pour l'instant.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheTag(TAG_ANNONCES);
  cacheLife("hours");

  const site = urlSite();
  const accueil = { url: `${site}/`, changeFrequency: "hourly" as const, priority: 1 };

  const { data, error } = await supabasePublic()
    .from("annonces")
    .select("id,titre,cree_le")
    .eq("statut", "aktif")
    .order("cree_le", { ascending: false })
    .limit(1000);

  // Base injoignable : le sitemap reste valide, avec l'accueil seul
  if (error) {
    console.error("Sitemap : lecture des annonces impossible :", error.message);
    return [accueil];
  }

  return [
    accueil,
    ...(data ?? []).map((a) => ({
      url: `${site}${cheminAnnonce(a)}`,
      lastModified: a.cree_le,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
