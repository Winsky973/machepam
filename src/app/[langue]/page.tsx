import Link from "@/components/Lien";
import { Suspense } from "react";
import AnnonceCard, { classeGrilleAkey } from "@/components/AnnonceCard";
import Avis from "@/components/Avis";
import NavigationBas from "@/components/NavigationBas";
import { classeBoutonSecondaire, classeBoutonTexte, classeChamp } from "@/components/Champ";
import { lireTaux, rechercherAnnonces } from "@/lib/annonces";
import { filtreActif, lienListe, lireFiltres, lirePosition, nombreFiltres, triParDefaut, TRIS } from "@/lib/filtres";
import { CATEGORIES, DEPARTEMENTS, ETATS } from "@/lib/haiti";
import { contexte } from "@/lib/i18n";
import { alternatesLangues } from "@/lib/langues";
import { urlPhoto } from "@/lib/format";
import { cheminMiniature } from "@/lib/photos";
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
    <main id="kontni" className="conteneur flex-1 pt-2 md:pt-4 lg:pt-6">
      {/* Ordinateur : la recherche passe dans l'en-tête (components/RechercheEntete) */}
      <div data-recherche-entete hidden />
      <Suspense fallback={null}>
        <AvisSignalement searchParams={searchParams} />
      </Suspense>
      {/* Maquette : l'écran commence par la recherche ; le titre reste pour les lecteurs d'écran */}
      <h1 className="sr-only">{t.title}</h1>
      <PrechargerMiniatures />
      <Suspense fallback={<Chargement texte={tout.common.loading} />}>
        <Recherche searchParams={searchParams} />
      </Suspense>
      <NavigationBas actif="akey" />
    </main>
  );
}

