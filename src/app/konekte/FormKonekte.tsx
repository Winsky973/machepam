"use client";

import { useActionState } from "react";
import { envoyerLien, type EtatKonekte } from "./actions";

export default function FormKonekte({ next }: { next: string }) {
  const [etat, action, enCours] = useActionState<EtatKonekte, FormData>(envoyerLien, null);

  if (etat?.ok) {
    return (
      <div role="status" className="rounded-card bg-surface-soft p-6 text-center">
        <p className="text-4xl" aria-hidden="true">
          📬
        </p>
        <p className="mt-3 font-semibold">Tcheke imèl ou</p>
        <p className="mt-1 break-words text-sm text-muted">{etat.message}</p>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="next" value={next} />
      <label htmlFor="email" className="text-sm font-semibold">
        Imèl ou
      </label>
      <input
        id="email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        spellCheck={false}
        required
        defaultValue={etat?.email}
        placeholder="non@gmail.com…"
        aria-invalid={etat && !etat.ok ? true : undefined}
        aria-describedby={etat && !etat.ok ? "email-ere" : undefined}
        className="h-12 rounded-btn border border-hairline px-4 text-base focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink aria-invalid:border-wouj"
      />
      <p id="email-ere" aria-live="polite" className="min-h-5 text-sm text-wouj">
        {etat && !etat.ok ? etat.message : ""}
      </p>
      <button
        type="submit"
        disabled={enCours}
        className="flex h-12 items-center justify-center rounded-btn bg-wouj font-medium text-white transition-colors hover:bg-wouj-active disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        {enCours ? "Ap voye…" : "Resevwa yon lyen pou konekte"}
      </button>
      <p className="text-center text-xs text-muted">
        Pa gen modpas. Si ou poko gen kont, n ap kreye l pou ou otomatikman.
      </p>
    </form>
  );
}
