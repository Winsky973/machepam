import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";

// Client lié à la session de l'utilisateur (cookies). Un nouveau client par requête.
export async function supabaseServeur() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Appelé depuis un Server Component (cookies en lecture seule) :
          // sans gravité, le proxy rafraîchit déjà la session à chaque requête.
        }
      },
    },
  });
}