// Les miniatures des deux dernières annonces sont dans le premier écran du
// téléphone (maquette) : on les demande dès l'en-tête de la page prérendue, sans
// attendre la liste (LCP en 3G lente). La liste les reprend du cache du
// navigateur (même adresse, même crossOrigin).
async function PrechargerMiniatures() {
  const f = lireFiltres({});
  const { annonces } = await rechercherAnnonces(f, lirePosition({}, f.tri), await lireTaux());
  return annonces
    .slice(0, 2)
    .filter((a) => a.photos[0])
    .map((a) => (
      <link
        key={a.id}
        rel="preload"
        as="image"
        href={urlPhoto(cheminMiniature(a.photos[0]))}
        crossOrigin="anonymous"
        fetchPriority="high"
      />
    ));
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
      <div className="h-14 rounded-full bg-surface-strong motion-safe:animate-pulse md:h-[60px] lg:hidden" />
      <div className={`mt-10 ${classeGrilleAkey}`}>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="aspect-square rounded-card bg-surface-strong motion-safe:animate-pulse" />
        ))}
      </div>
    </div>
  );
}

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
  // Sous la pilule : lieu et catégorie choisis (« Tout Ayiti · tout kategori » sans choix)
  const nomDep = f.dep ? tout.names.departments[f.dep] : "";
  const nomKat = f.kat ? tout.names.categories[f.kat] : "";
  const resume = nomDep || nomKat ? `${nomDep || t.allHaiti} · ${nomKat || t.allCategories}` : t.searchHint;

  // Simple formulaire GET : il marche même sans JavaScript,
  // ce qui garde la page légère sur les connexions lentes.
  return (
    <>
      <form action={lien("/")} role="search" aria-label={t.search}>
        {/* Pilule de la maquette (mobile, tablette) : un vrai champ, et le lieu et la
            catégorie choisis en dessous. Sur ordinateur elle est masquée (la
            recherche est dans l'en-tête), mais son champ part encore avec les filtres. */}
        <div className="flex h-14 items-center gap-3 rounded-full border border-hairline bg-canvas pl-5 pr-1.5 shadow-float focus-within:border-ink md:h-[60px] md:pl-6 md:pr-2 lg:hidden">
          <label className="flex min-w-0 flex-1 cursor-text items-center gap-3">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 md:hidden" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <span className="flex min-w-0 flex-1 flex-col">
              <input
                name="q"
                type="search"
                defaultValue={f.q}
                placeholder={t.searchPrompt}
                aria-label={t.searchPrompt}
                aria-describedby="rechech-rezime"
                autoComplete="off"
                enterKeyHint="search"
                className="w-full min-w-0 truncate bg-transparent text-base font-semibold text-ink outline-none placeholder:text-ink"
              />
              <span id="rechech-rezime" className="truncate text-[13px] text-muted">
                {resume}
              </span>
            </span>
          </label>
          <button
            type="submit"
            aria-label={t.search}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-wouj text-white transition-colors hover:bg-wouj-active active:bg-wouj-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink md:h-12 md:w-12"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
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
            {/* Catégorie et département : dans le panneau (la pilule ne garde que le mot cherché) */}
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold">{t.category}</span>
              <select name="kat" defaultValue={f.kat} className={classeChamp}>
                <option value="">{t.allCategories}</option>
                {CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {tout.names.categories[c.slug] ?? c.nom}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold">{t.where}</span>
              <select name="dep" defaultValue={f.dep} className={classeChamp}>
                <option value="">{t.allDepartments}</option>
                {DEPARTEMENTS.map((d) => (
                  <option key={d.slug} value={d.slug}>
                    {tout.names.departments[d.slug] ?? d.nom}
                  </option>
                ))}
              </select>
            </label>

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

      {/* Catégories de la maquette : puces défilantes (Tout en premier) sur mobile et
          tablette, onglets texte soulignés sur ordinateur. Texte seul : l'emoji reste
          sur les cartes sans photo. */}
      <nav
        aria-label={t.category}
        className="sans-barre -mx-[max(1.25rem,env(safe-area-inset-left))] mt-4 flex snap-x scroll-px-5 gap-2 overflow-x-auto overscroll-x-contain border-b border-surface-strong px-[max(1.25rem,env(safe-area-inset-left))] pb-3 md:-mx-8 md:mt-5 md:px-8 lg:-mx-10 lg:mt-6 lg:gap-7 lg:border-hairline lg:px-10 lg:pb-0"
      >
        {[{ slug: "", nom: t.all }, ...CATEGORIES.map((c) => ({ slug: c.slug, nom: tout.names.categories[c.slug] ?? c.nom }))].map(
          (c) => {
            const choisie = f.kat === c.slug;
            return (
              <Link
                key={c.slug || "tout"}
                href={lien(lienListe({ ...f, kat: c.slug }))}
                // La catégorie choisie est la page affichée : rien à précharger
                prefetch={choisie ? false : null}
                aria-current={choisie ? "true" : undefined}
                className={`flex h-11 shrink-0 snap-start items-center whitespace-nowrap rounded-full border px-4 text-[15px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bleu lg:h-[52px] lg:rounded-none lg:border-0 lg:bg-transparent lg:px-0 lg:text-sm ${
                  choisie
                    ? "border-ink bg-ink font-medium text-white lg:font-semibold lg:text-ink lg:shadow-[inset_0_-2px_0_var(--color-ink)]"
                    : "border-hairline bg-canvas font-medium text-ink hover:border-ink lg:text-muted lg:hover:text-ink"
                }`}
              >
                {c.nom}
              </Link>
            );
          },
        )}
      </nav>

      <div className="mb-3 mt-5 flex flex-wrap items-baseline justify-between gap-x-3 md:mb-4 md:mt-6 lg:mb-5 lg:mt-8">
        <h2 className="text-xl font-bold tracking-tight md:text-[22px] lg:text-[26px]">
          {!actif
            ? t.latest
            : total === null
              ? t.otherListings
              : remplir(f.q ? t.resultsFor : t.results, { n: total, q: f.q })}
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
              : classeGrilleAkey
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
