import Link from "@/components/Lien";
import { Suspense } from "react";
import AnnonceCard, { classeGrilleAkey } from "@/components/AnnonceCard";
import Avis from "@/components/Avis";
import MenuDeroulant from "@/components/MenuDeroulant";
import NavigationBas from "@/components/NavigationBas";
import { classeBoutonSecondaire, classeBoutonTexte } from "@/components/Champ";
import { lireTaux, rechercherAnnonces } from "@/lib/annonces";
import { filtreActif, lienListe, lireFiltres, lirePosition, nombreFiltres, triParDefaut, TRIS } from "@/lib/filtres";
import { CATEGORIES } from "@/lib/haiti";
import { contexte } from "@/lib/i18n";
import { alternatesLangues } from "@/lib/langues";
import { urlPhoto } from "@/lib/format";
import { cheminMiniature } from "@/lib/photos";
import { remplir } from "@/messages/remplir";
import PanneauFiltres from "./PanneauFiltres";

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

const focusBleu = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu";
const puce = `flex h-11 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-[15px] transition-colors ${focusBleu}`;

function IconeFiltres() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M4 6h16M7 12h10M10 18h4" />
    </svg>
  );
}

async function Recherche({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const f = lireFiltres(params);
  const position = lirePosition(params, f.tri);
  const taux = await lireTaux();
  const { annonces, total, suivant } = await rechercherAnnonces(f, position, taux);

  // Recherche ou filtre : écran Chache de la maquette ; sinon Akèy
  const actif = filtreActif(f);
  const debutDeListe = !position.apre && position.paj === 1;
  const { t: tout, lien } = await contexte();
  const t = tout.home;
  const libellesTri = tout.sort;
  const tris = TRIS.filter((tri) => tri !== "pertinans" || f.q);
  const nomDep = f.dep ? (tout.names.departments[f.dep] ?? f.dep) : "";
  const nomKat = f.kat ? (tout.names.categories[f.kat] ?? f.kat) : "";
  // Sous la pilule : lieu et catégorie choisis (« Tout Ayiti · tout kategori » sans choix)
  const resume = nomDep || nomKat ? `${nomDep || t.allHaiti} · ${nomKat || t.allCategories}` : t.searchHint;
  // « Filtè · 2 » : tout ce que le panneau a fixé (catégorie et département compris)
  const nbFiltres = nombreFiltres(f) + (f.kat ? 1 : 0) + (f.dep ? 1 : 0);

  // Filtres actifs, chacun en puce qui le retire
  const puces = [
    f.kat ? { cle: "kat", nom: nomKat, href: lienListe({ ...f, kat: "" }) } : null,
    f.dep ? { cle: "dep", nom: nomDep, href: lienListe({ ...f, dep: "", komin: "" }) } : null,
    f.komin ? { cle: "komin", nom: f.komin, href: lienListe({ ...f, komin: "" }) } : null,
    f.min !== undefined || f.max !== undefined
      ? { cle: "pri", nom: t.price, href: lienListe({ ...f, min: undefined, max: undefined }) }
      : null,
    ...f.eta.map((e) => ({
      cle: `eta-${e}`,
      nom: tout.names.conditions[e] ?? e,
      href: lienListe({ ...f, eta: f.eta.filter((x) => x !== e) }),
    })),
    f.foto ? { cle: "foto", nom: t.withPhotosShort, href: lienListe({ ...f, foto: false }) } : null,
  ].filter((p) => p !== null);

  const boutonFiltres = (
    <button
      type="button"
      popoverTarget="filtres"
      className={`${puce} border-ink bg-canvas font-semibold text-ink hover:bg-surface-soft ${actif ? "lg:hidden" : ""}`}
    >
      <IconeFiltres />
      {t.filters}
      {nbFiltres > 0 && <span className="tabular-nums">· {nbFiltres}</span>}
    </button>
  );

  // Simple formulaire GET : il marche même sans JavaScript,
  // ce qui garde la page légère sur les connexions lentes.
  return (
    <form
      action={lien("/")}
      role="search"
      aria-label={t.search}
      className={actif ? "lg:flex lg:items-start lg:gap-10" : undefined}
    >
      {/* Le tri choisi reste en place quand on change les filtres */}
      {f.tri !== triParDefaut(f.q) && <input type="hidden" name="tri" value={f.tri} />}

      <PanneauFiltres f={f} actif={actif} t={tout} lien={lien} />

      <div className="min-w-0 lg:flex-1">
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

        {actif ? (
          // Chache : bouton Filtè, puis les filtres actifs (chacun se retire d'un toucher)
          <div className="sans-barre -mx-[max(1.25rem,env(safe-area-inset-left))] mt-4 flex snap-x scroll-px-5 items-center gap-2 overflow-x-auto overscroll-x-contain px-[max(1.25rem,env(safe-area-inset-left))] pb-1 md:-mx-8 md:px-8 lg:hidden">
            {boutonFiltres}
            {puces.map((p) => (
              <Link
                key={p.cle}
                href={lien(p.href)}
                aria-label={remplir(t.removeFilter, { filtre: p.nom })}
                className={`${puce} border-ink bg-ink font-medium text-white`}
              >
                {p.nom}
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </Link>
            ))}
            <Link href={lien("/")} className={`${classeBoutonTexte} shrink-0 text-[15px]`}>
              {t.clearFilters}
            </Link>
          </div>
        ) : (
          // Akèy : bouton Filtè et catégories de la maquette (puces défilantes sur
          // mobile et tablette, onglets soulignés sur ordinateur ; texte seul, l'emoji
          // reste sur les cartes sans photo)
          <nav
            aria-label={t.category}
            className="sans-barre -mx-[max(1.25rem,env(safe-area-inset-left))] mt-4 flex snap-x scroll-px-5 items-center gap-2 overflow-x-auto overscroll-x-contain border-b border-surface-strong px-[max(1.25rem,env(safe-area-inset-left))] pb-3 md:-mx-8 md:mt-5 md:px-8 lg:-mx-10 lg:mt-2 lg:gap-7 lg:border-hairline lg:px-10 lg:pb-0"
          >
            {boutonFiltres}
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
                    className={`${puce} lg:h-[52px] lg:rounded-none lg:border-0 lg:bg-transparent lg:px-0 lg:text-sm ${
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
        )}

        {/* Titre de la liste et tri (menu déroulant, comme la liste « Klase » de la maquette) */}
        <div
          className={`flex flex-wrap items-center justify-between gap-x-3 ${
            actif
              ? "mt-3 border-b border-surface-strong pb-1 md:mb-4 md:mt-6 md:border-0 md:pb-0 lg:mt-0"
              : "mb-3 mt-5 md:mb-4 md:mt-6 lg:mb-5 lg:mt-8"
          }`}
        >
          <h2
            className={
              actif
                ? "text-[15px] font-semibold md:text-[22px] md:font-bold md:tracking-tight lg:text-2xl"
                : "text-xl font-bold tracking-tight md:text-[22px] lg:text-[26px]"
            }
          >
            {!actif ? (
              t.latest
            ) : total === null ? (
              t.otherListings
            ) : (
              <>
                <span className="md:hidden">{remplir(t.results, { n: total })}</span>
                <span className="hidden md:inline">{remplir(f.q ? t.resultsFor : t.results, { n: total, q: f.q })}</span>
              </>
            )}
          </h2>
          <MenuDeroulant
            libelle={`${t.sortBy} : ${libellesTri[f.tri]}`}
            classeBouton={`flex h-11 cursor-pointer items-center gap-1 rounded-btn px-1 text-[15px] text-muted hover:text-ink ${focusBleu}`}
            bouton={
              <>
                {t.sortLabel} <strong className="font-semibold text-ink">{libellesTri[f.tri]}</strong>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 text-ink" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </>
            }
          >
            {tris.map((tri) => (
              <Link
                key={tri}
                href={lien(lienListe({ ...f, tri }))}
                prefetch={false}
                aria-current={f.tri === tri ? "true" : undefined}
                className={`flex min-h-11 w-full items-center justify-between rounded-btn px-3 text-[15px] text-ink hover:bg-surface-soft aria-[current]:font-semibold ${focusBleu}`}
              >
                {libellesTri[tri]}
                {f.tri === tri && (
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                )}
              </Link>
            ))}
          </MenuDeroulant>
        </div>

        {annonces.length > 0 ? (
          // Chache : liste sur mobile, grille dès la tablette ; Akèy : grille
          <div
            className={
              actif
                ? "flex flex-col md:grid md:grid-cols-2 md:gap-x-4 md:gap-y-8 lg:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] lg:gap-x-5 lg:gap-y-7"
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
          <div className="mt-4 rounded-card bg-surface-soft p-8 text-center sm:p-10">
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
      </div>
    </form>
  );
}
