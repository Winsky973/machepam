import Link from "next/link";
import { Suspense } from "react";
import AnnonceCard from "@/components/AnnonceCard";
import { PAR_PAGE, rechercherAnnonces } from "@/lib/annonces";
import { CATEGORIES, DEPARTEMENTS } from "@/lib/haiti";

type Params = { [key: string]: string | string[] | undefined };

function texte(valeur: string | string[] | undefined) {
  return typeof valeur === "string" ? valeur.trim() : "";
}

function nombre(valeur: string | string[] | undefined) {
  const n = Number(texte(valeur));
  return texte(valeur) !== "" && Number.isFinite(n) ? n : undefined;
}

export default function Accueil({ searchParams }: { searchParams: Promise<Params> }) {
  // Le titre est prérendu (affiché tout de suite) ; la recherche, qui dépend
  // de l'URL, arrive juste après dans la zone <Suspense>.
  return (
    <main
      id="kontni"
      className="mx-auto w-full max-w-7xl flex-1 px-[max(1rem,env(safe-area-inset-left))] pt-6 sm:px-6 sm:pt-8"
    >
      <h1 className="text-balance text-center text-2xl font-bold leading-tight sm:text-[28px]">
        Achte ak vann fasil, toupre lakay ou.
      </h1>
      <p className="mt-1 text-pretty text-center text-muted">
        Moto, machin, kay, telefòn, sèvis… nan tout 10 depatman yo.
      </p>
      <Suspense fallback={<Chargement />}>
        <Recherche searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function Chargement() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        Chajman…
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
const champPrix =
  "h-11 w-full min-w-0 rounded-full border border-hairline bg-canvas px-4 text-base tabular-nums placeholder:text-muted focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink sm:w-36 sm:text-sm";

async function Recherche({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const q = texte(params.q);
  const kat = texte(params.kat);
  const dep = texte(params.dep);
  const min = nombre(params.min);
  const max = nombre(params.max);
  const page = Math.max(1, Math.floor(nombre(params.paj) ?? 1));

  const { annonces, total } = await rechercherAnnonces({ q, kat, dep, min, max }, page);
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE));
  const filtreActif = Boolean(q || kat || dep || min !== undefined || max !== undefined);

  // Liens de catégorie : on garde les autres filtres en place.
  function lienCategorie(slug: string) {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (dep) p.set("dep", dep);
    if (slug !== kat) p.set("kat", slug);
    const s = p.toString();
    return s ? `/?${s}` : "/";
  }

  function lienPage(n: number) {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (kat) p.set("kat", kat);
    if (dep) p.set("dep", dep);
    if (min !== undefined) p.set("min", String(min));
    if (max !== undefined) p.set("max", String(max));
    if (n > 1) p.set("paj", String(n));
    const s = p.toString();
    return s ? `/?${s}` : "/";
  }

  // Simple formulaire GET : il marche même sans JavaScript,
  // ce qui garde la page légère sur les connexions lentes.
  return (
    <>
      <form action="/" role="search" className="mx-auto mt-6 max-w-3xl">
        <div className="flex flex-col gap-1 rounded-3xl border border-hairline bg-canvas p-2 shadow-float sm:flex-row sm:items-center sm:gap-0 sm:rounded-full">
          <Segment label="Kisa">
            <input
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Moto, iPhone, kay…"
              autoComplete="off"
              enterKeyHint="search"
              className={champSegment}
            />
          </Segment>
          <span aria-hidden="true" className="mx-5 h-px bg-hairline sm:mx-0 sm:h-8 sm:w-px" />
          <Segment label="Kategori">
            <select name="kat" defaultValue={kat} className={champSegment}>
              <option value="">Tout kategori</option>
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.nom}
                </option>
              ))}
            </select>
          </Segment>
          <span aria-hidden="true" className="mx-5 h-px bg-hairline sm:mx-0 sm:h-8 sm:w-px" />
          <Segment label="Ki kote">
            <select name="dep" defaultValue={dep} className={champSegment}>
              <option value="">Tout depatman</option>
              {DEPARTEMENTS.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.nom}
                </option>
              ))}
            </select>
          </Segment>
          <button
            type="submit"
            aria-label="Chèche"
            className="mt-1 flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-wouj px-4 font-medium text-white transition-colors hover:bg-wouj-active active:bg-wouj-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:mt-0 sm:w-12 sm:rounded-full sm:px-0"
          >
            <svg aria-hidden="true" viewBox="0 0 32 32" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="4">
              <circle cx="13" cy="13" r="9" />
              <path d="m20 20 9 9" />
            </svg>
            <span className="sm:hidden">Chèche</span>
          </button>
        </div>

        <div
          role="group"
          aria-labelledby="pri-label"
          className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-center"
        >
          <span id="pri-label" className="col-span-2 text-sm text-muted sm:mr-1">
            Pri an goud (HTG)
          </span>
          <input
            name="min"
            type="number"
            inputMode="numeric"
            min={0}
            defaultValue={min}
            placeholder="Min, ex. 5000…"
            aria-label="Pri minimòm an goud"
            autoComplete="off"
            className={champPrix}
          />
          <span aria-hidden="true" className="hidden text-muted sm:inline">
            –
          </span>
          <input
            name="max"
            type="number"
            inputMode="numeric"
            min={0}
            defaultValue={max}
            placeholder="Max, ex. 50000…"
            aria-label="Pri maksimòm an goud"
            autoComplete="off"
            className={champPrix}
          />
        </div>
      </form>

      <nav
        aria-label="Kategori"
        className="sans-barre -mx-[max(1rem,env(safe-area-inset-left))] mt-6 flex snap-x scroll-px-4 gap-6 overflow-x-auto overscroll-x-contain border-b border-hairline px-[max(1rem,env(safe-area-inset-left))] sm:-mx-6 sm:mt-8 sm:gap-8 sm:px-6"
      >
        {CATEGORIES.map((c) => {
          const actif = kat === c.slug;
          return (
            <Link
              key={c.slug}
              href={lienCategorie(c.slug)}
              aria-current={actif ? "true" : undefined}
              className={`flex min-h-16 min-w-14 shrink-0 snap-start flex-col items-center justify-end gap-1.5 border-b-2 pb-3 pt-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bleu ${
                actif
                  ? "border-ink text-ink"
                  : "border-transparent text-muted hover:border-hairline hover:text-ink"
              }`}
            >
              <span aria-hidden="true" className={`text-2xl ${actif ? "" : "opacity-70"}`}>
                {c.icone}
              </span>
              <span className="whitespace-nowrap">{c.nom}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mb-4 mt-6 flex items-center justify-between gap-3 sm:mb-5 sm:mt-8">
        <h2 className="text-lg font-medium tracking-tight sm:text-[22px]">
          <span className="tabular-nums">{total}</span> anons
          {filtreActif ? " jwenn" : " ki fèk parèt"}
        </h2>
        {filtreActif && (
          <Link
            href="/"
            className="flex h-11 shrink-0 items-center rounded-btn px-2 text-sm font-semibold text-ink underline hover:text-wouj focus-visible:outline-2 focus-visible:outline-bleu"
          >
            Efase filt yo
          </Link>
        )}
      </div>

      {annonces.length > 0 ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-4">
          {annonces.map((a, i) => (
            <AnnonceCard key={a.id} annonce={a} prioritaire={page === 1 && i < 2} />
          ))}
        </div>
      ) : !filtreActif ? (
        <div className="rounded-card bg-surface-soft p-8 text-center sm:p-10">
          <p className="font-semibold">Poko gen anons sou MachePam.</p>
          <p className="mt-1 text-sm text-muted">Se ou ki ka mete premye a !</p>
          <Link
            href="/mete-anons"
            className="mt-4 inline-flex h-12 items-center rounded-btn bg-wouj px-6 font-medium text-white transition-colors hover:bg-wouj-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Mete yon anons
          </Link>
        </div>
      ) : (
        <div className="rounded-card bg-surface-soft p-8 text-center sm:p-10">
          <p className="font-semibold">Nou pa jwenn okenn anons.</p>
          <p className="mt-1 text-sm text-muted">Eseye chanje filt yo oswa chèche yon lòt mo.</p>
          <Link
            href="/"
            className="mt-4 inline-flex h-11 items-center rounded-btn border border-ink px-5 text-sm font-semibold hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu"
          >
            Wè tout anons yo
          </Link>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Paj yo" className="mt-10 flex items-center justify-center gap-2">
          {page > 1 && (
            <Link href={lienPage(page - 1)} rel="prev" className={lienPagination}>
              <span aria-hidden="true">←</span> Anvan
            </Link>
          )}
          <span className="px-3 text-sm text-muted tabular-nums" aria-current="page">
            Paj {page} / {pages}
          </span>
          {page < pages && (
            <Link href={lienPage(page + 1)} rel="next" className={lienPagination}>
              Apre <span aria-hidden="true">→</span>
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

const lienPagination =
  "flex h-11 items-center gap-1 rounded-full border border-hairline px-4 text-sm font-semibold hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu";
