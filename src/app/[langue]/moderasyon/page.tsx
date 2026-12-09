import Link from "@/components/Lien";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Avis from "@/components/Avis";
import BadgeStatut from "@/components/BadgeStatut";
import { classeBoutonPrincipal, classeBoutonSecondaire } from "@/components/Champ";
import { exigerConnexion } from "@/lib/auth";
import { heureDeLaRequete } from "@/lib/cycle";
import { formatDate, libellePrix, urlPhoto } from "@/lib/format";
import { estIdAnnonce } from "@/lib/kontak";
import { cheminAnnonce } from "@/lib/liens";
import { type CasModeration, type Compteurs, depuis, duree } from "@/lib/moderation";
import { contexte, type Messages } from "@/lib/i18n";
import { remplir } from "@/messages/remplir";
import { cheminMiniature } from "@/lib/photos";
import { supabaseServeur } from "@/lib/supabase/server";
import { decider } from "./actions";

export async function generateMetadata() {
  return { title: (await contexte()).t.moderation.metaTitle, robots: { index: false } };
}

type Props = { searchParams: Promise<{ ka?: string | string[]; fet?: string | string[] }> };

export default async function Moderasyon({ searchParams }: Props) {
  const { t } = await contexte();
  return (
    // Maquette : fond gris clair, cartes blanches ; le fond rejoint le pied de
    // page (-mb-16 compense son mt-16)
    <main id="kontni" className="-mb-16 flex-1 bg-surface-soft pb-24">
      <div className="conteneur pt-5 md:pt-7">
        <h1 className="text-2xl font-bold md:text-[28px]">{t.moderation.title}</h1>
        <Suspense fallback={<div className="mt-6 h-64 rounded-card bg-surface-strong" />}>
          <Contenu searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

const libelleMotif = (slug: string, t: Messages) => (t.report.reasons as Record<string, string>)[slug] ?? slug;

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

async function Badge({ statut }: { statut: CasModeration["statut"] }) {
  const { t } = await contexte();
  return statut === "kache" ? (
    <BadgeStatut statut="kache" />
  ) : (
    <span className="inline-flex shrink-0 items-center rounded-md bg-surface-strong px-2 py-0.5 text-xs font-semibold text-ink">
      {t.moderation.pending}
    </span>
  );
}

async function Contenu({ searchParams }: Props) {
  await exigerConnexion("/moderasyon");
  const supabase = await supabaseServeur();
  // Page réservée : pour un autre compte, elle n'existe pas
  const { data: moderateur } = await supabase.rpc("is_moderator");
  if (moderateur !== true) notFound();

  const [{ ka, fet }, file, compteurs, maintenant] = await Promise.all([
    searchParams,
    supabase.rpc("file_moderation"),
    supabase.rpc("compteurs_moderation").maybeSingle<Compteurs>(),
    heureDeLaRequete(),
  ]);
  if (file.error) throw new Error(`Lecture de la file de modération impossible : ${file.error.message}`);

  const cas = (file.data ?? []) as CasModeration[];
  const choisi = typeof ka === "string" && estIdAnnonce(ka) ? cas.find((c) => c.annonce_id === ka) : undefined;
  const { t: tout, lien } = await contexte();
  const t = tout.moderation;
  const avis = typeof fet === "string" ? (t.notices as Record<string, string>)[fet] : undefined;

  return (
    <>
      {avis && (
        <Avis className="mt-4">{avis}</Avis>
      )}

      {compteurs.data && <Tableau compteurs={compteurs.data} />}

      {cas.length === 0 ? (
        <p className="mt-8 text-muted">{t.empty}</p>
      ) : (
        // Mobile : le cas choisi au-dessus de la liste ; tablette : la liste
        // puis le cas dessous (le lien y descend par #detay) ; ordinateur :
        // liste de 400 px à gauche, cas à droite
        <div className="mt-6 flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:items-start">
          {choisi && (
            <div id="detay" className="scroll-mt-4 md:order-2">
              <Detail cas={choisi} maintenant={maintenant} />
            </div>
          )}
          <ul className="flex flex-col gap-2.5 md:order-1" aria-label={t.listLabel}>
            {cas.map((c) => {
              const actif = c.annonce_id === choisi?.annonce_id;
              return (
                <li key={c.annonce_id}>
                  <Link
                    href={`${lien(`/moderasyon?ka=${c.annonce_id}`)}#detay`}
                    prefetch={false}
                    aria-current={actif ? "true" : undefined}
                    className={`flex gap-3 rounded-card border bg-canvas p-3.5 transition-colors hover:border-ink ${
                      actif ? "border-ink ring-1 ring-ink" : "border-hairline"
                    } ${focus}`}
                  >
                    <Vignette photo={c.photo} taille="h-14 w-14" />
                    <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                      <Badge statut={c.statut} />
                      <span className="break-words text-[15px] font-semibold text-ink">{c.titre}</span>
                      <span className="text-[13px] text-muted">
                        {remplir(t.reports, { n: c.signalements })} · {depuis(c.premier, maintenant, tout.duration)}
                      </span>
                      <span className="text-[13px] text-muted">{c.vendeur_nom || t.noName}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {!choisi && (
            <p className="hidden rounded-card border border-dashed border-hairline bg-canvas p-6 text-muted lg:order-2 lg:block">{t.pickOne}</p>
          )}
        </div>
      )}
    </>
  );
}

async function Tableau({ compteurs }: { compteurs: Compteurs }) {
  const { t: tout } = await contexte();
  const t = tout.moderation.counters;
  const cases = [
    { valeur: String(compteurs.en_attente), libelle: t.pending },
    { valeur: String(compteurs.kache_otomatik), libelle: t.autoHidden },
    {
      valeur: compteurs.tan_mwayen_minit === null ? "—" : duree(compteurs.tan_mwayen_minit, tout.duration),
      libelle: t.averageTime,
    },
    { valeur: String(compteurs.bani_semen), libelle: t.bannedThisWeek, tablette: true },
  ];
  return (
    // Mobile : 3 compteurs ; dès la tablette, les 4
    <dl className="mt-5 grid grid-cols-3 gap-2 md:grid-cols-4 md:gap-4">
      {cases.map((c) => (
        <div
          key={c.libelle}
          className={`flex flex-col-reverse justify-end gap-0.5 rounded-btn border border-hairline bg-canvas px-3 py-2.5 md:rounded-card md:px-5 md:py-4 ${c.tablette ? "hidden md:flex" : ""}`}
        >
          <dt className="text-xs text-muted md:text-sm">{c.libelle}</dt>
          <dd className="text-[22px] font-bold tabular-nums text-ink md:text-[28px]">{c.valeur}</dd>
        </div>
      ))}
    </dl>
  );
}

// Miniature de l'annonce (liste et détail), case grise sans photo
function Vignette({ photo, taille }: { photo: string | null; taille: string }) {
  return photo ? (
    // eslint-disable-next-line @next/next/no-img-element -- miniature déjà préparée à l'envoi (src/lib/photos.ts)
    <img
      src={urlPhoto(cheminMiniature(photo))}
      alt=""
      width={160}
      height={160}
      loading="lazy"
      decoding="async"
      className={`${taille} shrink-0 rounded-[10px] bg-surface-strong object-cover md:rounded-btn`}
    />
  ) : (
    <span aria-hidden="true" className={`${taille} shrink-0 rounded-[10px] bg-surface-strong md:rounded-btn`} />
  );
}

type Signalement = { id: string; motif: string; commentaire: string | null; cree_le: string };

async function Detail({ cas, maintenant }: { cas: CasModeration; maintenant: number }) {
  const { t: tout, langue, lien } = await contexte();
  const t = tout.moderation;
  const supabase = await supabaseServeur();
  // La RLS laisse les modérateurs lire tous les signalements
  const { data } = await supabase
    .from("signalements")
    .select("id,motif,commentaire,cree_le")
    .eq("annonce_id", cas.annonce_id)
    .is("traite_le", null)
    .order("cree_le", { ascending: false });
  const signalements = (data ?? []) as Signalement[];

  const vendeur = [
    cas.vendeur_nom || t.noName,
    cas.vendeur_depuis && remplir(t.memberSince, { date: formatDate(cas.vendeur_depuis, langue) }),
    remplir(t.listingsCount, { n: cas.vendeur_annonces }),
  ]
    .filter(Boolean)
    .join(" · ");
  const kache = cas.statut === "kache";

  return (
    <section aria-labelledby="ka-tit" className="rounded-card border border-hairline bg-canvas p-4 md:p-6">
      <div className="flex gap-4 md:gap-5">
        <Vignette photo={cas.photo} taille="h-24 w-24 md:h-40 md:w-40" />
        <div className="flex min-w-0 flex-col items-start gap-1">
          <Badge statut={cas.statut} />
          <h2 id="ka-tit" className="break-words text-lg font-bold text-ink md:text-[22px]">
            {cas.titre}
          </h2>
          <p className="font-bold tabular-nums md:text-lg">{libellePrix(cas, tout.common.free, langue)}</p>
          <p className="text-sm text-muted">{vendeur}</p>
          {/* Une annonce masquée n'a plus de fiche publique */}
          {!kache && (
            <Link href={lien(cheminAnnonce({ id: cas.annonce_id, titre: cas.titre }))} className={`mt-1 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4 ${focus}`}>
              {t.view}
            </Link>
          )}
        </div>
      </div>

      {cas.description && (
        <p className="mt-4 line-clamp-6 whitespace-pre-line break-words text-sm text-body">{cas.description}</p>
      )}

      <h3 className="mt-5 border-t border-hairline pt-4 font-bold text-ink">{remplir(t.reports, { n: cas.signalements })}</h3>
      <ul className="mt-2.5 flex flex-col gap-2">
        {signalements.map((s) => (
          <li key={s.id} className="rounded-[10px] bg-surface-soft px-3 py-2.5 text-[15px]">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="font-semibold text-ink">{libelleMotif(s.motif, tout)}</span>
              <span className="whitespace-nowrap text-[13px] text-muted">{depuis(s.cree_le, maintenant, tout.duration)}</span>
            </p>
            {s.commentaire && <p className="mt-1 whitespace-pre-line break-words text-sm text-body">« {s.commentaire} »</p>}
          </li>
        ))}
      </ul>

      <form action={decider.bind(null, cas.annonce_id)} className="mt-5 border-t border-hairline pt-4">
        <label htmlFor="ka-not" className="block text-sm font-semibold">
          {t.note}
        </label>
        <textarea
          id="ka-not"
          name="note"
          rows={2}
          maxLength={500}
          className="mt-1.5 w-full rounded-btn border border-champ bg-canvas px-4 py-3 text-base focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink"
        />
        {/* Mobile : boutons côte à côte, « Bani » dessous ; ensuite « Bani » à droite */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button type="submit" name="desizyon" value="remete" className={`${classeBoutonSecondaire} flex-1 px-4 md:flex-none md:px-5`}>
            {kache ? t.restore : t.keepOnline}
          </button>
          <button type="submit" name="desizyon" value="kenbe-kache" className={`${classeBoutonPrincipal} flex-1 px-4 md:flex-none md:px-5`}>
            {kache ? t.keepHidden : t.hide}
          </button>
          {/* Bannir demande une confirmation : un second bouton, sans JavaScript */}
          <details className="basis-full open:basis-full md:ml-auto md:basis-auto">
            <summary className={`inline-flex min-h-11 cursor-pointer list-none items-center px-1 font-semibold text-danger underline underline-offset-4 [&::-webkit-details-marker]:hidden ${focus}`}>
              {t.ban}
            </summary>
            <p className="mt-2 text-sm text-body">{t.banWarning}</p>
            <button
              type="submit"
              name="desizyon"
              value="bani"
              className={`mt-3 flex h-12 items-center justify-center rounded-btn bg-danger px-6 font-semibold text-white transition-opacity hover:opacity-90 ${focus}`}
            >
              {t.banConfirm}
            </button>
          </details>
        </div>
      </form>
    </section>
  );
}
