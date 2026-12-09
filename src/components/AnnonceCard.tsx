import Link from "@/components/Lien";
import BadgeEtat from "@/components/BadgeEtat";
import type { Annonce } from "@/lib/annonces";
import { equivalentPrix, formatDate, libellePrix, urlPhoto } from "@/lib/format";
import { trouverCategorie, trouverDepartement } from "@/lib/haiti";
import { contexte } from "@/lib/i18n";
import { cheminAnnonce } from "@/lib/liens";
import { cheminMiniature } from "@/lib/photos";

// Carte d'annonce de la maquette, en deux versions :
// - « akey » : photo carrée, titre, prix en gras, « commune, département · date »,
//   et la catégorie posée sur la photo ;
// - « chache » : en liste sur mobile (miniature de 104 px), en grille dès la
//   tablette ; ajoute l'équivalent dans l'autre devise (ou « Pri a ka negosye »)
//   et le badge d'état.
// La miniature (320 px, < 15 Ko) est déjà compressée à l'envoi : un simple <img>,
// next/image ajouterait ~6 Ko de JS pour rien (pas d'optimisation serveur).

const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bleu";

// Grille de l'Akèy et de Favori : 2 colonnes (mobile), 3 (tablette), puis des
// colonnes de 208 px au moins (5 sur 1 200 px)
export const classeGrilleAkey =
  "grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-3 md:gap-x-4 md:gap-y-7 lg:grid-cols-[repeat(auto-fill,minmax(208px,1fr))] lg:gap-x-5 lg:gap-y-8";

export default async function AnnonceCard({
  annonce,
  variante = "akey",
  taux = null,
  prioritaire = false,
}: {
  annonce: Annonce;
  variante?: "akey" | "chache";
  taux?: number | null;
  prioritaire?: boolean;
}) {
  const { t, langue, lien } = await contexte();
  const categorie = trouverCategorie(annonce.categorie);
  const departement = trouverDepartement(annonce.departement);
  const lieu = [annonce.commune, departement && (t.names.departments[departement.slug] ?? departement.nom)]
    .filter(Boolean)
    .join(", ");
  const date = formatDate(annonce.cree_le, langue);
  const prix = libellePrix(annonce, t.common.free, langue);
  const chache = variante === "chache";

  // Équivalent indicatif au taux du jour, ou « prix à débattre » quand il n'y a pas d'équivalent
  const equivalent = !annonce.gratuit && taux ? equivalentPrix(annonce.prix, annonce.devise, taux, langue) : null;
  const sousPrix = equivalent
    ? `≈ ${equivalent}`
    : annonce.a_debattre && !annonce.gratuit
      ? t.listing.priceNegotiable
      : null;

  const photo = (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-surface-strong transition-shadow group-hover:shadow-float group-focus-visible:shadow-float ${
        chache
          ? "h-[104px] w-[104px] rounded-btn text-4xl md:aspect-square md:h-auto md:w-full md:rounded-card md:text-6xl"
          : "aspect-square rounded-card text-5xl md:text-6xl"
      }`}
    >
      {annonce.photos[0] ? (
        // eslint-disable-next-line @next/next/no-img-element -- miniature déjà préparée à l'envoi (src/lib/photos.ts)
        <img
          // CORS : le service worker peut garder la miniature (scripts/service-worker.js)
          crossOrigin="anonymous"
          src={urlPhoto(cheminMiniature(annonce.photos[0]))}
          alt=""
          width={320}
          height={320}
          decoding="async"
          loading={prioritaire ? "eager" : "lazy"}
          fetchPriority={prioritaire ? "high" : "auto"}
          className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
        />
      ) : (
        <span aria-hidden="true" className="transition-transform duration-300 motion-safe:group-hover:scale-110">
          {categorie?.icone ?? "📦"}
        </span>
      )}
      {categorie && (
        <span
          className={`absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-canvas px-2.5 py-1 text-[11px] font-semibold text-ink shadow-float md:left-2.5 md:top-2.5 ${
            chache ? "hidden md:block" : ""
          }`}
        >
          {t.names.categories[categorie.slug] ?? categorie.nom}
        </span>
      )}
    </div>
  );

  return (
    <Link
      href={lien(cheminAnnonce(annonce))}
      className={`group flex min-w-0 rounded-card ${focus} ${
        chache ? "gap-3.5 border-b border-surface-strong py-3 md:flex-col md:gap-2 md:border-0 md:py-0" : "flex-col gap-2"
      }`}
    >
      {photo}
      <div className="flex min-w-0 flex-1 flex-col gap-1 px-0.5">
        <h3 className={`line-clamp-2 break-words font-semibold leading-snug text-ink ${chache ? "text-base" : "text-[15px]"}`}>
          {annonce.titre}
        </h3>
        <p className={`font-bold tabular-nums text-ink ${chache ? "text-[17px] md:text-base" : "text-base"}`}>{prix}</p>
        {chache && sousPrix && <p className="text-[13px] tabular-nums text-muted">{sousPrix}</p>}
        <p className="mt-0.5 flex min-w-0 items-center gap-2 text-[13px] text-muted">
          {chache && annonce.etat && <BadgeEtat etat={annonce.etat} noms={t.names.conditions} />}
          <span className="truncate">{chache ? annonce.commune : lieu}</span>
          <span aria-hidden="true" className="-mx-1">
            ·
          </span>
          <span className="shrink-0">{date}</span>
        </p>
      </div>
    </Link>
  );
}
