import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";

// Client navigateur (utilisé pour envoyer les photos directement à Supabase Storage).
export function supabaseNavigateur() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_KEY);
}
