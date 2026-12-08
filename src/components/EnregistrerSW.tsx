"use client";

import { useEffect } from "react";

// Installe le service worker (public/sw.js, voir scripts/service-worker.js) une
// fois la page chargée et le téléphone au repos : il ne dispute pas la bande
// passante à la page ni aux photos. En production seulement.
export default function EnregistrerSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    const enregistrer = () => {
      minuterie = setTimeout(() => {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      }, 2000);
    };
    if (document.readyState === "complete") enregistrer();
    else window.addEventListener("load", enregistrer, { once: true });
    return () => {
      window.removeEventListener("load", enregistrer);
      clearTimeout(minuterie);
    };
  }, []);
  return null;
}
