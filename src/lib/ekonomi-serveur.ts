import { cookies, headers } from "next/headers";
import { COOKIE_EKONOMI, ekonomiActive } from "./ekonomi";

// Mode économie de données pour cette requête. Lit les cookies : à appeler
// derrière un <Suspense> ou dans une Server Action.
export async function modeEkonomi() {
  const [c, h] = await Promise.all([cookies(), headers()]);
  return ekonomiActive(c.get(COOKIE_EKONOMI)?.value, h.get("save-data")?.toLowerCase() === "on");
}
