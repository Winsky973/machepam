import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { LANGUE_DEFAUT, lienLangue, separerLangue } from "@/lib/langues";

const PAGES_PRIVEES = ["/mete-anons", "/anons-mwen", "/pwofil", "/favori", "/moderasyon"];

// 1. Langue : toutes les pages vivent sous app/[langue]/. Le kreyòl reste sans
//    préfixe : /favori est réécrit en /ht/favori (l'adresse affichée ne change
//    pas), /ht/favori renvoie vers /favori. /fr/… et /en/… passent tels quels.
//    L'en-tête x-langue donne la langue aux Server Actions (src/lib/i18n.ts).
// 2. Session Supabase rafraîchie avant chaque page (jetons à usage unique),
//    cookies mis à jour réécrits sur la réponse.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const { langue, chemin } = separerLangue(pathname);
  const prefixeExplicite = chemin !== pathname;

  // Adresse kreyòl avec préfixe → adresse courte. Sauf les images d'aperçu,
  // dont Next.js écrit lui-même l'adresse en /ht/… dans les balises og:image.
  if (prefixeExplicite && langue === LANGUE_DEFAUT && !chemin.includes("/opengraph-image")) {
    const url = request.nextUrl.clone();
    url.pathname = chemin;
    return NextResponse.redirect(url, 308);
  }

  const entetes = new Headers(request.headers);
  entetes.set("x-langue", langue);
  const cible = request.nextUrl.clone();
  if (!prefixeExplicite) cible.pathname = `/${LANGUE_DEFAUT}${pathname === "/" ? "" : pathname}`;
  const suivre = () =>
    prefixeExplicite
      ? NextResponse.next({ request: { headers: entetes } })
      : NextResponse.rewrite(cible, { request: { headers: entetes } });

  let response = suivre();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          // Les pages de cette requête doivent lire les cookies rafraîchis
          entetes.set("cookie", request.headers.get("cookie") ?? "");
          response = suivre();
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // Une réponse qui pose des cookies de session ne doit pas être mise en cache par un CDN
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Ne rien mettre entre la création du client et cet appel.
  const { data } = await supabase.auth.getClaims();

  // Vérification rapide : pages réservées → connexion, dans la même langue.
  // (La vraie protection reste côté serveur et dans les règles RLS de la base.)
  const prive = PAGES_PRIVEES.some((p) => chemin.startsWith(p));
  if (prive && !data?.claims?.sub) {
    const url = request.nextUrl.clone();
    url.pathname = lienLangue(langue, "/konekte");
    // ?next= garde le chemin sans préfixe : la page de connexion le remet dans sa langue
    url.search = `?next=${encodeURIComponent(chemin)}`;
    const redirection = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirection.cookies.set(c));
    return redirection;
  }

  return response;
}

export const config = {
  matcher: [
    // Tout sauf les fichiers de Next.js et ceux qui ont une extension (public/,
    // robots.txt, sitemap.xml, favicon.ico) : ils ne passent pas par [langue].
    // Les images d'aperçu (opengraph-image, sans extension) passent.
    "/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
