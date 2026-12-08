import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { cheminSur } from "@/lib/auth";
import { estLangue, LANGUE_DEFAUT, lienLangue } from "@/lib/langues";
import { supabaseServeur } from "@/lib/supabase/server";

// Arrivée depuis le lien magique de l'email : ouvre la session puis renvoie
// l'utilisateur, dans la langue de l'adresse (/fr/auth/callback → /fr/…).
export async function GET(request: NextRequest, { params }: RouteContext<"/[langue]/auth/callback">) {
  const brute = (await params).langue;
  const langue = estLangue(brute) ? brute : LANGUE_DEFAUT;
  const { searchParams, origin } = new URL(request.url);
  const next = cheminSur(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await supabaseServeur();
  let ok = false;

  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }

  return NextResponse.redirect(
    ok
      ? `${origin}${lienLangue(langue, next)}`
      : `${origin}${lienLangue(langue, "/konekte")}?ere=lyen&next=${encodeURIComponent(next)}`,
  );
}
