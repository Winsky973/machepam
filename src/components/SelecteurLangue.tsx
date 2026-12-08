"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { LANGUES, lienLangue, NOMS_LANGUES, separerLangue, type Langue } from "@/lib/langues";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

type Props = { langue: Langue; libelle: string };

// Pied de page : la même page dans une autre langue. Liens ordinaires (la page
// se recharge dans la nouvelle langue) ; chaque nom est écrit dans sa langue.
// L'adresse de la page n'est connue qu'à la requête pour les pages dynamiques :
// en attendant, les liens mènent à l'accueil de chaque langue.
export default function SelecteurLangue(props: Props) {
  return (
    <Suspense fallback={<Liens {...props} chemin="/" />}>
      <LiensPageCourante {...props} />
    </Suspense>
  );
}

function LiensPageCourante(props: Props) {
  // Sans préfixe : les pages kreyòl prérendues voient /ht/…, le navigateur /…
  const { chemin } = separerLangue(usePathname());
  return <Liens {...props} chemin={chemin} />;
}

function Liens({ langue, libelle, chemin }: Props & { chemin: string }) {
  return (
    <nav aria-label={libelle}>
      <ul className="-mx-2 flex flex-wrap items-center">
        {LANGUES.map((l) => (
          <li key={l} lang={l}>
            {l === langue ? (
              <span aria-current="page" className="flex min-h-11 items-center px-2 font-semibold text-ink">
                {NOMS_LANGUES[l]}
              </span>
            ) : (
              <a
                href={lienLangue(l, chemin)}
                hrefLang={l}
                className={`flex min-h-11 items-center rounded-btn px-2 underline underline-offset-4 hover:text-ink ${focus}`}
              >
                {NOMS_LANGUES[l]}
              </a>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
