import Link from "@/components/Lien";
import { Suspense } from "react";
import { dekonekte } from "@/app/[langue]/auth/actions";
import { IconeAnonsMwen, IconeFavori, IconeKont } from "@/components/Icones";
import MenuDeroulant from "@/components/MenuDeroulant";
import RechercheEntete, { FormRechercheEntete } from "@/components/RechercheEntete";
import { getUtilisateur } from "@/lib/auth";
import { initiales } from "@/lib/format";
import { DEPARTEMENTS } from "@/lib/haiti";
import { contexte } from "@/lib/i18n";
import { supabaseServeur } from "@/lib/supabase/server";

// En-tête de la maquette (docs/maquette.md, « Règles d'adaptation ») :
// - mobile : logo et bouton rond du compte ; le reste est dans la barre du bas
//   (components/NavigationBas) ;
// - tablette : Pibliye yon anons, Favori, Anons mwen, compte ;
// - ordinateur : recherche (Akèy, Chache, fiche), Pibliye yon anons, Favori,
//   compte (Anons mwen est dans son menu).

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu";
const rond = `h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-soft active:bg-surface-strong ${focus}`;
const elementMenu = `flex min-h-11 w-full items-center rounded-btn px-3 text-left text-[15px] text-ink hover:bg-surface-soft ${focus}`;

export default async function Header() {
  const { t: tout, lien } = await contexte();
  const t = tout.header;
  const recherche = {
    action: lien("/"),
    t: {
      prompt: tout.home.searchPrompt,
      placeholder: tout.home.searchPlaceholder,
      where: tout.home.where,
      allHaiti: tout.home.allHaiti,
      search: tout.home.search,
    },
    departements: DEPARTEMENTS.map((d) => ({ slug: d.slug, nom: tout.names.departments[d.slug] ?? d.nom })),
  };
  return (
    <header className="sticky top-0 z-20 border-b border-hairline bg-canvas pt-[env(safe-area-inset-top)]">
      <div className="conteneur flex h-16 items-center justify-between gap-2 md:h-[76px] lg:h-[84px] lg:gap-6">
        <Link
          href={lien("/")}
          translate="no"
          aria-label={t.homeLabel}
          className={`flex h-11 shrink-0 items-center rounded-btn text-[22px] font-bold tracking-tight text-bleu md:text-2xl ${focus}`}
        >
          MachePam
        </Link>
        {/* Ordinateur, sur les pages qui le demandent : recherche dans l'en-tête */}
        <Suspense fallback={<FormRechercheEntete {...recherche} params={[]} />}>
          <RechercheEntete {...recherche} />
        </Suspense>
        <nav aria-label={t.navLabel} className="flex items-center gap-2">
          <Link
            href={lien("/mete-anons")}
            className={`hidden h-11 items-center rounded-full px-4 text-[15px] font-semibold text-ink transition-colors hover:bg-surface-soft active:bg-surface-strong md:flex ${focus}`}
          >
            {t.publish}
          </Link>
          {/* Sans session, /favori et /anons-mwen mènent à Konekte (proxy) */}
          <Link href={lien("/favori")} aria-label={t.favorites} className={`${rond} hidden md:flex`}>
            <IconeFavori className="h-5 w-5" />
          </Link>
          <Link href={lien("/anons-mwen")} aria-label={t.myListings} className={`${rond} hidden md:flex lg:hidden`}>
            <IconeAnonsMwen className="h-5 w-5" />
          </Link>
          {/* Lit la session : affiché juste après le reste de l'en-tête */}
          <Suspense fallback={<span className="block h-11 w-11 md:w-28" />}>
            <Compte />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

// Sans session : « Konekte » (bouton rond sur mobile). Avec session : avatar à
// initiales en bleu, qui ouvre le menu du compte.
async function Compte() {
  const [utilisateur, { t: tout, lien }] = await Promise.all([getUtilisateur(), contexte()]);
  const t = tout.header;

  if (!utilisateur) {
    return (
      <Link
        href={lien("/konekte")}
        className={`flex h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-hairline text-[15px] font-semibold text-ink transition-colors hover:bg-surface-soft active:bg-surface-strong md:px-4 ${focus}`}
      >
        <IconeKont className="h-5 w-5 md:hidden lg:block lg:h-[18px] lg:w-[18px]" />
        <span className="sr-only md:not-sr-only">{t.signIn}</span>
      </Link>
    );
  }

  const supabase = await supabaseServeur();
  const { data: profil } = await supabase.from("profils").select("nom").eq("id", utilisateur.id).maybeSingle();

  return (
    <MenuDeroulant
      libelle={t.myAccount}
      classeBouton={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-bleu text-[15px] font-bold text-white ${focus}`}
      bouton={<span aria-hidden="true">{initiales(profil?.nom, utilisateur.email)}</span>}
    >
      <Link href={lien("/anons-mwen")} className={elementMenu}>
        {t.myListings}
      </Link>
      <Link href={lien("/favori")} className={elementMenu}>
        {t.favorites}
      </Link>
      <Link href={lien("/pwofil")} className={elementMenu}>
        {t.profile}
      </Link>
      <form action={dekonekte} className="mt-1 border-t border-hairline pt-1">
        <button type="submit" className={elementMenu}>
          {t.signOut}
        </button>
      </form>
    </MenuDeroulant>
  );
}
