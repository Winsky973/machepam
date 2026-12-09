import Link from "@/components/Lien";
import { Suspense } from "react";
import AnnonceCard from "@/components/AnnonceCard";
import Avis from "@/components/Avis";
import NavigationBas from "@/components/NavigationBas";
import { classeBoutonSecondaire, classeBoutonTexte, classeChamp } from "@/components/Champ";
import { lireTaux, rechercherAnnonces } from "@/lib/annonces";
import { filtreActif, lienListe, lireFiltres, lirePosition, nombreFiltres, triParDefaut, TRIS } from "@/lib/filtres";
import { CATEGORIES, DEPARTEMENTS, ETATS } from "@/lib/haiti";
import { contexte } from "@/lib/i18n";
import { alternatesLangues } from "@/lib/langues";
import { remplir } from "@/messages/remplir";

type Params = { [key: string]: string | string[] | undefined };

// L'accueil dans les autres langues (hreflang) ; pas de canonique : les
// recherches (?kat=, ?q=…) gardent leur propre adresse.
export async function generateMetadata() {
  const { langue } = await contexte();
  return { alternates: { languages: alternatesLangues(langue, "/").languages } };
}

export default async function Accueil({ searchParams }: { searchParams: Promise<Params> }) {
  // Le titre est prérendu (affiché tout de suite) ; la recherche, qui dépend
  // de l'URL, arrive juste après dans la zone <Suspense>.
  const { t: tout } = await contexte();
  const t = tout.home;
  return (
    <main
      id="kontni"
      className="conteneur flex-1 pt-6 sm:pt-8"
    >
      <Suspense fallback={null}>
        <AvisSignalement searchParams={searchParams} />
      </Suspense>
      <h1 className="text-balance text-center text-2xl font-bold leading-tight sm:text-[28px]">
        {t.title}
      </h1>
      <p className="mt-1 text-pretty text-center text-muted">
        {t.subtitle}
      </p>
      <Suspense fallback={<Chargement texte={tout.common.loading} />}>
        <Recherche searchParams={searchParams} />
      </Suspense>
      <NavigationBas actif="akey" />
    </main>
  );
}

// Retour d'un signalement qui vient de masquer l'annonce (?siyale=ok) : la fiche
// n'existe plus pour le public, le message s'affiche ici
async function AvisSignalement({ searchParams }: { searchParams: Promise<Params> }) {
  const { siyale } = await searchParams;
  const avis = typeof siyale === "string" ? ((await contexte()).t.report.notices as Record<string, string>)[siyale] : undefined;
  if (!avis) return null;
  return (
    <Avis className="mx-auto mb-4 max-w-3xl">{avis}</Avis>
  );
}

function Chargement({ texte }: { texte: string }) {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        {texte}
      </p>
      <div className="mx-auto mt-6 h-48 max-w-3xl rounded-3xl bg-surface-strong motion-safe:animate-pulse sm:h-16 sm:rounded-full" />
      <div className="mt-10 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="aspect-square rounded-card bg-surface-strong motion-safe:animate-pulse" />
        ))}
      </div>
    </div>
  );
}

// Une zone de la barre de recherche : libellé au-dessus, champ en dessous.
// Le <label> englobe le champ : toute la zone est cliquable / touchable.
function Segment({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer flex-col justify-center rounded-2xl px-5 py-2 transition-colors hover:bg-surface-soft focus-within:bg-surface-soft focus-within:ring-2 focus-within:ring-ink sm:rounded-full sm:px-6">
      <span className="text-xs font-semibold text-ink">{label}</span>
      {children}
    </label>
  );
}

// text-base (16 px) sur mobile : en dessous, Safari iOS zoome au toucher du champ.
const champSegment =
  "w-full min-w-0 truncate bg-transparent text-base text-ink outline-none placeholder:text-muted sm:text-sm";

