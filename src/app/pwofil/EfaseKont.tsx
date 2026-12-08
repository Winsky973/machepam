"use client";

import { useActionState, useState } from "react";
import { MOT_CONFIRMATION, confirmationValide } from "@/lib/validation/compte";
import { classeChamp } from "@/components/Champ";
import type { Messages } from "@/messages/ht";
import { remplir } from "@/messages/remplir";
import { supprimerCompte, type EtatSuppression } from "./actions";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

// Zone de suppression du compte, repliée par défaut (<details>) pour éviter
// un geste malheureux ; il faut encore taper le mot de confirmation.
export default function EfaseKont({ t }: { t: Messages["profile"]["deleteAccount"] }) {
  const [etat, action, enCours] = useActionState<EtatSuppression, FormData>(supprimerCompte, null);
  const [saisie, setSaisie] = useState("");

  return (
    <details className="group mt-12 rounded-card border border-hairline">
      <summary
        className={`flex h-12 cursor-pointer list-none items-center justify-between rounded-card px-4 font-semibold ${focus}`}
      >
        {t.title}
        <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <form action={action} className="flex flex-col gap-3 border-t border-hairline p-4" noValidate>
        <p className="text-pretty text-sm text-body">
          {t.warning}
        </p>
        <label htmlFor="konfimasyon" className="text-sm font-semibold">
          {remplir(t.confirmLabel, { mot: MOT_CONFIRMATION })}
        </label>
        <input
          id="konfimasyon"
          name="konfimasyon"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          aria-invalid={etat ? true : undefined}
          aria-describedby="konfimasyon-ere"
          className={classeChamp}
        />
        <p id="konfimasyon-ere" aria-live="polite" className="min-h-5 text-sm text-wouj">
          {etat?.message ?? ""}
        </p>
        <button
          type="submit"
          disabled={enCours || !confirmationValide(saisie)}
          className={`flex h-12 items-center justify-center rounded-btn border border-wouj px-6 font-medium text-wouj transition-colors hover:bg-wouj hover:text-white disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-wouj ${focus}`}
        >
          {enCours ? t.deleting : t.submit}
        </button>
      </form>
    </details>
  );
}
