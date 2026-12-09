import Link from "@/components/Lien";
import { signalerAnnonce } from "@/app/[langue]/anons/[id]/actions";
import { classeBoutonPrincipal, classeBoutonTexte } from "@/components/Champ";
import { IconeDrapo, IconeFemen } from "@/components/Icones";
import { getUtilisateur } from "@/lib/auth";
import { contexte } from "@/lib/i18n";
import { supabaseServeur } from "@/lib/supabase/server";
import { LONGUEUR_COMMENTAIRE, MOTIFS_SIGNALEMENT } from "@/lib/validation/signalement";

const classeLien = `${classeBoutonTexte} text-[15px]`;

// « Siyale anons sa a », en bas de la fiche. Le formulaire s'ouvre dans un
// popover du navigateur, sans JavaScript : feuille du bas sur mobile, fenêtre
// centrée dès la tablette. Sur un navigateur trop ancien, il s'affiche dans la
// page. Lit la session : à placer derrière un <Suspense>.
export default async function SignalerAnnonce({
  id,
  vendeurId,
  chemin,
}: {
  id: string;
  vendeurId: string;
  chemin: string;
}) {
  const { t: tout, lien } = await contexte();
  const t = tout.report;
  const utilisateur = await getUtilisateur();
  if (!utilisateur) {
    return (
      <Link href={`${lien("/konekte")}?next=${encodeURIComponent(chemin)}`} rel="nofollow" className={classeLien}>
        <IconeDrapo />
        {t.link}
      </Link>
    );
  }
  // Son annonce : rien à signaler
  if (utilisateur.id === vendeurId) return null;

  const supabase = await supabaseServeur();
  const { data: deja } = await supabase.from("signalements").select("id").eq("annonce_id", id).maybeSingle();
  if (deja) return <p className="text-sm text-muted">{t.already}</p>;

  return (
    <>
      <button type="button" popoverTarget="siyale" className={`${classeLien} cursor-pointer`}>
        <IconeDrapo />
        {t.link}
      </button>
      <div
        id="siyale"
        popover="auto"
        aria-labelledby="siyale-tit"
        className="m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[20px] border-0 bg-canvas p-0 text-ink backdrop:bg-ink/45 md:m-auto md:w-[460px] md:rounded-card"
      >
        <form
          action={signalerAnnonce.bind(null, id, chemin)}
          className="flex flex-col gap-3 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-1 md:px-6 md:pb-6"
        >
          <div className="flex h-14 items-center justify-between border-b border-surface-strong">
            <button
              type="button"
              popoverTarget="siyale"
              popoverTargetAction="hide"
              aria-label={tout.common.close}
              className="-ml-2.5 flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-bleu"
            >
              <IconeFemen />
            </button>
            <h2 id="siyale-tit" className="text-[17px] font-bold">
              {t.link}
            </h2>
            <span aria-hidden="true" className="w-11" />
          </div>
          <fieldset>
            <legend className="text-[15px] text-muted">
              {t.question} {t.anonymous}
            </legend>
            <div className="mt-1 flex flex-col">
              {MOTIFS_SIGNALEMENT.map((m, i) => (
                <label key={m} className="flex min-h-12 cursor-pointer items-center gap-3 text-base">
                  <input type="radio" name="motif" value={m} required={i === 0} className="h-[22px] w-[22px] shrink-0 accent-wouj" />
                  {t.reasons[m]}
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor="siyale-detay" className="text-sm font-semibold">
            {t.details}
          </label>
          <textarea
            id="siyale-detay"
            name="commentaire"
            rows={2}
            maxLength={LONGUEUR_COMMENTAIRE}
            className="-mt-1.5 w-full rounded-btn border border-champ bg-canvas px-4 py-3 text-base focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink"
          />
          <button type="submit" className={`${classeBoutonPrincipal} mt-1 h-[52px] w-full`}>
            {t.submit}
          </button>
        </form>
      </div>
    </>
  );
}
