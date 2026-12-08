import type { NextRequest } from "next/server";
import { lienWhatsApp } from "@/lib/format";
import { messages } from "@/lib/i18n";
import { estLangue, LANGUE_DEFAUT, lienLangue } from "@/lib/langues";
import { cheminApresErreur, cheminConnexion, estIdAnnonce } from "@/lib/kontak";
import { supabaseServeur } from "@/lib/supabase/server";

// « Kontakte sou WhatsApp » : le numéro du vendeur n'est jamais dans la page.
// Ce Route Handler demande le numéro à la fonction SQL contact_vendeur (avec la
// session de l'acheteur : connexion exigée, 30 contacts par heure, journal),
// puis redirige vers wa.me. Il lit les cookies : il s'exécute à chaque requête.
// Le message prérempli est dans la langue de l'acheteur (/fr/kontak/… → français).

const ENTETES = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};

function rediriger(url: string | URL) {
  return new Response(null, { status: 302, headers: { ...ENTETES, Location: url.toString() } });
}

export async function GET(request: NextRequest, { params }: RouteContext<"/[langue]/kontak/[id]">) {
  const { id, langue: brute } = await params;
  const langue = estLangue(brute) ? brute : LANGUE_DEFAUT;
  const ici = (chemin: string) => new URL(lienLangue(langue, chemin), request.url);

  if (!estIdAnnonce(id)) return rediriger(ici("/"));

  const supabase = await supabaseServeur();
  const { data: session } = await supabase.auth.getClaims();
  if (!session?.claims?.sub) return rediriger(ici(cheminConnexion(id)));

  const { data, error } = await supabase.rpc("contact_vendeur", { p_annonce: id }).maybeSingle<{
    whatsapp: string;
    titre: string;
  }>();

  if (error || !data) return rediriger(ici(cheminApresErreur(id, error?.code)));

  return rediriger(lienWhatsApp(data.whatsapp, data.titre, messages(langue).whatsapp.message));
}