async function Recherche({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const f = lireFiltres(params);
  const position = lirePosition(params, f.tri);
  const taux = await lireTaux();
  const { annonces, total, suivant } = await rechercherAnnonces(f, position, taux);

  const actif = filtreActif(f);
  const nbFiltres = nombreFiltres(f);
  const communes = DEPARTEMENTS.find((d) => d.slug === f.dep)?.communes ?? [];
  const debutDeListe = !position.apre && position.paj === 1;
  const { t: tout, lien } = await contexte();
  const t = tout.home;
  const libellesTri = tout.sort;
  const tris = TRIS.filter((tri) => tri !== "pertinans" || f.q);

  // Simple formulaire GET : il marche même sans JavaScript,
  // ce qui garde la page légère sur les connexions lentes.
  return (
    <>
      <form action={lien("/")} role="search" className="mx-auto mt-6 max-w-3xl">
        <div className="flex flex-col gap-1 rounded-3xl border border-hairline bg-canvas p-2 shadow-float sm:flex-row sm:items-center sm:gap-0 sm:rounded-full">
          <Segment label={t.what}>
            <input
              name="q"
              type="search"
              defaultValue={f.q}
              placeholder={t.searchPlaceholder}
              autoComplete="off"
              enterKeyHint="search"
              className={champSegment}
            />
          </Segment>
          <span aria-hidden="true" className="mx-5 h-px bg-hairline sm:mx-0 sm:h-8 sm:w-px" />
          <Segment label={t.category}>
            <select name="kat" defaultValue={f.kat} className={champSegment}>
              <option value="">{t.allCategories}</option>
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {tout.names.categories[c.slug] ?? c.nom}
                </option>
              ))}
            </select>
          </Segment>
          <span aria-hidden="true" className="mx-5 h-px bg-hairline sm:mx-0 sm:h-8 sm:w-px" />
          <Segment label={t.where}>
            <select name="dep" defaultValue={f.dep} className={champSegment}>
              <option value="">{t.allDepartments}</option>
              {DEPARTEMENTS.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {tout.names.departments[d.slug] ?? d.nom}
                </option>
              ))}
            </select>
          </Segment>
          <button
            type="submit"
            aria-label={t.search}
            className="mt-1 flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-wouj px-4 font-medium text-white transition-colors hover:bg-wouj-active active:bg-wouj-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:mt-0 sm:w-12 sm:rounded-full sm:px-0"
          >
            <svg aria-hidden="true" viewBox="0 0 32 32" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="4">
              <circle cx="13" cy="13" r="9" />
              <path d="m20 20 9 9" />
            </svg>
            <span className="sm:hidden">{t.search}</span>
          </button>
        </div>

        {/* Le tri choisi reste en place quand on change les filtres */}
        {f.tri !== triParDefaut(f.q) && <input type="hidden" name="tri" value={f.tri} />}

        {/* <details> : le panneau s'ouvre sans JavaScript ; ouvert d'office si un filtre est actif */}
        <details open={nbFiltres > 0} className="group mt-3">
          <summary className="mx-auto flex h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-full border border-hairline bg-canvas px-4 text-sm font-semibold hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu [&::-webkit-details-marker]:hidden">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            {t.filters}{nbFiltres > 0 && <span className="tabular-nums"> · {nbFiltres}</span>}
          </summary>

          <div className="mt-3 grid gap-5 rounded-card border border-hairline bg-canvas p-4 sm:grid-cols-2 sm:p-5">
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold">{t.commune}</span>
              {communes.length > 0 ? (
                <select name="komin" defaultValue={f.komin} className={classeChamp}>
                  <option value="">{t.allCommunes}</option>
                  {communes.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              ) : (
                <select disabled className={`${classeChamp} text-muted`}>
                  <option>{t.pickDepartmentFirst}</option>
                </select>
              )}
            </label>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-semibold">{t.price}</legend>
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
              <div className="flex w-fit overflow-hidden rounded-btn border border-champ">
                {(["HTG", "USD"] as const).map((d) => (
                  <label
                    key={d}
                    className="flex h-11 cursor-pointer items-center px-4 text-sm font-semibold has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-bleu"
                  >
                    <input type="radio" name="dev" value={d} defaultChecked={f.dev === d} className="sr-only" />
                    {d === "HTG" ? "HTG" : "$ US"}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold">{t.condition}</legend>
              <div className="grid grid-cols-2 gap-1">
                {ETATS.map((e) => (
                  <label key={e.slug} className="flex min-h-11 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      name="eta"
                      value={e.slug}
                      defaultChecked={f.eta.includes(e.slug)}
                      className="h-5 w-5 accent-ink"
                    />
                    {tout.names.conditions[e.slug] ?? e.nom}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="flex flex-col justify-between gap-4">
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input type="checkbox" name="foto" value="1" defaultChecked={f.foto} className="h-5 w-5 accent-ink" />
                {t.withPhotos}
              </label>
              <div className="flex items-center gap-3">
                <button type="submit" className={`${classeBoutonSecondaire} flex-1`}>
                  {t.showResults}
                </button>
                {nbFiltres > 0 && (
                  <Link
                    href={lien(lienListe({ ...f, komin: "", min: undefined, max: undefined, eta: [], foto: false }))}
                    className={classeBoutonTexte}
                  >
                    {t.clearAll}
                  </Link>
                )}
              </div>
            </div>
          </div>
        </details>
      </form>

      <nav
        aria-label={t.category}
        className="sans-barre -mx-[max(1.25rem,env(safe-area-inset-left))] mt-6 flex snap-x scroll-px-5 gap-6 overflow-x-auto overscroll-x-contain border-b border-hairline px-[max(1.25rem,env(safe-area-inset-left))] sm:mt-8 sm:gap-8 md:-mx-8 md:px-8 lg:-mx-10 lg:px-10"
      >
        {CATEGORIES.map((c) => {
          const choisie = f.kat === c.slug;
          return (
            <Link
              key={c.slug}
              href={lien(lienListe({ ...f, kat: choisie ? "" : c.slug }))}
              aria-current={choisie ? "true" : undefined}
              className={`flex min-h-16 min-w-14 shrink-0 snap-start flex-col items-center justify-end gap-1.5 border-b-2 pb-3 pt-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bleu ${
                choisie
                  ? "border-ink text-ink"
                  : "border-transparent text-muted hover:border-hairline hover:text-ink"
              }`}
            >
              <span aria-hidden="true" className={`text-2xl ${choisie ? "" : "opacity-70"}`}>
                {c.icone}
              </span>
              <span className="whitespace-nowrap">{tout.names.categories[c.slug] ?? c.nom}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mb-4 mt-6 flex flex-wrap items-center justify-between gap-3 sm:mb-5 sm:mt-8">
        <h2 className="text-lg font-medium tracking-tight sm:text-[22px]">
          {total === null
            ? t.otherListings
            : remplir(f.q ? t.resultsFor : actif ? t.results : t.recent, { n: total, q: f.q })}
        </h2>
        {actif && (
          <Link
            href={lien("/")}
            className="flex h-11 shrink-0 items-center rounded-btn px-2 text-sm font-semibold text-ink underline hover:text-wouj focus-visible:outline-2 focus-visible:outline-bleu"
          >
            {t.clearFilters}
          </Link>
        )}
      </div>

      <nav aria-label={t.sortBy} className="sans-barre mb-5 flex items-center gap-2 overflow-x-auto">
        <span className="shrink-0 text-sm text-muted">{t.sortLabel}</span>
        {tris.map((tri) => {
          const choisi = f.tri === tri;
          return (
            <Link
              key={tri}
              href={lien(lienListe({ ...f, tri }))}
              aria-current={choisi ? "true" : undefined}
              className={`flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu ${
                choisi ? "border-ink bg-ink text-white" : "border-hairline hover:border-ink"
              }`}
            >
              {libellesTri[tri]}
            </Link>
          );
        })}
      </nav>

      {annonces.length > 0 ? (
        // Recherche ou filtre (Chache) : liste sur mobile, grille dès la tablette ; sinon grille de l'Akèy
        <div
          className={
            actif
              ? "flex flex-col md:grid md:grid-cols-2 md:gap-x-4 md:gap-y-8 lg:grid-cols-3"
              : "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-4"
          }
        >
          {annonces.map((a, i) => (
            <AnnonceCard
              key={a.id}
              annonce={a}
              variante={actif ? "chache" : "akey"}
              taux={taux}
              prioritaire={debutDeListe && i < 2}
            />
          ))}
        </div>
      ) : !actif ? (
        <div className="rounded-card bg-surface-soft p-8 text-center sm:p-10">
          <p className="font-semibold">{t.emptyTitle}</p>
          <p className="mt-1 text-sm text-muted">{t.emptyText}</p>
          <Link
            href={lien("/mete-anons")}
            className="mt-4 inline-flex h-12 items-center rounded-btn bg-wouj px-6 font-medium text-white transition-colors hover:bg-wouj-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {t.publish}
          </Link>
        </div>
      ) : (
        <div className="rounded-card bg-surface-soft p-8 text-center sm:p-10">
          <p className="font-semibold">{t.noResultTitle}</p>
          <p className="mt-1 text-sm text-muted">{t.noResultText}</p>
          <Link href={lien("/")} className={`${classeBoutonSecondaire} mx-auto mt-4 w-fit`}>
            {t.seeAll}
          </Link>
        </div>
      )}

      {(suivant || !debutDeListe) && (
        <nav aria-label={t.moreLabel} className="mt-10 flex flex-col items-center gap-2">
          {suivant && (
            <Link href={lien(lienListe(f, suivant))} rel="next" className={`${classeBoutonSecondaire} w-full sm:w-auto`}>
              {t.loadMore}
            </Link>
          )}
          {!debutDeListe && (
            <Link href={lien(lienListe(f))} className={classeBoutonTexte}>
              {t.backToStart}
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
