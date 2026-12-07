// Adresse publique du site, pour les liens absolus (aperçus WhatsApp, sitemap,
// robots.txt). NEXT_PUBLIC_SITE_URL si elle est réglée (domaine définitif),
// sinon le domaine de production que Vercel fournit lui-même.
export function urlSite() {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const brute = process.env.NEXT_PUBLIC_SITE_URL || (vercel ? `https://${vercel}` : "http://localhost:3000");
  return brute.replace(/\/+$/, "");
}

// Valeurs communes des aperçus (une page qui définit openGraph remplace tout
// celui du layout : elle les reprend d'ici)
export const OPEN_GRAPH = { siteName: "MachePam", locale: "ht_HT", type: "website" } as const;
