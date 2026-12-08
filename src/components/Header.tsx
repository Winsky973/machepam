import Link from "@/components/Lien";
import { Suspense } from "react";
import { getUtilisateur } from "@/lib/auth";
import { contexte } from "@/lib/i18n";

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu";
const lienSecondaire = `flex h-11 items-center rounded-full px-3 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft active:bg-surface-strong ${focus}`;

export default async function Header() {
  const { t: tout, lien } = await contexte();
  const t = tout.header;
  return (
    <header className="sticky top-0 z-20 border-b border-hairline bg-canvas pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-[max(1rem,env(safe-area-inset-left))] sm:h-20 sm:px-6">
        <Link
          href={lien("/")}
          translate="no"
          aria-label={t.homeLabel}
          className={`flex h-11 shrink-0 items-center rounded-btn text-xl font-bold sm:text-2xl tracking-tight ${focus}`}
        >
          <span className="text-bleu">Mache</span>
          <span className="text-wouj">Pam</span>
        </Link>
        <nav aria-label={t.navLabel} className="flex items-center gap-1 sm:gap-2">
          {/* Sans session, /favori mène à Konekte (proxy) */}
          <Link href={lien("/favori")} className={`${lienSecondaire} min-w-11 justify-center`}>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-6 w-6 sm:hidden"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            >
              <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
            </svg>
            <span className="sr-only sm:not-sr-only">{t.favorites}</span>
          </Link>
          {/* Lit la session : affiché juste après le reste de l'en-tête */}
          <Suspense fallback={<span className="h-11 w-20" />}>
            <LienCompte />
          </Suspense>
          <Link
            href={lien("/mete-anons")}
            className={`flex h-11 items-center gap-1.5 rounded-full border border-hairline px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft active:bg-surface-strong ${focus}`}
          >
            <span aria-hidden="true" className="text-lg leading-none">
              +
            </span>
            <span className="sm:hidden">{t.publishShort}</span>
            <span className="hidden sm:inline">{t.publish}</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}

// Mobile : icône seule (texte lu par les lecteurs d'écran) ; grand écran : texte.
async function LienCompte() {
  const [utilisateur, { t: tout, lien }] = await Promise.all([getUtilisateur(), contexte()]);
  const t = tout.header;
  const libelle = utilisateur ? t.myAccount : t.signIn;
  return (
    <Link href={lien(utilisateur ? "/anons-mwen" : "/konekte")} className={`${lienSecondaire} min-w-11 justify-center`}>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-6 w-6 sm:hidden"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
      </svg>
      <span className="sr-only sm:not-sr-only">{libelle}</span>
    </Link>
  );
}
