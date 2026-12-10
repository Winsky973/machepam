import type { Metadata } from "next";
import Link from "@/components/Lien";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Avis from "@/components/Avis";
import BoutonFavori from "@/components/BoutonFavori";
import CompterVue from "@/components/CompterVue";
import { classeBoutonPrincipal, classeBoutonTexte } from "@/components/Champ";
import { IconeBouclier, IconeFemen, IconeMesaj, IconePataje, IconeRetour } from "@/components/Icones";
import SignalerAnnonce from "@/components/SignalerAnnonce";
import { lireTaux, trouverAnnonce } from "@/lib/annonces";
import { equivalentPrix, formatDate, initiales, libellePrix, urlPhoto } from "@/lib/format";
import { trouverCategorie, trouverDepartement, trouverEtat } from "@/lib/haiti";
import { cheminKontak } from "@/lib/kontak";
import { cheminAnnonce, idDepuisSegment } from "@/lib/liens";
import { OPEN_GRAPH, urlSite } from "@/lib/site";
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
// Boutons ronds posés sur la photo (mobile, tablette)
const classeRond = `flex h-11 w-11 items-center justify-center rounded-full bg-canvas text-ink shadow-float transition-colors hover:bg-surface-soft active:bg-surface-soft ${focus}`;
// Mobile : la photo va d'un bord à l'autre de l'écran, hors des marges de `conteneur`
const pleineLargeur =
  "max-md:-ml-[max(1.25rem,env(safe-area-inset-left))] max-md:-mr-[max(1.25rem,env(safe-area-inset-right))]";
// Texte sous la photo, remis dans les marges sur mobile
const sousPhoto = "max-md:px-[max(1.25rem,env(safe-area-inset-left))]";

// La page n'attend pas params elle-même : l'enveloppe s'affiche tout de suite,
// le contenu de l'annonce arrive dans la zone <Suspense>.
export default async function PageAnnonce({ params, searchParams }: PropsPage) {
  const { t } = await contexte();
  return (
    <main id="kontni" className="conteneur flex-1 md:pt-6">
      {/* Ordinateur : la recherche de l'en-tête s'affiche sur cette page */}
      <div data-recherche-entete hidden />
      <Suspense fallback={null}>
        <AvisRetour searchParams={searchParams} />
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
      <div className={`aspect-[4/3] bg-surface-strong motion-safe:animate-pulse md:aspect-auto md:h-[420px] md:rounded-card lg:h-[408px] ${pleineLargeur}`} />
      <div className="mt-5 h-7 w-3/4 rounded bg-surface-strong" />
      <div className="mt-3 h-4 w-1/2 rounded bg-surface-strong" />
    </div>
  );
}

// Retour de /kontak/[id] quand WhatsApp n'a pas pu s'ouvrir (?kontak=…),
// ou d'un signalement (?siyale=…)

async function AvisRetour({ searchParams }: Pick<PropsPage, "searchParams">) {
  const [{ kontak, siyale }, { t }] = await Promise.all([searchParams, contexte()]);
  const avis =
    (typeof kontak === "string" ? (t.listing.contactNotices as Record<string, string>)[kontak] : undefined) ??
    (typeof siyale === "string" ? (t.report.notices as Record<string, string>)[siyale] : undefined);
  if (!avis) return null;
  return <Avis className="my-4 md:mt-0">{avis}</Avis>;
}

