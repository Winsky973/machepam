"use server";

import { headers } from "next/headers";
import { cheminSur } from "@/lib/auth";
import { supabaseServeur } from "@/lib/supabase/server";

export type EtatKonekte = { ok: boolean; message: string; email?: string } | null;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function envoyerLien(_: EtatKonekte, form: FormData): Promise<EtatKonekte> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const next = cheminSur(String(form.get("next") ?? ""));

  if (!EMAIL.test(email)) {
    return { ok: false, message: "Imèl sa a pa bon. Egzanp : non@gmail.com", email };
  }

  const h = await headers();
  const origine =
    h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  const supabase = await supabaseServeur();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origine}/auth/callback?next=${encodeURIComponent(next)}` },
  });

  if (error) {
    const tropDeDemandes = error.status === 429 || /rate limit/i.test(error.message);
    return {
      ok: false,
      email,
      message: tropDeDemandes
        ? "Twòp demann. Tann kèk minit epi eseye ankò."
        : "Nou pa rive voye imèl la. Verifye adrès la epi eseye ankò.",
    };
  }

  return {
    ok: true,
    email,
    message: `Nou voye yon lyen nan ${email}. Louvri imèl la sou menm aparèy sa a epi klike sou lyen an.`,
  };
}
