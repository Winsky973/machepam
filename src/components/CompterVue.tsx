"use client";

import { useEffect } from "react";
import { cheminVue } from "@/lib/vues";

// Signale une vue de la fiche (nombre de vues montré au vendeur dans Anons
// mwen), une fois la page affichée : sendBeacon ne retarde ni la page ni les
// photos, et part même si la personne quitte aussitôt. Rien n'est envoyé par
// un navigateur piloté (tests Playwright, robots qui exécutent le JS) ; la
// route écarte en plus les robots et tout ce qui n'est pas la production.
export default function CompterVue({ id }: { id: string }) {
  useEffect(() => {
    if (navigator.webdriver || !("sendBeacon" in navigator)) return;
    navigator.sendBeacon(cheminVue(id));
  }, [id]);
  return null;
}
