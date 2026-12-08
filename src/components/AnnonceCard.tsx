import Link from "@/components/Lien";
import type { Annonce } from "@/lib/annonces";
import { formatDate, libellePrix, urlPhoto } from "@/lib/format";
import { trouverCategorie } from "@/lib/haiti";
import { contexte } from "@/lib/i18n";
import { cheminAnnonce } from "@/lib/liens";
import { cheminMiniature } from "@/lib/photos";

// Carte « photo d'abord » : image arrondie, puis quelques lignes d'infos, sans cadre.
// La miniature (320 px, < 15 Ko) est déjà compressée à l'envoi : un simple <img>,
// next/image ajouterait ~6 Ko de JS pour rien (pas d'optimisation serveur).
export default async function AnnonceCard({ annonce, prioritaire = false }: { annonce: Annonce; prioritaire?: boolean }) {
  const { t, langue, lien } = await contexte();
  const categorie = trouverCategorie(annonce.categorie);
  const photo = annonce.photos[0];
  return (
    <Link
      href={lien(cheminAnnonce(annonce))}
      className="group flex min-w-0 flex-col gap-2 rounded-card focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bleu"
    >
      <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-card bg-surface-strong text-5xl transition-shadow group-hover:shadow-float group-focus-visible:shadow-float sm:text-6xl">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniature déjà préparée à l'envoi (src/lib/photos.ts)
          <img
            // CORS : le service worker peut garder la miniature (scripts/service-worker.js)
            crossOrigin="anonymous"
            src={urlPhoto(cheminMiniature(photo))}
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
          <span className="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-canvas px-2.5 py-1 text-[11px] font-semibold text-ink shadow-float sm:left-3 sm:top-3">
            {t.names.categories[categorie.slug] ?? categorie.nom}
          </span>
        )}
      </div>
      <div className="min-w-0 px-0.5 text-sm leading-snug">
        <h3 className="line-clamp-2 break-words font-semibold text-ink">{annonce.titre}</h3>
        <p className="mt-0.5 flex min-w-0 gap-1 text-muted">
          <span className="truncate">{annonce.commune}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{formatDate(annonce.cree_le, langue)}</span>
        </p>
        <p className="mt-1 font-semibold tabular-nums text-ink">
          {libellePrix(annonce, t.common.free, langue)}
        </p>
      </div>
    </Link>
  );
}
