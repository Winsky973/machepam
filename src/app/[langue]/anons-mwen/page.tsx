import Link from "@/components/Lien";
import { Suspense } from "react";
import { dekonekte } from "@/app/[langue]/auth/actions";
import Avis from "@/components/Avis";
import { classeBoutonPrincipal } from "@/components/Champ";
import NavigationBas from "@/components/NavigationBas";
import { type AnnonceDuVendeur, COLONNES_VENDEUR } from "@/lib/annonces";
import { exigerConnexion, getProfil } from "@/lib/auth";
import {
  dansOnglet,
  heureDeLaRequete,
  lireOnglet,
  ONGLETS,
  type Onglet,
  type StatutAffiche,
  suiviExpiration,
} from "@/lib/cycle";
import { contexte } from "@/lib/i18n";
import { lireQuota, messageLimite } from "@/lib/limites";
import { supabaseServeur } from "@/lib/supabase/server";
import { CarteAnnonce, TableauAnnonces } from "./ListeAnnonces";

export async function generateMetadata() {
  return { title: (await contexte()).t.myListings.metaTitle };
}

const focus = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-bleu";
const lienDiscret = `flex h-11 items-center rounded-btn px-3 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft ${focus}`;

type Params = { avi?: string | string[]; onglet?: string | string[] };
type Props = { searchParams: Promise<Params> };

export default function AnonsMwen({ searchParams }: Props) {
  return (
    <main id="kontni" className="conteneur flex-1 pb-8 pt-4 md:pt-7 lg:pb-12 lg:pt-8">
      <Suspense fallback={null}>
        <AvisRetour searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="h-96 rounded-card bg-surface-strong" />}>
        <Contenu searchParams={searchParams} />
      </Suspense>
      <NavigationBas actif="anons-mwen" />
    </main>
  );
}

// Retour d'une action refusée par la base (?avi=limit, ?avi=bloke pour un compte banni)
async function AvisRetour({ searchParams }: Props) {
  const [{ avi }, { t: tout }] = await Promise.all([searchParams, contexte()]);
  const t = tout.limits;
  const message =
    avi === "limit"
      ? messageLimite("MP009", await lireQuota(await supabaseServeur()), t)
      : avi === "bloke"
        ? messageLimite("MP014", null, t)
        : null;
  if (!message) return null;
  return (
    <Avis ton="attention" className="mb-6">
      {message}
    </Avis>
  );
}

