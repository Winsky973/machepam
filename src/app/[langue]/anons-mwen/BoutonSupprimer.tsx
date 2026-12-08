"use client";

import { useTransition } from "react";
import { remplir } from "@/messages/remplir";
import { supprimerAnnonce } from "./actions";

// Action destructive : confirmation obligatoire avant suppression.
export default function BoutonSupprimer({
  id,
  titre,
  className,
  t,
}: {
  id: string;
  titre: string;
  className?: string;
  t: { confirm: string; deleting: string; delete: string };
}) {
  const [enCours, demarrer] = useTransition();
  return (
    <button
      type="button"
      disabled={enCours}
      onClick={() => {
        if (window.confirm(remplir(t.confirm, { titre }))) {
          demarrer(() => supprimerAnnonce(id));
        }
      }}
      className={`${
        className ??
        "flex h-11 items-center rounded-btn px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-wouj"
      } text-wouj! hover:bg-wouj/10 disabled:opacity-60`}
    >
      {enCours ? t.deleting : t.delete}
    </button>
  );
}
