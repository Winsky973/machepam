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
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {aide && !erreur && (
        <p id={`${id}-aide`} className="text-xs text-muted">
          {aide}
        </p>
      )}
      <p id={`${id}-ere`} aria-live="polite" className="text-sm text-wouj empty:hidden">
        {erreur ?? ""}
      </p>
    </div>
  );
}

export const classeChamp =
  "h-12 w-full min-w-0 rounded-btn border border-hairline bg-canvas px-4 text-base focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink aria-invalid:border-wouj";

export const classeBoutonPrincipal =
  "flex h-12 items-center justify-center rounded-btn bg-wouj px-6 font-medium text-white transition-colors hover:bg-wouj-active active:bg-wouj-active disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
