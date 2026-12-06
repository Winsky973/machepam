"use server";

import { redirect } from "next/navigation";
import { supabaseServeur } from "@/lib/supabase/server";

export async function dekonekte() {
  const supabase = await supabaseServeur();
  await supabase.auth.signOut();
  redirect("/");
}
