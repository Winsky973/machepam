import Link from "@/components/Lien";
import { Suspense } from "react";
import { dekonekte } from "@/app/[langue]/auth/actions";
import BadgeStatut from "@/components/BadgeStatut";
import { classeBoutonPrincipal, classeBoutonSecondaire } from "@/components/Champ";
import NavigationBas from "@/components/NavigationBas";
import { type AnnonceDuVendeur, COLONNES_VENDEUR } from "@/lib/annonces";
import { exigerConnexion, getProfil } from "@/lib/auth";
import {
  dansOnglet,
  heureDeLaRequete,
  libelleRappel,
  lireOnglet,
  ONGLETS,
  type Onglet,
  type StatutAffiche,
  suiviExpiration,
  texteExpiration,
} from "@/lib/cycle";
import { formatDate, libellePrix, urlPhoto } from "@/lib/format";
import { trouverCategorie } from "@/lib/haiti";
import { type Contexte, type Messages, contexte } from "@/lib/i18n";
import { remplir } from "@/messages/remplir";
import { cheminAnnonce } from "@/lib/liens";
import { lireQuota, messageLimite } from "@/lib/limites";
import { cheminMiniature } from "@/lib/photos";
import { supabaseServeur } from "@/lib/supabase/server";
import { changerStatut, renouvelerAnnonce } from "./actions";
import BoutonSupprimer from "./BoutonSupprimer";

export async function generateMetadata() {
  return { title: (await contexte()).t.myListings.metaTitle };
}

const focus = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-bleu";
const lienDiscret = `flex h-11 items-center rounded-btn px-3 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft ${focus}`;
const elementMenu = `flex min-h-11 w-full items-center rounded-btn px-3 text-left text-sm font-semibold text-ink hover:bg-surface-soft ${focus}`;

type Params = { avi?: string | string[]; onglet?: string | string[] };
type Props = { searchParams: Promise<Params> };

export default function AnonsMwen({ searchParams }: Props) {
  return (
    <main
      id="kontni"
      className="mx-auto w-full max-w-3xl flex-1 px-[max(1rem,env(safe-area-inset-left))] py-6 sm:py-10"
    >
      <Suspense fallback={null}>
        <Avis searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="h-96 rounded-card bg-surface-strong" />}>
        <Contenu searchParams={searchParams} />
      </Suspense>
      <NavigationBas actif="anons-mwen" />
    </main>
  );
}

// Retour d'une action refusée par la base (?avi=limit, ?avi=bloke pour un compte banni)
async function Avis({ searchParams }: Props) {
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
    <p role="alert" className="mb-6 rounded-card border border-hairline bg-surface-soft px-4 py-3 text-sm text-ink">
      {message}
    </p>
  );
}

