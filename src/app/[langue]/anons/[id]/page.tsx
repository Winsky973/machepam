import type { Metadata } from "next";
import Link from "@/components/Lien";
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
import { modeEkonomi } from "@/lib/ekonomi-serveur";
import { aTroisTailles, cheminMiniature, cheminMoyen } from "@/lib/photos";
import { type Messages, contexte } from "@/lib/i18n";
import { alternatesLangues, LOCALES_OG } from "@/lib/langues";
import { remplir } from "@/messages/remplir";

type Props = { params: Promise<{ id: string }> };
type PropsPage = Props & {
  searchParams: Promise<{ kontak?: string | string[]; siyale?: string | string[]; foto?: string | string[] }>;
};

// Le segment est « titre-<id> » (ou l'ancien « <id> ») : seul l'id compte
function lireAnnonce(params: Props["params"]) {
  return params.then(({ id }) => {
    const idAnnonce = idDepuisSegment(id);
    return idAnnonce ? trouverAnnonce(idAnnonce) : null;
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [annonce, taux] = await Promise.all([lireAnnonce(params), lireTaux()]);
  const { t, langue, lien } = await contexte();
  if (!annonce) return { title: t.common.notFoundTitle };

  const departement = trouverDepartement(annonce.departement);
  const prix = libellePrix(annonce, t.common.free, langue);
  const equivalent = annonce.gratuit || !taux ? null : equivalentPrix(annonce.prix, annonce.devise, taux, langue);
  const lieu = [annonce.commune, departement && (t.names.departments[departement.slug] ?? departement.nom)]
    .filter(Boolean)
    .join(", ");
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
    // Ancien lien /anons/<id> ou titre modifié : la même page, déclarée sous
    // l'adresse à jour, et ses versions dans les autres langues (hreflang)
    alternates: alternatesLangues(langue, adresse),
    openGraph: {
      ...OPEN_GRAPH,
      locale: LOCALES_OG[langue],
      url: lien(adresse),
      title: annonce.titre,
      description,
      // Taille moyenne (800 px) : assez pour l'aperçu WhatsApp, légère à charger.
      // Sans photo : l'image MachePam de la langue (app/[langue]/opengraph-image.tsx).
      images: photo
        ? [{ url: urlPhoto(cheminMoyen(photo)), width: aTroisTailles(photo) ? 800 : undefined, alt: annonce.titre }]
        : [lien("/opengraph-image/apercu")],
    },
  };
}

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu";

// La page n'attend pas params elle-même : l'enveloppe s'affiche tout de suite,
// le contenu de l'annonce arrive dans la zone <Suspense>.
export default async function PageAnnonce({ params, searchParams }: PropsPage) {
  const { t } = await contexte();
  return (
    <main
      id="kontni"
      className="mx-auto w-full max-w-[1080px] flex-1 px-[max(1rem,env(safe-area-inset-left))] pt-4 sm:px-6 sm:pt-6"
    >
      <Suspense fallback={null}>
        <Avis searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<Squelette texte={t.common.loading} />}>
        <Contenu params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function Squelette({ texte }: { texte: string }) {
  return (
    <div aria-busy="true">
      <p className="sr-only" role="status">
        {texte}
      </p>
      <div className="h-11 w-11 rounded-full bg-surface-strong" />
      <div className="mt-4 h-7 w-3/4 rounded bg-surface-strong" />
      <div className="mt-4 aspect-[4/3] rounded-card bg-surface-strong motion-safe:animate-pulse sm:aspect-[16/9]" />
    </div>
  );
}

// Retour de /kontak/[id] quand WhatsApp n'a pas pu s'ouvrir (?kontak=…),
// ou d'un signalement (?siyale=…)

async function Avis({ searchParams }: Pick<PropsPage, "searchParams">) {
  const [{ kontak, siyale }, { t }] = await Promise.all([searchParams, contexte()]);
  const avis =
    (typeof kontak === "string" ? (t.listing.contactNotices as Record<string, string>)[kontak] : undefined) ??
    (typeof siyale === "string" ? (t.report.notices as Record<string, string>)[siyale] : undefined);
  if (!avis) return null;
  return (
    <p role="alert" className="mb-4 rounded-card border border-hairline bg-surface-soft px-4 py-3 text-sm text-ink">
      {avis}
    </p>
  );
}

// Lien vers le Route Handler : le numéro du vendeur n'est jamais dans la page.
// Un simple <a> (pas de <Link>) : aucun préchargement, chaque clic est un vrai contact.
async function BoutonWhatsApp({ id, className = "" }: { id: string; className?: string }) {
  const { t, lien } = await contexte();
  return (
    <a
      href={lien(cheminKontak(id))}
      rel="nofollow"
      className={`flex h-12 items-center justify-center rounded-btn bg-wouj px-5 font-medium text-white transition-colors hover:bg-wouj-active active:bg-wouj-active ${focus} ${className}`}
    >
      {t.listing.contact}
    </a>
  );
}

async function Contenu({ params, searchParams }: PropsPage) {
  const [annonce, taux, ekonomi, { foto }] = await Promise.all([
    lireAnnonce(params),
    lireTaux(),
    modeEkonomi(),
    searchParams,
  ]);
  if (!annonce) notFound();

  const { t, langue, lien } = await contexte();
  const categorie = trouverCategorie(annonce.categorie);
  const departement = trouverDepartement(annonce.departement);
  const etat = trouverEtat(annonce.etat);
  const nomDepartement = departement && (t.names.departments[departement.slug] ?? departement.nom);
  const lieu = [annonce.quartier, annonce.commune, nomDepartement].filter(Boolean).join(", ");
  const prix = libellePrix(annonce, t.common.free, langue);
  // Équivalent indicatif dans l'autre devise, au taux saisi pour le jour
  const equivalent = annonce.gratuit || !taux ? null : equivalentPrix(annonce.prix, annonce.devise, taux, langue);
  const discutable = annonce.a_debattre && !annonce.gratuit ? t.listing.priceNegotiable : null;
  const sousPrix = [equivalent && `≈ ${equivalent}`, discutable].filter(Boolean).join(" · ") || null;
  const vendeur = annonce.vendeur?.nom || t.listing.seller;

  return (
    <>
      <div className="flex items-center gap-2">
        <Link
          href={lien("/")}
          aria-label={t.listing.back}
          className={`flex h-11 w-11 items-center justify-center rounded-full bg-surface-strong text-lg text-ink transition-colors hover:bg-hairline active:bg-hairline ${focus}`}
        >
          <span aria-hidden="true">←</span>
        </Link>
        {categorie && (
          <Link href={lien(`/?kat=${categorie.slug}`)} className={`flex h-11 items-center rounded-btn px-1 text-sm text-muted hover:text-ink ${focus}`}>
            {t.names.categories[categorie.slug] ?? categorie.nom}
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
        {lieu} · {remplir(t.listing.publishedOn, { date: formatDate(annonce.cree_le, langue) })}
      </p>

      {/* Économie de données : une miniature, les photos en grand sur demande (?foto=tout) */}
      {ekonomi && foto !== "tout" && annonce.photos.length > 0 ? (
        <PhotoLegere
          photo={annonce.photos[0]}
          nombre={annonce.photos.length}
          titre={annonce.titre}
          lienPhotos={`${lien(cheminAnnonce(annonce))}?foto=tout`}
          t={t}
        />
      ) : (
        <Galerie photos={annonce.photos} titre={annonce.titre} icone={categorie?.icone ?? "📦"} t={t.listing} />
      )}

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
              <p className="break-words font-semibold">{remplir(t.listing.sellerLabel, { nom: vendeur })}</p>
              <p className="text-sm text-muted">{t.listing.directContact}</p>
            </div>
          </div>

          {etat && (
            <dl className="mt-6 flex gap-2 text-body">
              <dt className="font-semibold text-ink">{t.listing.condition}</dt>
              <dd>{t.names.conditions[etat.slug] ?? etat.nom}</dd>
            </dl>
          )}

          {annonce.description && (
            <>
              <h2 className="mt-6 text-xl font-semibold tracking-tight">{t.listing.description}</h2>
              <p className="mt-3 whitespace-pre-line break-words leading-relaxed text-body">
                {annonce.description}
              </p>
            </>
          )}

          <div className="mt-8 border-t border-hairline pt-6">
            <h2 className="text-xl font-semibold tracking-tight">{t.listing.safetyTitle}</h2>
            <ul className="mt-3 space-y-3 text-body">
              <li className="flex gap-3">
                <span aria-hidden="true">🤝</span>{t.listing.safetyMeet}
              </li>
              <li className="flex gap-3">
                <span aria-hidden="true">💵</span>{t.listing.safetyMoney}
              </li>
              <li className="flex gap-3">
                <span aria-hidden="true">📄</span>{t.listing.safetyPapers}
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
            <p className="mt-3 text-center text-xs text-muted">{t.listing.messageHint}</p>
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

// Mode économie de données : la miniature (320 px, < 15 Ko) à la place du
// carrousel, et un lien pour voir les photos en grand.
function PhotoLegere({
  photo,
  nombre,
  titre,
  lienPhotos,
  t,
}: {
  photo: string;
  nombre: number;
  titre: string;
  lienPhotos: string;
  t: Messages;
}) {
  return (
    <div className="mt-4 sm:mt-5">
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-card bg-surface-strong sm:aspect-[16/9]">
        {/* eslint-disable-next-line @next/next/no-img-element -- miniature déjà préparée à l'envoi (src/lib/photos.ts) */}
        <img
          crossOrigin="anonymous"
          src={urlPhoto(cheminMiniature(photo))}
          alt={remplir(t.listing.photoAlt, { titre, i: 1, n: nombre })}
          width={320}
          height={320}
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-contain"
        />
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted">
        <p>{t.dataSaver.note}</p>
        <Link
          href={lienPhotos}
          rel="nofollow"
          className={`-mx-1 flex min-h-11 items-center rounded-btn px-1 text-sm font-semibold text-ink underline underline-offset-4 ${focus}`}
        >
          {remplir(t.dataSaver.showPhotos, { n: nombre })}
        </Link>
      </div>
    </div>
  );
}

// Galerie : défilement horizontal au doigt (snap), une photo à la fois.
function Galerie({ photos, titre, icone, t }: { photos: string[]; titre: string; icone: string; t: Messages["listing"] }) {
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
        aria-label={remplir(t.photos, { n: photos.length })}
        tabIndex={photos.length > 1 ? 0 : undefined}
        className="sans-barre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain rounded-card"
      >
        {photos.map((chemin, i) => (
          <li key={chemin} className="relative aspect-[4/3] w-full shrink-0 snap-center overflow-hidden rounded-card bg-surface-strong sm:aspect-[16/9]">
            {/* eslint-disable-next-line @next/next/no-img-element -- tailles déjà préparées à l'envoi (src/lib/photos.ts), choisies par srcSet */}
            <img
              // CORS : le service worker peut garder la photo moyenne (scripts/service-worker.js)
              crossOrigin="anonymous"
              src={urlPhoto(cheminMoyen(chemin))}
              srcSet={
                aTroisTailles(chemin)
                  ? `${urlPhoto(cheminMoyen(chemin))} 800w, ${urlPhoto(chemin)} 1600w`
                  : undefined
              }
              sizes="(min-width: 1080px) 700px, (min-width: 768px) 60vw, 100vw"
              alt={remplir(t.photoAlt, { titre, i: i + 1, n: photos.length })}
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
        <p className="mt-1 text-center text-xs text-muted">{t.swipe}</p>
      )}
    </div>
  );
}
