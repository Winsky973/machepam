import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { dekonekte } from "@/app/auth/actions";
import BadgeStatut from "@/components/BadgeStatut";
import { classeBoutonPrincipal } from "@/components/Champ";
import { type AnnonceDuVendeur, COLONNES_VENDEUR } from "@/lib/annonces";
import { exigerConnexion, getProfil } from "@/lib/auth";
import { heureDeLaRequete, libelleRappel, suiviExpiration } from "@/lib/cycle";
import { lireQuota, messageLimite } from "@/lib/limites";
import { formatDate, libellePrix, urlPhoto } from "@/lib/format";
import { trouverCategorie } from "@/lib/haiti";
import { cheminMiniature } from "@/lib/photos";
import { supabaseServeur } from "@/lib/supabase/server";
import { changerStatut, renouvelerAnnonce } from "./actions";
import BoutonSupprimer from "./BoutonSupprimer";

export const metadata = { title: "Kont mwen · MachePam" };

const bouton =
  "flex h-11 items-center rounded-btn px-3 text-sm font-semibold text-ink transition-colors hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-bleu";

type Props = { searchParams: Promise<{ avi?: string | string[] }> };

export default function AnonsMwen({ searchParams }: Props) {
  return (
    <main
      id="kontni"
      className="mx-auto w-full max-w-3xl flex-1 px-[max(1rem,env(safe-area-inset-left))] py-8 sm:py-10"
    >
      <Suspense fallback={null}>
        <Avis searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="h-96 rounded-card bg-surface-strong" />}>
        <Contenu />
      </Suspense>
    </main>
  );
}

// Retour d'une action refusée par la base (?avi=limit)
async function Avis({ searchParams }: Props) {
  const { avi } = await searchParams;
  const message = avi === "limit" ? messageLimite("MP009", await lireQuota(await supabaseServeur())) : null;
  if (!message) return null;
  return (
    <p role="alert" className="mb-6 rounded-card border border-hairline bg-surface-soft px-4 py-3 text-sm text-ink">
      {message}
    </p>
  );
}

async function Contenu() {
  const utilisateur = await exigerConnexion("/anons-mwen");
  const supabase = await supabaseServeur();
  const [profil, { data }, maintenant] = await Promise.all([
    getProfil(utilisateur.id),
    supabase
      .from("annonces")
      .select(COLONNES_VENDEUR)
      .eq("vendeur_id", utilisateur.id)
      .order("cree_le", { ascending: false }),
    heureDeLaRequete(),
  ]);
  const annonces = (data ?? []).map((a) => ({ ...a, prix: Number(a.prix) })) as AnnonceDuVendeur[];

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Kont mwen</h1>
          <p className="mt-1 break-words text-sm text-muted">
            {profil?.nom || utilisateur.email}
            {profil?.whatsapp && <> · WhatsApp +{profil.whatsapp}</>}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Link href="/pwofil" className={bouton}>
            Modifye pwofil
          </Link>
          <form action={dekonekte}>
            <button type="submit" className={bouton}>
              Dekonekte
            </button>
          </form>
        </div>
      </div>

      <h2 className="mt-8 text-lg font-semibold">
        Anons mwen yo <span className="font-normal text-muted tabular-nums">({annonces.length})</span>
      </h2>

      {annonces.length === 0 ? (
        <div className="mt-4 rounded-card bg-surface-soft p-8 text-center">
          <p className="font-semibold">Ou poko gen okenn anons.</p>
          <Link href="/mete-anons" className={`${classeBoutonPrincipal} mx-auto mt-4 w-fit`}>
            Mete premye anons ou
          </Link>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-hairline">
          {annonces.map((a) => {
            const suivi = suiviExpiration(a, maintenant);
            // Une annonce « aktif » dont la date vient de passer s'affiche déjà comme expirée
            const statut = suivi.expiree ? "ekspire" : a.statut;
            return (
              <li key={a.id} className="flex gap-3 py-4">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-btn bg-surface-strong sm:h-24 sm:w-24">
                  {a.photos[0] ? (
                    <Image
                      src={urlPhoto(cheminMiniature(a.photos[0]))}
                      alt=""
                      width={96}
                      height={96}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span aria-hidden="true" className="flex h-full items-center justify-center text-3xl">
                      {trouverCategorie(a.categorie)?.icone ?? "📦"}
                    </span>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-2 break-words font-semibold">{a.titre}</p>
                    <BadgeStatut statut={statut} />
                  </div>
                  <p className="text-sm text-muted">
                    <span className="tabular-nums">{libellePrix(a)}</span> · {formatDate(a.cree_le)}
                    {statut === "aktif" && <> · jiska {formatDate(a.expire_le)}</>}
                  </p>
                  {suivi.joursRestants !== null && (
                    <p className="mt-1 w-fit rounded-full bg-statut-verifye px-2.5 py-0.5 text-xs font-semibold text-statut-verifye-texte">
                      {libelleRappel(suivi.joursRestants)}
                    </p>
                  )}
                  {statut === "kache" && (
                    <p className="mt-1 text-sm text-muted">Moun siyale anons sa a. Ekip MachePam ap gade l.</p>
                  )}
                  <div className="-ml-3 mt-1 flex flex-wrap items-center">
                    {suivi.renouvelable && (
                      <form action={renouvelerAnnonce.bind(null, a.id)}>
                        <button type="submit" className={`${bouton} text-wouj underline underline-offset-4`}>
                          Renouvle pou 30 jou
                        </button>
                      </form>
                    )}
                    {statut === "aktif" && (
                      <Link href={`/anons/${a.id}`} className={bouton}>
                        Wè
                      </Link>
                    )}
                    <Link href={`/anons-mwen/${a.id}/modifye`} className={bouton}>
                      Modifye
                    </Link>
                    {(statut === "aktif" || statut === "vann") && (
                      <form action={changerStatut.bind(null, a.id, statut === "aktif" ? "vann" : "aktif")}>
                        <button type="submit" className={bouton}>
                          {statut === "aktif" ? "Make l vann" : "Remete l an vant"}
                        </button>
                      </form>
                    )}
                    <BoutonSupprimer id={a.id} titre={a.titre} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
