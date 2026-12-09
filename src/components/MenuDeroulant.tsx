"use client";

import { type ReactNode, useEffect, useRef } from "react";

// Menu qui s'ouvre sous un bouton : un <details>, donc utilisable sans
// JavaScript. Le script ne fait que le refermer : après un choix (l'en-tête
// reste affiché d'une page à l'autre), au toucher ailleurs et avec Échap.
export default function MenuDeroulant({
  bouton,
  libelle,
  classeBouton,
  children,
}: {
  bouton: ReactNode;
  libelle: string;
  classeBouton: string;
  children: ReactNode;
}) {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const fermer = (e: Event) => {
      const details = menu.current;
      if (!details?.open) return;
      if (e instanceof KeyboardEvent) {
        if (e.key !== "Escape") return;
        details.open = false;
        details.querySelector("summary")?.focus();
      } else if (!details.contains(e.target as Node)) {
        details.open = false;
      }
    };
    document.addEventListener("click", fermer);
    document.addEventListener("keydown", fermer);
    return () => {
      document.removeEventListener("click", fermer);
      document.removeEventListener("keydown", fermer);
    };
  }, []);

  return (
    <details ref={menu} className="relative">
      <summary aria-label={libelle} className={`list-none [&::-webkit-details-marker]:hidden ${classeBouton}`}>
        {bouton}
      </summary>
      <div
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a, button") && menu.current) menu.current.open = false;
        }}
        className="absolute right-0 z-30 mt-2 flex w-56 flex-col rounded-card border border-hairline bg-canvas p-1 shadow-float"
      >
        {children}
      </div>
    </details>
  );
}