async function Contenu({ searchParams }: Props) {
  const utilisateur = await exigerConnexion("/anons-mwen");
  const supabase = await supabaseServeur();
  const [{ onglet: brut }, profil, { data }, { data: kliks }, { data: vues }, enRevue, maintenant] = await Promise.all([
    searchParams,
    getProfil(utilisateur.id),
    supabase
      .from("annonces")
      .select(COLONNES_VENDEUR)
      .eq("vendeur_id", utilisateur.id)
      .order("cree_le", { ascending: false }),
    // Totaux de contacts WhatsApp (jamais l'identité des acheteurs)
    supabase.rpc("klik_mes_annonces"),
    // Nombre de vues (une par visiteur et par jour), pour le vendeur seulement
    supabase.rpc("vues_mes_annonces"),
    // Annonces masquées qui attendent encore la modération (sans les signalements eux-mêmes)
    supabase.rpc("mes_annonces_en_revue"),
    heureDeLaRequete(),
  ]);

  const klikParAnnonce = new Map(
    ((kliks ?? []) as { annonce_id: string; klik: number }[]).map((k) => [k.annonce_id, k.klik]),
  );
  const vuesParAnnonce = new Map(
    ((vues ?? []) as { annonce_id: string; vues: number }[]).map((v) => [v.annonce_id, v.vues]),
  );
  // En cas d'erreur, toute annonce masquée reste présentée comme en revue
  const idsEnRevue = enRevue.error ? null : new Set((enRevue.data ?? []) as string[]);
  // Statut tel que le vendeur le voit : « aktif » dont la date est passée = expirée,
  // « kache » sans signalement en attente = masquée par décision de la modération
  const annonces = ((data ?? []) as AnnonceDuVendeur[]).map((a) => {
    const suivi = suiviExpiration(a, maintenant);
    const statut: StatutAffiche = suivi.expiree
      ? "ekspire"
      : a.statut === "kache" && idsEnRevue && !idsEnRevue.has(a.id)
        ? "kache-ekip"
        : a.statut;
    return { ...a, prix: Number(a.prix), suivi, statut };
  });

  const onglet = lireOnglet(brut);
  const visibles = annonces.filter((a) => dansOnglet(onglet, a.statut));
  const compte = (id: Onglet) => annonces.filter((a) => dansOnglet(id, a.statut)).length;
  // « N ap verifye l » n'apparaît que s'il y a des annonces dedans
  const onglets = ONGLETS.filter((o) => o.id !== "verifye" || compte("verifye") > 0);
  const ctx = await contexte();
  const { t: tout, lien } = ctx;
  const t = tout.myListings;

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold lg:text-[30px]">{t.title}</h1>
        {/* Mobile et tablette : bouton rond ; ordinateur : bouton avec son libellé */}
        <Link
          href={lien("/mete-anons")}
          aria-label={t.publish}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-wouj text-white transition-colors hover:bg-wouj-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink lg:hidden"
        >
          <Plus />
        </Link>
        <Link href={lien("/mete-anons")} className={`${classeBoutonPrincipal} hidden gap-2 px-5 lg:flex`}>
          <Plus />
          {t.publish}
        </Link>
      </div>
      {/* Ligne du compte (sans le numéro WhatsApp, C7) ; sur ordinateur, ces
          liens sont dans le menu de l'avatar de l'en-tête */}
      <div className="mt-1 flex flex-wrap items-center gap-x-1 text-sm text-muted lg:hidden">
        <p className="min-w-0 break-words">{profil?.nom || utilisateur.email}</p>
        <span aria-hidden="true">·</span>
        <Link href={lien("/pwofil")} className={`${lienDiscret} -mx-2 px-2 text-muted underline underline-offset-4`}>
          {t.profile}
        </Link>
        <form action={dekonekte}>
          <button type="submit" className={`${lienDiscret} px-2 text-muted underline underline-offset-4`}>
            {t.signOut}
          </button>
        </form>
      </div>

      {annonces.length === 0 ? (
        <div className="mt-6 rounded-card bg-surface-soft p-8 text-center">
          <p className="font-semibold">{t.empty}</p>
          <Link href={lien("/mete-anons")} className={`${classeBoutonPrincipal} mx-auto mt-4 w-fit`}>
            {t.publishFirst}
          </Link>
        </div>
      ) : (
        <>
          <nav
            aria-label={t.tabsLabel}
            className="sans-barre -mx-[max(1.25rem,env(safe-area-inset-left))] mt-4 overflow-x-auto px-[max(1.25rem,env(safe-area-inset-left))] md:mx-0 md:px-0 lg:mt-5"
          >
            <ul className="flex gap-5 border-b border-hairline lg:gap-7">
              {onglets.map((o) => {
                const actif = o.id === onglet;
                return (
                  <li key={o.id} className="shrink-0">
                    <Link
                      href={lien(o.id === "tout" ? "/anons-mwen" : `/anons-mwen?onglet=${o.id}`)}
                      aria-current={actif ? "page" : undefined}
                      className={`flex h-11 items-center whitespace-nowrap text-[15px] ${focus} ${
                        actif ? "font-bold text-ink shadow-[inset_0_-2px_0_var(--color-ink)]" : "font-medium text-muted hover:text-ink"
                      }`}
                    >
                      {t.tabs[o.id]} <span className="ml-1 tabular-nums">({compte(o.id)})</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {visibles.length === 0 ? (
            <p className="mt-8 text-center text-muted">{t.emptyTab}</p>
          ) : (
            <>
              {/* Mobile : liste ; tablette : 2 colonnes ; ordinateur : tableau */}
              <ul className="mt-2 grid md:grid-cols-2 md:gap-x-8 lg:hidden">
                {visibles.map((a) => (
                  <CarteAnnonce key={a.id} annonce={a} klik={klikParAnnonce.get(a.id) ?? 0} vues={vuesParAnnonce.get(a.id) ?? 0} maintenant={maintenant} ctx={ctx} />
                ))}
              </ul>
              <TableauAnnonces annonces={visibles} klikParAnnonce={klikParAnnonce} vuesParAnnonce={vuesParAnnonce} maintenant={maintenant} ctx={ctx} />
            </>
          )}
        </>
      )}
    </>
  );
}

const Plus = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
