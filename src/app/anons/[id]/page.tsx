import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import BoutonFavori from "@/components/BoutonFavori";
import SignalerAnnonce from "@/components/SignalerAnnonce";
import { lireTaux, trouverAnnonce } from "@/lib/annonces";
import { equivalentPrix, formatDate, libellePrix, urlPhoto } from "@/lib/format";
import { trouverCategorie, trouverDepartement, trouverEtat } from "@/lib/haiti";
import { cheminKontak } from "@/lib/kontak";
import { cheminAnnonce, idDepuisSegment } from "@/lib/liens";
import { OPEN_GRAPH } from "@/lib/site";
import { aTroisTailles, cheminMoyen } from "@/lib/photos";
import { AVIS_SIGNALEMENT } from "@/lib/validation/signalement";

type Props = { params: Promise<{ id: string }> };
type PropsPage = Props & { searchParams: Promise<{ kontak?: string | string[]; siyale?: string | string[] }> };

// Le segment est « titre-<id> » (ou l'ancien « <id> ») : seul l'id compte
function lireAnnonce(params: Props["params"]) {
  return params.then(({ id }) => {
    const idAnnonce = idDepuisSegment(id);
    return idAnnonce ? trouverAnnonce(idAnnonce) : null;
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [annonce, taux] = await Promise.all([lireAnnonce(params), lireTaux()]);
  if (!annonce) return { title: "Anons pa jwenn · MachePam" };

  const departement = trouverDepartement(annonce.departement);
  const prix = libellePrix(annonce);
  const equivalent = annonce.gratuit || !taux ? null : equivalentPrix(annonce.prix, annonce.devise, taux);
  const lieu = [annonce.commune, departement?.nom].filter(Boolean).join(", ");
  // Aperçu WhatsApp : prix et lieu d'abord, puis le début de la description
  const description = [[prix, equivalent && `≈ ${equivalent}`].filter(Boolean).join(" "), lieu, annonce.description]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 200);
  const adresse = cheminAnnonce(annonce);
  const photo = annonce.photos[0];

  return {
    title: `${annonce.titre} · MachePam`,
    description,
    // Ancien lien /anons/<id> ou titre modifié : la même page, déclarée sous l'adresse à jour
    alternates: { canonical: adresse },
    openGraph: {
      ...OPEN_GRAPH,
      url: adresse,
      title: annonce.titre,
      description,
      // Taille moyenne (800 px) : assez pour l'aperçu WhatsApp, légère à charger.
      // Sans photo : l'image MachePam (app/opengraph-image.tsx).
      images: photo
        ? [{ url: urlPhoto(cheminMoyen(photo)), width: aTroisTailles(photo) ? 800 : undefined, alt: annonce.titre }]
        : ["/opengraph-image"],
    },
  };
}

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu";

// La page n'attend pas params elle-même : l'enveloppe s'affiche tout de suite,
// le contenu de l'annonce arrive dans la zone <Suspense>.
export default function PageAnnonce({ params, searchParams }: PropsPage) {
  return (
    <main
      id="kontni"
      className="mx-auto w-full max-w-[1080px] flex-1 px-[max(1rem,env(safe-area-inset-left))] pt-4 sm:px-6 sm:pt-6"
    >
      <Suspense fallback={null}>
        <Avis searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<Squelette />}>
        <Contenu params={params} />
      </Suspense>
    </main>
  );
}

function Squelette() {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        Chajman…
      </p>
      <div className="h-11 w-11 rounded-full bg-surface-strong" />
      <div className="mt-4 h-7 w-3/4 rounded bg-surface-strong" />
      <div className="mt-4 aspect-[4/3] rounded-card bg-surface-strong motion-safe:animate-pulse sm:aspect-[16/9]" />
    </div>
  );
}

// Retour de /kontak/[id] quand WhatsApp n'a pas pu s'ouvrir (?kontak=…),
// ou d'un signalement (?siyale=…)
const AVIS_KONTAK: Record<string, string> = {
  limit: "Ou kontakte twòp vandè nan yon èdtan. Tann yon ti tan epi eseye ankò.",
  "san-nimewo": "Vandè sa a poko mete nimewo WhatsApp li. Eseye ankò pita.",
  ere: "Nou pa t rive louvri WhatsApp. Eseye ankò.",
};

