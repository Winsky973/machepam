"use client";

import { useTransition } from "react";
import { supprimerAnnonce } from "./actions";

// Action destructive : confirmation obligatoire avant suppression.
export default function BoutonSupprimer({ id, titre, className }: { id: string; titre: string; className?: string }) {
  const [enCours, demarrer] = useTransition();
  return (
    <button
      type="button"
      disabled={enCours}
      onClick={() => {
        if (window.confirm(`Efase anons “${titre}” nèt ? Ou pa ka retounen dèyè.`)) {
          demarrer(() => supprimerAnnonce(id));
        }
      }}
      className={`${
        className ??
        "flex h-11 items-center rounded-btn px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-wouj"
      } text-wouj! hover:bg-wouj/10 disabled:opacity-60`}
    >
      {enCours ? "Ap efase…" : "Efase"}
    </button>
  );
}
