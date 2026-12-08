import Link from "@/components/Lien";
import { notFound } from "next/navigation";
import { Suspense } from "react";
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
    <main
      id="kontni"
      className="mx-auto w-full max-w-7xl flex-1 px-[max(1rem,env(safe-area-inset-left))] py-6 sm:px-6 sm:py-10"
    >
      <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">{t.moderation.title}</h1>
      <Suspense fallback={<div className="mt-6 h-64 rounded-card bg-surface-strong" />}>
        <Contenu searchParams={searchParams} />
      </Suspense>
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
    <span className="inline-flex shrink-0 items-center rounded-full bg-surface-strong px-2.5 py-0.5 text-xs font-semibold text-ink">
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
        <p role="alert" className="mt-4 rounded-card border border-hairline bg-surface-soft px-4 py-3 text-sm text-ink">
          {avis}
        </p>
      )}

      {compteurs.data && <Tableau compteurs={compteurs.data} />}

      {cas.length === 0 ? (
        <p className="mt-8 text-muted">{t.empty}</p>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          {/* Mobile et tablette : le cas choisi passe avant la liste */}
          {choisi && (
            <div className="lg:order-2">
              <Detail cas={choisi} maintenant={maintenant} />
            </div>
          )}
          <ul className="flex flex-col gap-3 lg:order-1" aria-label={t.listLabel}>
            {cas.map((c) => (
              <li key={c.annonce_id}>
                <Link
                  href={lien(`/moderasyon?ka=${c.annonce_id}`)}
                  aria-current={c.annonce_id === choisi?.annonce_id ? "true" : undefined}
                  className={`flex flex-col gap-1.5 rounded-card border p-4 transition-colors hover:bg-surface-soft ${
                    c.annonce_id === choisi?.annonce_id ? "border-ink" : "border-hairline"
                  } ${focus}`}
                >
                  <span className="flex items-center gap-2">
                    <Badge statut={c.statut} />
                    <span className="text-sm text-muted">
                      {remplir(t.reports, { n: c.signalements })} · {depuis(c.premier, maintenant, tout.duration)}
                    </span>
                  </span>
                  <span className="break-words font-semibold text-ink">{c.titre}</span>
                  <span className="text-sm text-muted">{c.vendeur_nom || t.noName}</span>
                </Link>
              </li>
            ))}
          </ul>
          {!choisi && (
            <p className="hidden text-muted lg:order-2 lg:block">{t.pickOne}</p>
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
    <dl className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4">
      {cases.map((c) => (
        <div
          key={c.libelle}
          className={`flex flex-col-reverse rounded-card bg-surface-soft p-3 sm:p-4 ${c.tablette ? "hidden sm:flex" : ""}`}
        >
          <dt className="text-xs text-muted sm:text-sm">{c.libelle}</dt>
          <dd className="text-2xl font-semibold tabular-nums text-ink">{c.valeur}</dd>
        </div>
      ))}
    </dl>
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
    <section aria-labelledby="ka-tit" className="rounded-card border border-hairline p-4 sm:p-6">
      <div className="flex gap-4">
        {cas.photo && (
          // eslint-disable-next-line @next/next/no-img-element -- miniature déjà préparée à l'envoi (src/lib/photos.ts)
          <img
            src={urlPhoto(cheminMiniature(cas.photo))}
            alt=""
            width={96}
            height={96}
            className="h-24 w-24 shrink-0 rounded-btn bg-surface-strong object-cover"
          />
        )}
        <div className="min-w-0">
          <Badge statut={cas.statut} />
          <h2 id="ka-tit" className="mt-1 break-words text-lg font-semibold text-ink">
            {cas.titre}
          </h2>
          <p className="font-semibold tabular-nums">{libellePrix(cas, tout.common.free, langue)}</p>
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

      <h3 className="mt-6 font-semibold text-ink">{remplir(t.reports, { n: cas.signalements })}</h3>
      <ul className="mt-2 divide-y divide-hairline">
        {signalements.map((s) => (
          <li key={s.id} className="py-3">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="font-medium text-ink">{libelleMotif(s.motif, tout)}</span>
              <span className="text-xs text-muted">{depuis(s.cree_le, maintenant, tout.duration)}</span>
            </p>
            {s.commentaire && <p className="mt-1 whitespace-pre-line break-words text-sm text-body">« {s.commentaire} »</p>}
          </li>
        ))}
      </ul>

      <form action={decider.bind(null, cas.annonce_id)} className="mt-6 border-t border-hairline pt-6">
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
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <button type="submit" name="desizyon" value="remete" className={classeBoutonSecondaire}>
            {kache ? t.restore : t.keepOnline}
          </button>
          <button type="submit" name="desizyon" value="kenbe-kache" className={classeBoutonPrincipal}>
            {kache ? t.keepHidden : t.hide}
          </button>
        </div>
        {/* Bannir demande une confirmation : un second bouton, sans JavaScript */}
        <details className="mt-4">
          <summary className={`inline-flex min-h-11 cursor-pointer items-center font-semibold text-danger underline underline-offset-4 ${focus}`}>
            {t.ban}
          </summary>
          <p className="mt-2 text-sm text-body">
            {t.banWarning}
          </p>
          <button
            type="submit"
            name="desizyon"
            value="bani"
            className={`mt-3 flex h-12 items-center justify-center rounded-btn bg-danger px-6 font-semibold text-white transition-opacity hover:opacity-90 ${focus}`}
          >
            {t.banConfirm}
          </button>
        </details>
      </form>
    </section>
  );
}