// Lien vers le Route Handler : le numéro du vendeur n'est jamais dans la page.
// Un simple <a> (pas de <Link>) : aucun préchargement, chaque clic est un vrai contact.
async function BoutonWhatsApp({ id, className = "" }: { id: string; className?: string }) {
  const { t, lien } = await contexte();
  return (
    <a href={lien(cheminKontak(id))} rel="nofollow" className={`${classeBoutonPrincipal} gap-2 px-5 ${className}`}>
      <IconeMesaj />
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
  const nomCategorie = categorie && (t.names.categories[categorie.slug] ?? categorie.nom);
  const nomDepartement = departement && (t.names.departments[departement.slug] ?? departement.nom);
  // « Delmas 33 · Delmas, Lwès » : quartier, puis commune et département
  const lieu = [annonce.quartier, [annonce.commune, nomDepartement].filter(Boolean).join(", ")]
    .filter(Boolean)
    .join(" · ");
  const prix = libellePrix(annonce, t.common.free, langue);
  // Équivalent indicatif dans l'autre devise, au taux saisi pour le jour
  const equivalent = annonce.gratuit || !taux ? null : equivalentPrix(annonce.prix, annonce.devise, taux, langue);
  const discutable = annonce.a_debattre && !annonce.gratuit;
  const nomVendeur = annonce.vendeur?.nom || t.listing.seller;
  const chemin = cheminAnnonce(annonce);
  // Pataje : lien de partage WhatsApp sans destinataire (aucun numéro), 0 JS
  const partage = `https://wa.me/?text=${encodeURIComponent(
    remplir(t.listing.shareText, { titre: annonce.titre, url: `${urlSite()}${lien(chemin)}` }),
  )}`;
  const puce = "rounded-md bg-surface-strong px-2.5 py-1.5 text-[13px] font-semibold lg:px-3 lg:text-sm";

  return (
    <>
      {/* Nombre de vues, montré au vendeur seulement (Anons mwen) */}
      <CompterVue id={annonce.id} />
      <div className="flex flex-col">
        {/* Ordinateur : fil d'Ariane */}
        <nav aria-label={t.listing.breadcrumb} className="mb-6 hidden text-sm text-muted lg:block">
          <ol className="flex flex-wrap items-center gap-x-1.5">
            <li>
              <Link href={lien("/")} className={`underline underline-offset-2 hover:text-ink ${focus}`}>
                {t.header.home}
              </Link>
            </li>
            {categorie && (
              <li className="flex items-center gap-x-1.5">
                <span aria-hidden="true">›</span>
                <Link href={lien(`/?kat=${categorie.slug}`)} className={`underline underline-offset-2 hover:text-ink ${focus}`}>
                  {nomCategorie}
                </Link>
              </li>
            )}
            <li aria-current="page" className="flex min-w-0 items-center gap-x-1.5">
              <span aria-hidden="true">›</span>
              <span className="truncate">{annonce.titre}</span>
            </li>
          </ol>
        </nav>

        {/* Titre : sous la photo sur mobile et tablette, au-dessus sur ordinateur */}
        <div className="mt-5 md:mt-7 lg:mt-0 lg:flex lg:items-end lg:justify-between lg:gap-4">
          <div className="min-w-0">
            <h1 className="text-pretty break-words text-2xl font-bold leading-tight md:text-[28px] lg:text-[30px]">
              {annonce.titre}
            </h1>
            <p className="mt-1.5 text-[15px] text-muted">
              {lieu} · {remplir(t.listing.publishedOn, { date: formatDate(annonce.cree_le, langue) })}
            </p>
          </div>
          <div className="hidden shrink-0 items-center gap-1 lg:flex">
            {/* Ordinateur : WhatsApp Web dans un autre onglet, la fiche reste ouverte */}
            <a href={partage} target="_blank" rel="noopener nofollow" className={`${classeBoutonTexte} px-3`}>
              <IconePataje />
              {t.listing.share}
            </a>
            {/* Lit la session : arrive juste après le reste de la fiche */}
            <Suspense fallback={<span className="block h-11 w-24" />}>
              <BoutonFavori id={annonce.id} chemin={chemin} variante="texte" />
            </Suspense>
          </div>
        </div>

        <div className={`relative max-lg:order-first lg:mt-6 ${pleineLargeur}`}>
          {/* Économie de données : une miniature, les photos en grand sur demande (?foto=tout) */}
          {ekonomi && foto !== "tout" && annonce.photos.length > 0 ? (
            <PhotoLegere
              photo={annonce.photos[0]}
              nombre={annonce.photos.length}
              titre={annonce.titre}
              lienPhotos={`${lien(chemin)}?foto=tout`}
              t={t}
            />
          ) : (
            <Galerie photos={annonce.photos} titre={annonce.titre} icone={categorie?.icone ?? "📦"} t={t} />
          )}

          {/* Mobile et tablette : retour, partage et favori posés sur la photo */}
          <Link href={lien("/")} aria-label={t.listing.back} className={`absolute left-4 top-4 md:left-5 md:top-5 lg:hidden ${classeRond}`}>
            <IconeRetour />
          </Link>
          <div className="absolute right-4 top-4 flex gap-2.5 md:right-5 md:top-5 lg:hidden">
            {/* Même onglet : le téléphone ouvre wa.me dans l'application WhatsApp
                et la fiche reste derrière (un nouvel onglet resterait ouvert au retour) */}
            <a href={partage} rel="nofollow" aria-label={t.listing.share} className={classeRond}>
              <IconePataje />
            </a>
            <Suspense fallback={<span className="block h-11 w-11 rounded-full bg-canvas shadow-float" />}>
              <BoutonFavori id={annonce.id} chemin={chemin} />
            </Suspense>
          </div>
        </div>
      </div>

      <div className="mt-5 md:mt-7 md:flex md:items-start md:gap-8 lg:mt-8 lg:gap-12">
        <article className="flex min-w-0 flex-1 flex-col gap-5 lg:gap-6">
          {/* Mobile : le prix sous le titre (la carte de droite n'existe qu'en md+) */}
          <p className="-mt-1 flex flex-wrap items-baseline gap-x-2.5 md:hidden">
            <span className="text-[26px] font-bold tabular-nums">{prix}</span>
            {equivalent && <span className="text-[15px] text-muted tabular-nums">≈ {equivalent}</span>}
          </p>

          {(etat || categorie || discutable) && (
            <ul className="flex flex-wrap gap-2">
              {etat && <li className={puce}>{t.names.conditions[etat.slug] ?? etat.nom}</li>}
              {categorie && (
                <li className="flex">
                  {/* Zone de toucher agrandie à 44 px sans grossir la puce */}
                  <Link
                    href={lien(`/?kat=${categorie.slug}`)}
                    className={`relative ${puce} before:absolute before:inset-x-0 before:-inset-y-2 hover:underline ${focus}`}
                  >
                    {nomCategorie}
                  </Link>
                </li>
              )}
              {discutable && <li className={puce}>{t.listing.priceNegotiable}</li>}
            </ul>
          )}

          {annonce.description && (
            <section className="border-t border-hairline pt-5 lg:pt-6">
              <h2 className="text-lg font-bold lg:text-xl">{t.listing.description}</h2>
              <p className="mt-2 max-w-[640px] whitespace-pre-line break-words leading-relaxed">{annonce.description}</p>
            </section>
          )}

          <div className="flex items-center gap-3.5 border-t border-hairline pt-5 lg:gap-4 lg:pt-6">
            <span
              aria-hidden="true"
              className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-bleu text-lg font-bold text-white lg:h-14 lg:w-14 lg:text-xl"
            >
              {initiales(nomVendeur)}
            </span>
            <div className="min-w-0">
              <p className="break-words font-semibold lg:text-[17px]">{remplir(t.listing.sellerLabel, { nom: nomVendeur })}</p>
              <p className="text-[13px] text-muted lg:text-sm">{t.listing.directContact}</p>
            </div>
          </div>

          <ConseilsSecurite t={t.listing} className="md:hidden" />

          {/* Lit la session : arrive après le reste de la fiche */}
          <div className="lg:border-t lg:border-hairline lg:pt-6">
            <Suspense fallback={null}>
              <SignalerAnnonce id={annonce.id} vendeurId={annonce.vendeur_id} chemin={chemin} />
            </Suspense>
          </div>
        </article>

        {/* Tablette et ordinateur : carte de contact collée en haut au défilement */}
        <aside className="sticky top-24 hidden w-[300px] shrink-0 flex-col gap-4 md:flex lg:w-[360px]">
          <div className="flex flex-col gap-3.5 rounded-card border border-hairline p-5 shadow-float lg:gap-4 lg:p-6">
            <p className="flex flex-col lg:flex-row lg:flex-wrap lg:items-baseline lg:gap-x-2.5">
              <span className="text-[26px] font-bold tabular-nums lg:text-[28px]">{prix}</span>
              {equivalent && <span className="text-[15px] text-muted tabular-nums">≈ {equivalent}</span>}
            </p>
            <BoutonWhatsApp id={annonce.id} className="h-[52px] lg:h-14 lg:text-[17px]" />
            <p className="text-center text-[13px] text-muted lg:text-sm">
              {t.listing.messageHint} {t.listing.numberHidden}
            </p>
          </div>
          <ConseilsSecurite t={t.listing} />
        </aside>
      </div>

      {/* Mobile : barre d'action collée en bas de l'écran tant qu'on lit l'annonce */}
      <div className={`sticky bottom-0 z-10 mt-8 border-t border-hairline bg-canvas/95 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 backdrop-blur md:hidden ${pleineLargeur} ${sousPhoto}`}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold tabular-nums">{prix}</p>
            <p className="truncate text-[13px] text-muted">{lieu}</p>
          </div>
          <BoutonWhatsApp id={annonce.id} className="h-[52px] shrink-0" />
        </div>
      </div>
    </>
  );
}

// Konsèy sekirite : dans la fiche sur mobile, sous la carte de contact ensuite
function ConseilsSecurite({ t, className = "" }: { t: Messages["listing"]; className?: string }) {
  return (
    <section className={`rounded-card border border-hairline p-4 md:px-5 ${className}`}>
      <h2 className="flex items-center gap-2 text-base font-bold">
        <IconeBouclier className="h-[18px] w-[18px] text-bleu" />
        {t.safetyTitle}
      </h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] leading-relaxed md:text-sm lg:text-[15px]">
        <li>{t.safetyMeet}</li>
        <li>{t.safetyMoney}</li>
        <li>{t.safetyPapers}</li>
      </ul>
    </section>
  );
}

