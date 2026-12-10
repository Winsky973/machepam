import type { NextRequest } from "next/server";
import { estIdAnnonce } from "@/lib/kontak";
import { supabaseServeur } from "@/lib/supabase/server";
import { vueAcceptee } from "@/lib/vues";

// Vue d'une fiche, envoyée par components/CompterVue. La fonction SQL
// compter_vue garde une vue par visiteur et par jour, sans le vendeur ; elle
// lit la session (le vendeur chez lui ne compte pas) et reçoit l'IP, dont elle
// ne garde qu'une empreinte. Réponse toujours vide : rien n'est dit à l'appelant.

const vide = () =>
  new Response(null, {
    status: 204,
    headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" },
  });

export async function POST(request: NextRequest, { params }: RouteContext<"/[langue]/vizit/[id]">) {
  const { id } = await params;
  const h = request.headers;
  const acceptee = vueAcceptee({
    environnement: process.env.VERCEL_ENV,
    agent: h.get("user-agent"),
    site: h.get("sec-fetch-site"),
  });
  if (!acceptee || !estIdAnnonce(id)) return vide();

  const ip = (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "").trim();
  const supabase = await supabaseServeur();
  const { error } = await supabase.rpc("compter_vue", { p_annonce: id, p_ip: ip });
  if (error) console.error("compter_vue", error.code, error.message);
  return vide();
}
