"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cheminSur } from "@/lib/auth";
import { contexteAction } from "@/lib/i18n";
import { supabaseServeur } from "@/lib/supabase/server";
import { schemaCode, schemaEmail } from "@/lib/validation/konekte";

// Connexion en deux étapes : 1. l'email reçoit un code à 6 chiffres (et un lien,
// en secours) ; 2. le code ouvre la session ici, sur le même appareil.
// next : page où revenir, sans préfixe de langue.

export type EtatEmail = { ok: boolean; message: string; email: string; envoyeLe?: number } | null;
export type EtatCode = { message: string } | null;

function tropDeDemandes(e: { status?: number; message: string }) {
  return e.status === 429 || /rate limit|security purposes/i.test(e.message);
}

export async function envoyerCode(_: EtatEmail, form: FormData): Promise<EtatEmail> {
  const saisie = String(form.get("email") ?? "");
  const next = cheminSur(String(form.get("next") ?? ""));
  const { t, lien } = await contexteAction();
  const email = schemaEmail.safeParse(saisie);
  if (!email.success) return { ok: false, email: saisie.trim(), message: t.validation.email };

  const h = await headers();
  const origine = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  const supabase = await supabaseServeur();

  // Limite : 5 codes par heure pour un même email depuis une même IP
  // (fonction SQL demander_code, migration 20261207000000_demandes_code.sql)
  const ip = (h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "").trim();
  const { error: limite } = await supabase.rpc("demander_code", { p_email: email.data, p_ip: ip });
  if (limite?.code === "MP005") {
    return {
      ok: false,
      email: email.data,
      message: t.signIn.errors.tooManyCodes,
    };
  }
  // Autre panne du compteur : on n'empêche pas la connexion, les limites de
  // Supabase Auth (60 s par adresse, plafond horaire) protègent encore.
  if (limite) console.error("demander_code", limite.code, limite.message);

  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: `${origine}${lien("/auth/callback")}?next=${encodeURIComponent(next)}` },
  });

  if (error) {
    return {
      ok: false,
      email: email.data,
      message: tropDeDemandes(error)
        ? t.signIn.errors.tooManyRequests
        : t.signIn.errors.sendFailed,
    };
  }
  return { ok: true, email: email.data, message: "", envoyeLe: Date.now() };
}

export async function verifierCode(_: EtatCode, form: FormData): Promise<EtatCode> {
  const email = schemaEmail.safeParse(String(form.get("email") ?? ""));
  const code = schemaCode.safeParse(String(form.get("kod") ?? ""));
  const next = cheminSur(String(form.get("next") ?? ""));
  const { t, lien } = await contexteAction();
  if (!email.success) return { message: t.signIn.errors.changeEmail };
  if (!code.success) return { message: t.validation.code };

  const supabase = await supabaseServeur();
  const { error } = await supabase.auth.verifyOtp({ email: email.data, token: code.data, type: "email" });
  if (error) {
    return {
      message: tropDeDemandes(error)
        ? t.signIn.errors.tooManyAttempts
        : t.signIn.errors.badCode,
    };
  }
  redirect(lien(next));
}
