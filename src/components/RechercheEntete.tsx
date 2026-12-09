"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { separerLangue } from "@/lib/langues";

// Recherche de l'en-tête, sur ordinateur (maquette : « Sa w ap chache? » et
// « Kote », bouton rond wouj). Affichée seulement sur les pages qui posent
// [data-recherche-entete] (globals.css). Formulaire GET : il marche sans
// JavaScript ; le script ne fait que reprendre la recherche en cours (mot,
// département, autres filtres) depuis l'adresse.

export type TextesRecherche = { prompt: string; placeholder: string; where: string; allHaiti: string; search: string };

// Filtres repris tels quels d'une recherche à l'autre (la commune dépend du département : non)
const GARDES = ["kat", "min", "max", "dev", "eta", "foto", "tri"];

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
const champ = "w-full min-w-0 bg-transparent text-[15px] font-normal text-ink outline-none placeholder:text-muted";

export function FormRechercheEntete({
  action,
  t,
  departements,
  params,
}: {
  action: string;
  t: TextesRecherche;
  departements: { slug: string; nom: string }[];
  params: [string, string][];
}) {
  const valeur = (cle: string) => params.find(([k]) => k === cle)?.[1] ?? "";
  return (
    <form
      // Nouvelle recherche : les champs repartent des valeurs de l'adresse
      key={params.map((p) => p.join("=")).join("&")}
      action={action}
      role="search"
      aria-label={t.search}
      className="recherche-entete hidden h-[60px] min-w-0 flex-[1_1_520px] items-center gap-4 rounded-full border border-hairline bg-canvas pl-6 pr-2 shadow-float focus-within:border-ink"
    >
      <label className="flex min-w-0 flex-[2] cursor-text flex-col text-xs font-semibold text-ink">
        {t.prompt}
        <input
          name="q"
          type="search"
          defaultValue={valeur("q")}
          placeholder={t.placeholder}
          autoComplete="off"
          enterKeyHint="search"
          className={champ}
        />
      </label>
      <span aria-hidden="true" className="h-8 w-px shrink-0 bg-hairline" />
      <label className="flex min-w-0 flex-1 cursor-pointer flex-col text-xs font-semibold text-ink">
        {t.where}
        <select name="dep" defaultValue={valeur("dep")} className={`${champ} -ml-1`}>
          <option value="">{t.allHaiti}</option>
          {departements.map((d) => (
            <option key={d.slug} value={d.slug}>
              {d.nom}
            </option>
          ))}
        </select>
      </label>
      {params
        .filter(([k]) => GARDES.includes(k))
        .map(([k, v], i) => (
          <input key={`${k}-${i}`} type="hidden" name={k} value={v} />
        ))}
      <button
        type="submit"
        aria-label={t.search}
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-wouj text-white transition-colors hover:bg-wouj-active active:bg-wouj-active ${focus}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
      </button>
    </form>
  );
}

// Reprend la recherche en cours seulement sur la liste (accueil) : ailleurs
// (fiche…), les paramètres de l'adresse ne sont pas des filtres.
export default function RechercheEntete(props: Omit<Parameters<typeof FormRechercheEntete>[0], "params">) {
  const surLaListe = separerLangue(usePathname()).chemin === "/";
  const recherche = useSearchParams();
  return <FormRechercheEntete {...props} params={surLaListe ? [...recherche.entries()] : []} />;
}
