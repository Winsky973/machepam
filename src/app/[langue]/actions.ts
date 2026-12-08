"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { COOKIE_EKONOMI } from "@/lib/ekonomi";

// Interrupteur « Ekonomize done » du pied de page. Liée côté serveur :
// choisirEkonomi.bind(null, active). Le choix vaut un an, sur cet appareil ;
// il passe avant le réglage du téléphone (Save-Data). Cookie lisible par le
// navigateur : components/Lien le lit pour couper le préchargement.
export async function choisirEkonomi(active: boolean) {
  (await cookies()).set(COOKIE_EKONOMI, active ? "1" : "0", {
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  refresh();
}
