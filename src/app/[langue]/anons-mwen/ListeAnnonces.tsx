import Link from "@/components/Lien";
import BadgeStatut from "@/components/BadgeStatut";
import { classeBoutonPrincipal, classeBoutonSecondaire } from "@/components/Champ";
import type { AnnonceDuVendeur } from "@/lib/annonces";
import { libelleRappel, type StatutAffiche, suiviExpiration, texteExpiration } from "@/lib/cycle";
import { formatDate, libellePrix, urlPhoto } from "@/lib/format";
import { trouverCategorie } from "@/lib/haiti";
import type { Contexte, Messages } from "@/lib/i18n";
import { cheminAnnonce } from "@/lib/liens";
import { cheminMiniature } from "@/lib/photos";
import { remplir } from "@/messages/remplir";
import { changerStatut, renouvelerAnnonce } from "./actions";
import BoutonSupprimer from "./BoutonSupprimer";

// Annonces du vendeur dans Anons mwen : cartes (mobile, tablette), tableau
// (ordinateur) et menu « … ».

const focus = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-bleu";
const elementMenu = `flex min-h-11 w-full items-center rounded-btn px-3 text-left text-sm font-semibold text-ink hover:bg-surface-soft ${focus}`;

export type AnnonceAffichee = Omit<AnnonceDuVendeur, "statut"> & {
  statut: StatutAffiche;
  suivi: ReturnType<typeof suiviExpiration>;
};