// Mode économie de données : la miniature (320 px, < 15 Ko) à la place des
// photos, et un lien pour les voir en grand.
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
    <div>
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-surface-strong md:aspect-auto md:h-[420px] md:rounded-card lg:h-[408px]">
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
      <div className={`mt-1 flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted ${sousPhoto}`}>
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

// Place de chaque photo dans la galerie : une grande et deux petites sur
// tablette, une grande et quatre petites sur ordinateur ; les cases restantes
// s'élargissent quand il y a moins de photos.
function classeTuile(i: number, n: number) {
  if (n === 1) return "md:col-span-3 md:row-span-2 lg:col-span-4";
  if (i === 0) return "md:col-span-2 md:row-span-2";
  if (i >= 5) return "md:hidden";
  const tablette = i >= 3 ? "md:hidden lg:block" : n === 2 ? "md:row-span-2" : "";
  const ordinateur = n === 2 ? "lg:col-span-2 lg:row-span-2" : n === 3 || (n === 4 && i === 1) ? "lg:col-span-2" : "";
  return `${tablette} ${ordinateur}`;
}

// Galerie : sur mobile, défilement horizontal au doigt (snap), une photo à la
// fois ; dès la tablette, une grille et « Wè N foto yo », qui les ouvre toutes
// dans un popover du navigateur (photos chargées à l'ouverture seulement).
function Galerie({ photos, titre, icone, t }: { photos: string[]; titre: string; icone: string; t: Messages }) {
  const n = photos.length;
  if (!n) {
    return (
      <div
        aria-hidden="true"
        className="flex aspect-[4/3] items-center justify-center bg-surface-strong text-7xl md:aspect-auto md:h-[420px] md:rounded-card md:text-8xl lg:h-[408px]"
      >
        {icone}
      </div>
    );
  }
  const source = (chemin: string) => ({
    // CORS : le service worker peut garder la photo moyenne (scripts/service-worker.js)
    crossOrigin: "anonymous" as const,
    src: urlPhoto(cheminMoyen(chemin)),
    srcSet: aTroisTailles(chemin) ? `${urlPhoto(cheminMoyen(chemin))} 800w, ${urlPhoto(chemin)} 1600w` : undefined,
    width: 1600,
    height: 1200,
    decoding: "async" as const,
  });
  return (
    <div>
      <ul
        aria-label={remplir(t.listing.photos, { n })}
        tabIndex={n > 1 ? 0 : undefined}
        className={`sans-barre flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain md:grid md:h-[420px] md:grid-cols-3 md:grid-rows-2 md:gap-1.5 md:overflow-hidden md:rounded-card lg:h-[408px] lg:grid-cols-4 lg:gap-2 ${focus}`}
      >
        {photos.map((chemin, i) => (
          <li
            key={chemin}
            className={`relative aspect-[4/3] w-full shrink-0 snap-center bg-surface-strong md:aspect-auto md:w-auto ${classeTuile(i, n)}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- tailles déjà préparées à l'envoi (src/lib/photos.ts), choisies par srcSet */}
            <img
              {...source(chemin)}
              sizes={
                i === 0
                  ? "(min-width: 1024px) 560px, (min-width: 768px) 66vw, 100vw"
                  : "(min-width: 1024px) 280px, (min-width: 768px) 33vw, 100vw"
              }
              alt={remplir(t.listing.photoAlt, { titre, i: i + 1, n })}
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "auto"}
              className={`h-full w-full object-contain ${n > 1 ? "md:object-cover" : ""}`}
            />
            {n > 1 && (
              <span className="absolute bottom-4 right-4 rounded-lg bg-ink/75 px-2.5 py-1 text-[13px] font-semibold text-white tabular-nums md:hidden">
                {i + 1} / {n}
              </span>
            )}
          </li>
        ))}
      </ul>
      {n > 1 && (
        <>
          <p className={`mt-1 text-center text-xs text-muted md:hidden ${sousPhoto}`}>{t.listing.swipe}</p>
          <button
            type="button"
            popoverTarget="foto-yo"
            className={`absolute bottom-4 right-4 hidden h-10 items-center rounded-[10px] border border-ink bg-canvas px-3.5 text-sm font-semibold text-ink hover:bg-surface-soft md:flex ${focus}`}
          >
            {remplir(t.listing.allPhotos, { n })}
          </button>
          <div
            id="foto-yo"
            popover="auto"
            aria-labelledby="foto-yo-tit"
            className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain border-0 bg-canvas p-0 text-ink"
          >
            <div className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-surface-strong bg-canvas px-3">
              <button
                type="button"
                popoverTarget="foto-yo"
                popoverTargetAction="hide"
                aria-label={t.common.close}
                className={`flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-soft ${focus}`}
              >
                <IconeFemen />
              </button>
              <h2 id="foto-yo-tit" className="text-[17px] font-bold">
                {remplir(t.listing.photos, { n })}
              </h2>
            </div>
            <ul className="mx-auto flex max-w-[900px] flex-col gap-3 p-5">
              {photos.map((chemin, i) => (
                <li key={chemin} className="bg-surface-strong">
                  {/* eslint-disable-next-line @next/next/no-img-element -- tailles déjà préparées à l'envoi (src/lib/photos.ts), choisies par srcSet */}
                  <img
                    {...source(chemin)}
                    sizes="(min-width: 940px) 900px, 100vw"
                    alt={remplir(t.listing.photoAlt, { titre, i: i + 1, n })}
                    loading="lazy"
                    className="h-auto w-full object-contain"
                  />
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
