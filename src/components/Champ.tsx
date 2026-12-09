import type { ReactNode } from "react";

// Champ de formulaire : libellé cliquable, aide, erreur annoncée aux lecteurs d'écran.
export default function Champ({
  id,
  label,
  aide,
  erreur,
  children,
}: {
  id: string;
  label: string;
  aide?: string;
  erreur?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] font-semibold">
        {label}
      </label>
      {children}
      {aide && !erreur && (
        <p id={`${id}-aide`} className="text-[13px] text-muted">
          {aide}
        </p>
      )}
      <p id={`${id}-ere`} aria-live="polite" className="text-sm text-wouj empty:hidden">
        {erreur ?? ""}
      </p>
    </div>
  );
}

// Classes partagées, d'après la maquette (docs/maquette/). Hauteur 48 px,
// rayon 12 px, texte 16 px ; focus visible au clavier.
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

export const classeChamp =
  "h-12 w-full min-w-0 rounded-btn border border-champ bg-canvas px-4 text-base placeholder:text-muted focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink aria-invalid:border-wouj";

// Action principale : la seule en wouj sur un écran
export const classeBoutonPrincipal = `flex h-12 items-center justify-center rounded-btn bg-wouj px-6 font-semibold text-white transition-colors hover:bg-wouj-active active:bg-wouj-active disabled:cursor-not-allowed disabled:opacity-70 ${focus}`;

// Action secondaire : fond blanc, bordure encre
export const classeBoutonSecondaire = `flex h-12 items-center justify-center rounded-btn border border-ink bg-canvas px-6 font-semibold text-ink transition-colors hover:bg-surface-strong active:bg-surface-strong disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;

// Action discrète : texte souligné (Chanje imèl la, Voye yon lòt kòd…)
export const classeBoutonTexte = `inline-flex min-h-11 items-center gap-1.5 rounded-btn px-1 font-semibold text-ink underline underline-offset-4 hover:text-body ${focus}`;
