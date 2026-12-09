import Link from "@/components/Lien";
import { IconeAkey, IconeAnonsMwen, IconeFavori, IconePibliye } from "@/components/Icones";
import { contexte } from "@/lib/i18n";

// Barre de navigation du bas, sur mobile seulement (maquette : Akèy, Favori,
// Pibliye, Anons mwen). Posée par les pages qui l'affichent (Akèy, Favori,
// Anons mwen), avec leur entrée active : aucun JavaScript. globals.css laisse
// la place sous le pied de page (body:has([data-nav-bas])).

type Entree = "akey" | "favori" | "anons-mwen";

export default async function NavigationBas({ actif }: { actif: Entree }) {
  const { t: tout, lien } = await contexte();
  const t = tout.header;
  const entrees = [
    { id: "akey", chemin: "/", libelle: t.home, Icone: IconeAkey },
    { id: "favori", chemin: "/favori", libelle: t.favorites, Icone: IconeFavori },
    { id: "pibliye", chemin: "/mete-anons", libelle: t.publishShort, Icone: IconePibliye },
    { id: "anons-mwen", chemin: "/anons-mwen", libelle: t.myListings, Icone: IconeAnonsMwen },
  ] as const;

  return (
    <nav
      data-nav-bas
      aria-label={t.mainNav}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-canvas pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid h-[72px] grid-cols-4 px-[env(safe-area-inset-left)]">
        {entrees.map(({ id, chemin, libelle, Icone }) => {
          const courant = id === actif;
          return (
            <li key={id} className="flex">
              <Link
                href={lien(chemin)}
                // Préchargement seulement vers l'Akèy depuis une autre page : la page
                // courante est déjà là, et les pages de compte renvoient vers Konekte
                // sans session (octets perdus sur la 3G)
                prefetch={id === "akey" && !courant ? null : false}
                aria-current={courant ? "page" : undefined}
                className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-xs focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bleu ${
                  courant ? "font-semibold text-wouj" : "text-muted hover:text-ink"
                }`}
              >
                <Icone />
                {libelle}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