async function Avis({ searchParams }: Pick<PropsPage, "searchParams">) {
  const { kontak, siyale } = await searchParams;
  const avis =
    (typeof kontak === "string" ? AVIS_KONTAK[kontak] : undefined) ??
    (typeof siyale === "string" ? AVIS_SIGNALEMENT[siyale] : undefined);
  if (!avis) return null;
  return (
    <p role="alert" className="mb-4 rounded-card border border-hairline bg-surface-soft px-4 py-3 text-sm text-ink">
      {avis}
    </p>
  );
}

// Lien vers le Route Handler : le numéro du vendeur n'est jamais dans la page.
// Un simple <a> (pas de <Link>) : aucun préchargement, chaque clic est un vrai contact.
function BoutonWhatsApp({ id, className = "" }: { id: string; className?: string }) {
  return (
    <a
      href={cheminKontak(id)}
      rel="nofollow"
      className={`flex h-12 items-center justify-center rounded-btn bg-wouj px-5 font-medium text-white transition-colors hover:bg-wouj-active active:bg-wouj-active ${focus} ${className}`}
    >
      Kontakte sou WhatsApp
    </a>
  );
}

async function Contenu({ params }: Props) {
  const [annonce, taux] = await Promise.all([lireAnnonce(params), lireTaux()]);
  if (!annonce) notFound();

  const categorie = trouverCategorie(annonce.categorie);
  const departement = trouverDepartement(annonce.departement);
  const etat = trouverEtat(annonce.etat);
  const lieu = [annonce.quartier, annonce.commune, departement?.nom].filter(Boolean).join(", ");
  const prix = libellePrix(annonce);
  // Équivalent indicatif dans l'autre devise, au taux saisi pour le jour
  const equivalent = annonce.gratuit || !taux ? null : equivalentPrix(annonce.prix, annonce.devise, taux);
  const discutable = annonce.a_debattre && !annonce.gratuit ? "Pri a ka negosye" : null;
  const sousPrix = [equivalent && `≈ ${equivalent}`, discutable].filter(Boolean).join(" · ") || null;
  const vendeur = annonce.vendeur?.nom || "Vandè";

  return (
    <>
      <div className="flex items-center gap-2">
        <Link
          href="/"
          aria-label="Retounen nan anons yo"
          className={`flex h-11 w-11 items-center justify-center rounded-full bg-surface-strong text-lg text-ink transition-colors hover:bg-hairline active:bg-hairline ${focus}`}
        >
          <span aria-hidden="true">←</span>
        </Link>
        {categorie && (
          <Link href={`/?kat=${categorie.slug}`} className={`flex h-11 items-center rounded-btn px-1 text-sm text-muted hover:text-ink ${focus}`}>
            {categorie.nom}
          </Link>
        )}
        {/* Lit la session : arrive juste après le reste de la fiche */}
        <div className="ml-auto">
          <Suspense fallback={<span className="block h-11 w-11" />}>
            <BoutonFavori id={annonce.id} chemin={cheminAnnonce(annonce)} />
          </Suspense>
        </div>
      </div>

      <h1 className="mt-4 text-pretty break-words text-[22px] font-medium leading-tight tracking-tight sm:text-[26px]">
        {annonce.titre}
      </h1>
      <p className="mt-1 text-sm text-muted">
        {lieu} · Pibliye {formatDate(annonce.cree_le)}
      </p>

      <Galerie photos={annonce.photos} titre={annonce.titre} icone={categorie?.icone ?? "📦"} />

      {/* Prix visible tout de suite sur mobile (la carte de droite n'existe qu'en md+) */}
      <p className="mt-4 text-2xl font-semibold tabular-nums md:hidden">{prix}</p>
      {sousPrix && <p className="text-sm text-muted tabular-nums md:hidden">{sousPrix}</p>}

      <div className="mt-6 grid gap-10 md:mt-8 md:grid-cols-[1fr_340px]">
        <article className="min-w-0">
          <div className="flex items-center gap-4 border-b border-hairline pb-6">
            <div
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-bleu text-lg font-semibold uppercase text-white"
            >
              {vendeur.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="break-words font-semibold">Vandè : {vendeur}</p>
              <p className="text-sm text-muted">
                Kontak dirèk sou WhatsApp
              </p>
            </div>
          </div>

          {etat && (
            <dl className="mt-6 flex gap-2 text-body">
              <dt className="font-semibold text-ink">Eta :</dt>
              <dd>{etat.nom}</dd>
            </dl>
          )}

          {annonce.description && (
            <>
              <h2 className="mt-6 text-xl font-semibold tracking-tight">Deskripsyon</h2>
              <p className="mt-3 whitespace-pre-line break-words leading-relaxed text-body">
                {annonce.description}
              </p>
            </>
          )}

          <div className="mt-8 border-t border-hairline pt-6">
            <h2 className="text-xl font-semibold tracking-tight">Konsèy sekirite</h2>
            <ul className="mt-3 space-y-3 text-body">
              <li className="flex gap-3">
                <span aria-hidden="true">🤝</span>Rankontre vandè a nan yon kote piblik, lajounen.
              </li>
              <li className="flex gap-3">
                <span aria-hidden="true">💵</span>Pa janm voye lajan anvan ou wè sa w ap achte a.
              </li>
              <li className="flex gap-3">
                <span aria-hidden="true">📄</span>Pou yon tè oswa yon kay, verifye papye yo ak yon
                notè.
              </li>
            </ul>
          </div>

          {/* Lit la session : arrive après le reste de la fiche */}
          <div className="mt-6">
            <Suspense fallback={null}>
              <SignalerAnnonce id={annonce.id} vendeurId={annonce.vendeur_id} chemin={cheminAnnonce(annonce)} />
            </Suspense>
          </div>
        </article>

        {/* Grand écran : carte de contact collée en haut au défilement */}
        <aside className="hidden md:block">
          <div className="sticky top-28 rounded-card border border-hairline p-6 shadow-float">
            <p className="text-[22px] font-semibold tabular-nums">{prix}</p>
            {sousPrix && <p className="text-sm text-muted tabular-nums">{sousPrix}</p>}
            <p className="mt-1 text-sm text-muted">{lieu}</p>
            <BoutonWhatsApp id={annonce.id} className="mt-5" />
            <p className="mt-3 text-center text-xs text-muted">
              Mesaj la ap gen tit anons lan ladan l deja.
            </p>
          </div>
        </aside>
      </div>

      {/* Mobile : barre d'action collée en bas de l'écran tant qu'on lit l'annonce */}
      <div className="sticky bottom-0 z-10 -mx-[max(1rem,env(safe-area-inset-left))] mt-8 border-t border-hairline bg-canvas/95 px-[max(1rem,env(safe-area-inset-left))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold tabular-nums">{prix}</p>
            <p className="truncate text-xs text-muted">{lieu}</p>
          </div>
          <BoutonWhatsApp id={annonce.id} className="shrink-0" />
        </div>
      </div>
    </>
  );
}

// Galerie : défilement horizontal au doigt (snap), une photo à la fois.
function Galerie({ photos, titre, icone }: { photos: string[]; titre: string; icone: string }) {
  if (!photos.length) {
    return (
      <div
        aria-hidden="true"
        className="mt-4 flex aspect-[4/3] items-center justify-center rounded-card bg-surface-strong text-7xl sm:mt-5 sm:aspect-[16/9] sm:text-8xl"
      >
        {icone}
      </div>
    );
  }
  return (
    <div className="mt-4 sm:mt-5">
      <ul
        aria-label={`Foto (${photos.length})`}
        tabIndex={photos.length > 1 ? 0 : undefined}
        className="sans-barre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain rounded-card"
      >
        {photos.map((chemin, i) => (
          <li key={chemin} className="relative aspect-[4/3] w-full shrink-0 snap-center overflow-hidden rounded-card bg-surface-strong sm:aspect-[16/9]">
            {/* eslint-disable-next-line @next/next/no-img-element -- tailles déjà préparées à l'envoi (src/lib/photos.ts), choisies par srcSet */}
            <img
              src={urlPhoto(cheminMoyen(chemin))}
              srcSet={
                aTroisTailles(chemin)
                  ? `${urlPhoto(cheminMoyen(chemin))} 800w, ${urlPhoto(chemin)} 1600w`
                  : undefined
              }
              sizes="(min-width: 1080px) 700px, (min-width: 768px) 60vw, 100vw"
              alt={`${titre}, foto ${i + 1} sou ${photos.length}`}
              width={1600}
              height={1200}
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "auto"}
              decoding="async"
              className="h-full w-full object-contain"
            />
            {photos.length > 1 && (
              <span className="absolute bottom-2 right-2 rounded-full bg-ink/75 px-2 py-0.5 text-xs font-semibold text-white tabular-nums">
                {i + 1} / {photos.length}
              </span>
            )}
          </li>
        ))}
      </ul>
      {photos.length > 1 && (
        <p className="mt-1 text-center text-xs text-muted">Glise pou wè lòt foto yo</p>
      )}
    </div>
  );
}