async function Contenu({ searchParams }: Props) {
  const utilisateur = await exigerConnexion("/anons-mwen");
  const supabase = await supabaseServeur();
  const [{ onglet: brut }, profil, { data }, { data: kliks }, enRevue, maintenant] = await Promise.all([
    searchParams,
    getProfil(utilisateur.id),
    supabase
      .from("annonces")
      .select(COLONNES_VENDEUR)
      .eq("vendeur_id", utilisateur.id)
      .order("cree_le", { ascending: false }),
    // Totaux de contacts WhatsApp (jamais l'identité des acheteurs)
    supabase.rpc("klik_mes_annonces"),
    // Annonces masquées qui attendent encore la modération (sans les signalements eux-mêmes)
    supabase.rpc("mes_annonces_en_revue"),
    heureDeLaRequete(),
  ]);

  const klikParAnnonce = new Map(
    ((kliks ?? []) as { annonce_id: string; klik: number }[]).map((k) => [k.annonce_id, k.klik]),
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
        <h1 className="text-[26px] font-bold">{t.title}</h1>
        <Link
          href={lien("/mete-anons")}
          aria-label={t.publish}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-wouj text-white transition-colors hover:bg-wouj-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </Link>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-1 text-sm text-muted">
        <p className="min-w-0 break-words">
          {profil?.nom || utilisateur.email}
          {profil?.whatsapp && <> · WhatsApp +{profil.whatsapp}</>}
        </p>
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
          <nav aria-label={t.tabsLabel} className="sans-barre -mx-[max(1rem,env(safe-area-inset-left))] mt-4 overflow-x-auto px-[max(1rem,env(safe-area-inset-left))]">
            <ul className="flex gap-5 border-b border-hairline">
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
            <ul className="mt-2 grid sm:grid-cols-2 sm:gap-x-6">
              {visibles.map((a) => (
                <CarteAnnonce key={a.id} annonce={a} klik={klikParAnnonce.get(a.id) ?? 0} maintenant={maintenant} ctx={ctx} />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

type AnnonceAffichee = Omit<AnnonceDuVendeur, "statut"> & {
  statut: StatutAffiche;
  suivi: ReturnType<typeof suiviExpiration>;
};

function CarteAnnonce({
  annonce: a,
  klik,
  maintenant,
  ctx: { t: tout, langue, lien },
}: {
  annonce: AnnonceAffichee;
  klik: number;
  maintenant: number;
  ctx: Contexte;
}) {
  const t = tout.myListings;
  const enVerification = a.statut === "ap-verifye" || a.statut === "kache";
  const infos =
    a.statut === "aktif"
      ? remplir(t.clicks, { n: klik, expiration: texteExpiration(a.expire_le, maintenant, tout.expiry) })
      : a.statut === "ekspire"
        ? texteExpiration(a.expire_le, maintenant, tout.expiry)
        : enVerification
          ? t.underReview
          : remplir(t.publishedOn, { date: formatDate(a.cree_le, langue) });

  return (
    <li className="flex flex-col gap-3 border-b border-hairline py-4">
      <Link href={lien(a.statut === "aktif" ? cheminAnnonce(a) : `/anons-mwen/${a.id}/modifye`)} className={`flex gap-3.5 rounded-btn ${focus}`}>
        <div className="h-[84px] w-[84px] shrink-0 overflow-hidden rounded-btn bg-surface-strong">
          {a.photos[0] ? (
            // eslint-disable-next-line @next/next/no-img-element -- miniature déjà préparée à l'envoi (src/lib/photos.ts)
            <img
              src={urlPhoto(cheminMiniature(a.photos[0]))}
              alt=""
              width={84}
              height={84}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          ) : (
            <span aria-hidden="true" className="flex h-full items-center justify-center text-3xl">
              {trouverCategorie(a.categorie)?.icone ?? "📦"}
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <BadgeStatut statut={a.statut} />
          <p className="line-clamp-2 break-words font-semibold text-ink">{a.titre}</p>
          <p className="text-[15px] font-bold tabular-nums text-ink">{libellePrix(a, tout.common.free, langue)}</p>
          <p className="text-sm text-muted">{infos}</p>
        </div>
      </Link>

      {a.suivi.joursRestants !== null && (
        <p className="w-fit rounded-full bg-statut-verifye px-2.5 py-0.5 text-xs font-semibold text-statut-verifye-texte">
          {libelleRappel(a.suivi.joursRestants, tout.expiry)}
        </p>
      )}
      {enVerification && (
        <p className="rounded-btn bg-statut-verifye px-3 py-2.5 text-sm leading-snug text-statut-verifye-texte">
          {t.reviewNote}
        </p>
      )}
      {a.statut === "kache-ekip" && (
        <p className="rounded-btn bg-statut-kache px-3 py-2.5 text-sm leading-snug text-statut-kache-texte">
          {t.hiddenNote}
        </p>
      )}

      <div className="flex gap-2">
        {a.suivi.renouvelable && (
          <form action={renouvelerAnnonce.bind(null, a.id)} className="flex-1">
            <button type="submit" className={`${classeBoutonPrincipal} h-11! w-full px-3! text-[15px]`}>
              {t.renew}
            </button>
          </form>
        )}
        {a.statut === "aktif" && (
          <>
            <Link href={lien(`/anons-mwen/${a.id}/modifye`)} className={`${classeBoutonSecondaire} h-11! flex-1 px-3! text-[15px]`}>
              {t.edit}
            </Link>
            <form action={changerStatut.bind(null, a.id, "vann")} className="flex-1">
              <button type="submit" className={`${classeBoutonSecondaire} h-11! w-full px-3! text-[15px]`}>
                {t.markSold}
              </button>
            </form>
          </>
        )}
        <MenuActions annonce={a} t={t} lien={lien} />
      </div>
    </li>
  );
}

// Menu « … » : les actions moins fréquentes. <details> : aucun JavaScript.
function MenuActions({
  annonce: a,
  t,
  lien,
}: {
  annonce: AnnonceAffichee;
  t: Messages["myListings"];
  lien: Contexte["lien"];
}) {
  return (
    <details className="group relative ml-auto">
      <summary
        aria-label={remplir(t.moreActions, { titre: a.titre })}
        className={`flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-btn border border-hairline bg-canvas hover:bg-surface-soft [&::-webkit-details-marker]:hidden ${focus}`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </summary>
      <div className="absolute right-0 z-20 mt-1 flex w-52 flex-col rounded-card border border-hairline bg-canvas p-1 shadow-float">
        {a.statut === "aktif" && (
          <Link href={lien(cheminAnnonce(a))} className={elementMenu}>
            {t.view}
          </Link>
        )}
        {a.statut !== "aktif" && (
          <Link href={lien(`/anons-mwen/${a.id}/modifye`)} className={elementMenu}>
            {t.edit}
          </Link>
        )}
        {a.statut === "vann" && (
          <form action={changerStatut.bind(null, a.id, "aktif")}>
            <button type="submit" className={elementMenu}>
              {t.relist}
            </button>
          </form>
        )}
        <BoutonSupprimer
          id={a.id}
          titre={a.titre}
          className={elementMenu}
          t={{ confirm: t.deleteConfirm, deleting: t.deleting, delete: t.delete }}
        />
      </div>
    </details>
  );
}
