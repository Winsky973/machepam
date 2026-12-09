import Link from "@/components/Lien";
import { classeBoutonPrincipal, classeBoutonTexte, classeChamp } from "@/components/Champ";
import { type Filtres, lienListe } from "@/lib/filtres";
import { CATEGORIES, DEPARTEMENTS, ETATS } from "@/lib/haiti";
import type { Contexte, Messages } from "@/lib/i18n";

// Panneau des filtres (maquette, écran Chache) : un seul panneau, placé selon
// le format.
// - mobile : feuille qui monte du bas ;
// - tablette (et Akèy sur ordinateur) : panneau de 380 px à droite ;
// - ordinateur, pendant une recherche : colonne fixe à gauche.
// Feuille et panneau sont un popover du navigateur (attribut popover) : ils
// s'ouvrent, se ferment (✕, Échap, toucher à côté) sans JavaScript, et
// s'affichent simplement dans la page sur un navigateur trop ancien.
// Les champs appartiennent au formulaire de recherche de la page.

export default function PanneauFiltres({
  f,
  actif,
  t: tout,
  lien,
}: {
  f: Filtres;
  actif: boolean;
  t: Messages;
  lien: Contexte["lien"];
}) {
  const t = tout.home;
  const communes = DEPARTEMENTS.find((d) => d.slug === f.dep)?.communes ?? [];
  // Colonne de l'ordinateur pendant une recherche ; sinon feuille / panneau à tous les formats
  const col = (classes: string) => (actif ? classes : "");
  // « Efase tout » : tout le panneau, le mot cherché reste
  const sansFiltres = lienListe({ ...f, kat: "", dep: "", komin: "", min: undefined, max: undefined, eta: [], foto: false });
  const libelle = "flex flex-col gap-1.5 text-[15px] font-semibold";

  return (
    <div
      id="filtres"
      popover="auto"
      aria-labelledby="filtres-tit"
      className={`m-0 mt-auto max-h-[88dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[20px] border-0 bg-canvas p-0 text-ink backdrop:bg-ink/45 md:ml-auto md:mt-0 md:h-dvh md:max-h-none md:w-[380px] md:rounded-none ${col(
        "lg:static lg:block lg:h-auto lg:w-[270px] lg:shrink-0 lg:overflow-visible lg:bg-transparent",
      )}`}
    >
      <div className={`sticky top-0 z-10 flex h-14 items-center justify-between border-b border-surface-strong bg-canvas px-3 ${col("lg:static lg:h-auto lg:border-0 lg:px-0 lg:pb-5")}`}>
        <button
          type="button"
          popoverTarget="filtres"
          popoverTargetAction="hide"
          aria-label={tout.common.close}
          className={`flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-bleu ${col("lg:hidden")}`}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <h2 id="filtres-tit" className={`text-[17px] font-bold ${col("lg:text-lg")}`}>
          {t.filters}
        </h2>
        <span aria-hidden="true" className={`w-11 ${col("lg:hidden")}`} />
        {actif && (
          <Link href={lien(sansFiltres)} className={`${classeBoutonTexte} text-sm max-lg:hidden`}>
            {t.clearAll}
          </Link>
        )}
      </div>

      <div className={`flex flex-col gap-5 px-5 py-5 ${col("lg:p-0")}`}>
        <label className={libelle}>
          {t.category}
          <select name="kat" defaultValue={f.kat} className={`${classeChamp} font-normal`}>
            <option value="">{t.allCategories}</option>
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {tout.names.categories[c.slug] ?? c.nom}
              </option>
            ))}
          </select>
        </label>

        <label className={libelle}>
          {t.department}
          <select name="dep" defaultValue={f.dep} className={`${classeChamp} font-normal`}>
            <option value="">{t.allDepartments}</option>
            {DEPARTEMENTS.map((d) => (
              <option key={d.slug} value={d.slug}>
                {tout.names.departments[d.slug] ?? d.nom}
              </option>
            ))}
          </select>
        </label>

        <label className={libelle}>
          {t.commune}
          {communes.length > 0 ? (
            <select name="komin" defaultValue={f.komin} className={`${classeChamp} font-normal`}>
              <option value="">{t.allCommunes}</option>
              {communes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          ) : (
            <select disabled className={`${classeChamp} font-normal text-muted`}>
              <option>{t.pickDepartmentFirst}</option>
            </select>
          )}
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-[15px] font-semibold">{t.price}</legend>
          <div className="flex w-fit overflow-hidden rounded-btn border border-champ">
            {(["HTG", "USD"] as const).map((d) => (
              <label
                key={d}
                className="flex h-11 min-w-14 cursor-pointer items-center justify-center px-3 text-[15px] font-semibold has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-bleu"
              >
                <input type="radio" name="dev" value={d} defaultChecked={f.dev === d} className="sr-only" />
                {d === "HTG" ? "HTG" : "$ US"}
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              name="min"
              type="number"
              inputMode="numeric"
              min={0}
              defaultValue={f.min}
              placeholder={t.priceMin}
              aria-label={t.priceMinLabel}
              autoComplete="off"
              className={`${classeChamp} tabular-nums`}
            />
            <input
              name="max"
              type="number"
              inputMode="numeric"
              min={0}
              defaultValue={f.max}
              placeholder={t.priceMax}
              aria-label={t.priceMaxLabel}
              autoComplete="off"
              className={`${classeChamp} tabular-nums`}
            />
          </div>
        </fieldset>

        {/* État : puces à cocher (feuille, panneau), cases à cocher dans la colonne */}
        <fieldset>
          <legend className="mb-2 text-[15px] font-semibold">{t.condition}</legend>
          <div className={`flex flex-wrap gap-2 ${col("lg:flex-col lg:gap-0")}`}>
            {ETATS.map((e) => (
              <label
                key={e.slug}
                className={`flex h-11 cursor-pointer items-center gap-2.5 rounded-full border border-hairline px-4 text-[15px] has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-bleu ${col(
                  "lg:rounded-none lg:border-0 lg:px-0 lg:has-checked:bg-transparent lg:has-checked:text-ink",
                )}`}
              >
                <input
                  type="checkbox"
                  name="eta"
                  value={e.slug}
                  defaultChecked={f.eta.includes(e.slug)}
                  className={`sr-only ${col("lg:not-sr-only lg:h-5 lg:w-5 lg:accent-wouj")}`}
                />
                {tout.names.conditions[e.slug] ?? e.nom}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 border-t border-surface-strong pt-3 text-base">
          {t.withPhotos}
          <input type="checkbox" name="foto" value="1" defaultChecked={f.foto} className="h-6 w-6 shrink-0 accent-wouj" />
        </label>
      </div>

      <div className={`sticky bottom-0 flex items-center gap-3 border-t border-surface-strong bg-canvas px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 ${col("lg:static lg:border-0 lg:p-0")}`}>
        <Link href={lien(sansFiltres)} className={`${classeBoutonTexte} shrink-0 ${col("lg:hidden")}`}>
          {t.clearAll}
        </Link>
        <button type="submit" className={`${classeBoutonPrincipal} h-[52px] flex-1`}>
          {t.showResults}
        </button>
      </div>
    </div>
  );
}
