import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PAGES_PRIVEES = ["/mete-anons", "/anons-mwen", "/pwofil", "/favori", "/moderasyon"];

// Rafraîchit la session Supabase avant chaque page (jetons à usage unique),
// et réécrit les cookies mis à jour sur la réponse.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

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
          response = NextResponse.next({ request });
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

  // Vérification rapide : pages réservées → connexion. (La vraie protection reste
  // côté serveur et dans les règles RLS de la base.)
  const prive = PAGES_PRIVEES.some((p) => request.nextUrl.pathname.startsWith(p));
  if (prive && !data?.claims?.sub) {
    const url = request.nextUrl.clone();
    url.pathname = "/konekte";
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    const redirection = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirection.cookies.set(c));
    return redirection;
  }

  return response;
}

export const config = {
  matcher: [
    // Tout sauf les fichiers statiques, les images et les fichiers pour les robots
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|opengraph-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