export function CarteAnnonce({
  annonce: a,
  klik,
  vues,
  maintenant,
  ctx: { t: tout, langue, lien },
}: {
  annonce: AnnonceAffichee;
  klik: number;
  vues: number;
  maintenant: number;
  ctx: Contexte;
}) {
  const t = tout.myListings;
  const enVerification = enRevue(a);
  const infos =
    a.statut === "aktif"
      ? remplir(t.stats, { vues, n: klik, expiration: texteExpiration(a.expire_le, maintenant, tout.expiry) })
      : texteDate(a, maintenant, { t: tout, langue });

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

      <div className="flex flex-wrap gap-2">
        {/* Encore active : Renouvle prend sa propre ligne, au-dessus de Modifye et Make vann */}
        {a.suivi.renouvelable && (
          <form action={renouvelerAnnonce.bind(null, a.id)} className={a.statut === "aktif" ? "basis-full" : "flex-1"}>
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


// Annonce masquée en attente de la modération
const enRevue = (a: AnnonceAffichee) => a.statut === "ap-verifye" || a.statut === "kache";

// Date à montrer selon le statut : expiration, revue en cours ou publication
function texteDate(a: AnnonceAffichee, maintenant: number, { t, langue }: Pick<Contexte, "t" | "langue">) {
  if (a.statut === "aktif" || a.statut === "ekspire") return texteExpiration(a.expire_le, maintenant, t.expiry);
  if (enRevue(a)) return t.myListings.underReview;
  return remplir(t.myListings.publishedOn, { date: formatDate(a.cree_le, langue) });
}

// Ordinateur : tableau (Anons, Estati, Vizit, Klik WhatsApp, Dat, Aksyon). Les
// annonces en revue ou masquées par l'équipe sont expliquées dans des bandeaux
// sous le tableau.
export function TableauAnnonces({
  annonces,
  klikParAnnonce,
  vuesParAnnonce,
  maintenant,
  ctx,
}: {
  annonces: AnnonceAffichee[];
  klikParAnnonce: Map<string, number>;
  vuesParAnnonce: Map<string, number>;
  maintenant: number;
  ctx: Contexte;
}) {
  const { t: tout, langue, lien } = ctx;
  const t = tout.myListings;
  const entete = "py-3 pr-4 text-[13px] font-semibold text-muted";
  const action = "h-10! whitespace-nowrap px-3.5! text-sm";
  return (
    <div className="mt-2 hidden lg:block">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-hairline">
            <th scope="col" className={entete}>{t.columns.listing}</th>
            <th scope="col" className={entete}>{t.columns.status}</th>
            <th scope="col" className={entete}>{t.columns.views}</th>
            <th scope="col" className={entete}>{t.columns.clicks}</th>
            <th scope="col" className={entete}>{t.columns.date}</th>
            <th scope="col" className={`${entete} pr-0 text-right`}>{t.columns.actions}</th>
          </tr>
        </thead>
        <tbody>
          {annonces.map((a) => (
            <tr key={a.id} className="border-b border-surface-strong align-middle">
              <td className="py-4 pr-4">
                <Link
                  href={lien(a.statut === "aktif" ? cheminAnnonce(a) : `/anons-mwen/${a.id}/modifye`)}
                  className={`flex items-center gap-3.5 rounded-btn ${focus}`}
                >
                  <span className="h-16 w-16 shrink-0 overflow-hidden rounded-[10px] bg-surface-strong">
                    {a.photos[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element -- miniature déjà préparée à l'envoi (src/lib/photos.ts)
                      <img
                        src={urlPhoto(cheminMiniature(a.photos[0]))}
                        alt=""
                        width={64}
                        height={64}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span aria-hidden="true" className="flex h-full items-center justify-center text-2xl">
                        {trouverCategorie(a.categorie)?.icone ?? "📦"}
                      </span>
                    )}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="line-clamp-2 break-words font-semibold text-ink">{a.titre}</span>
                    <span className="font-bold tabular-nums text-ink">{libellePrix(a, tout.common.free, langue)}</span>
                  </span>
                </Link>
              </td>
              <td className="py-4 pr-4">
                <BadgeStatut statut={a.statut} />
              </td>
              <td className="py-4 pr-4 tabular-nums">{vuesParAnnonce.get(a.id) ?? 0}</td>
              <td className="py-4 pr-4 tabular-nums">{klikParAnnonce.get(a.id) ?? 0}</td>
              <td className="py-4 pr-4 text-sm text-muted">
                {/* Bientôt expirée : la pastille de rappel remplace la date */}
                {a.suivi.joursRestants !== null ? (
                  <p className="w-fit rounded-full bg-statut-verifye px-2.5 py-0.5 text-xs font-semibold text-statut-verifye-texte">
                    {libelleRappel(a.suivi.joursRestants, tout.expiry)}
                  </p>
                ) : (
                  <p className="first-letter:uppercase">{texteDate(a, maintenant, ctx)}</p>
                )}
              </td>
              <td className="py-4">
                <div className="flex items-center justify-end gap-2">
                  {a.suivi.renouvelable && (
                    <form action={renouvelerAnnonce.bind(null, a.id)}>
                      <button type="submit" className={`${classeBoutonPrincipal} ${action}`}>
                        {t.renewShort}
                      </button>
                    </form>
                  )}
                  {a.statut === "aktif" && (
                    <>
                      <Link href={lien(`/anons-mwen/${a.id}/modifye`)} className={`${classeBoutonSecondaire} ${action}`}>
                        {t.edit}
                      </Link>
                      <form action={changerStatut.bind(null, a.id, "vann")}>
                        <button type="submit" className={`${classeBoutonSecondaire} ${action}`}>
                          {t.markSold}
                        </button>
                      </form>
                    </>
                  )}
                  <MenuActions annonce={a} t={t} lien={lien} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {annonces.map((a) =>
        enRevue(a) ? (
          <p key={a.id} className="mt-4 rounded-btn bg-statut-verifye px-4 py-3 text-sm leading-normal text-statut-verifye-texte">
            {remplir(t.reviewBanner, { titre: a.titre })}
          </p>
        ) : a.statut === "kache-ekip" ? (
          <p key={a.id} className="mt-4 rounded-btn bg-statut-kache px-4 py-3 text-sm leading-normal text-statut-kache-texte">
            {remplir(t.hiddenBanner, { titre: a.titre })}
          </p>
        ) : null,
      )}
    </div>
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
    <details className="group relative ml-auto lg:ml-0">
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
