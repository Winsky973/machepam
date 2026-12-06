import { createClient } from "@supabase/supabase-js";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";

// Client sans session (aucun cookie) : pour les lectures publiques mises en cache
// ("use cache"), qui ne doivent dépendre d'aucun utilisateur.
export function supabasePublic() {
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
