import Link from "@/components/Lien";
import { signalerAnnonce } from "@/app/[langue]/anons/[id]/actions";
import { classeBoutonPrincipal, classeBoutonTexte } from "@/components/Champ";
import { getUtilisateur } from "@/lib/auth";
import { contexte } from "@/lib/i18n";
import { supabaseServeur } from "@/lib/supabase/server";
import { LONGUEUR_COMMENTAIRE, MOTIFS_SIGNALEMENT } from "@/lib/validation/signalement";

const classeLien = `${classeBoutonTexte} text-sm font-medium text-muted`;

// « Siyale anons sa a », en bas de la fiche. Un <details> et un formulaire :
// il marche sans JavaScript. Lit la session : à placer derrière un <Suspense>.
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
    <details className="group">
      <summary className={`${classeLien} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        {t.link}
      </summary>
      <form
        action={signalerAnnonce.bind(null, id, chemin)}
        className="mt-3 rounded-card border border-hairline p-4 sm:p-5"
      >
        <fieldset>
          <legend className="font-semibold text-ink">{t.question}</legend>
          <p className="mt-1 text-sm text-muted">{t.anonymous}</p>
          <div className="mt-3 flex flex-col">
            {MOTIFS_SIGNALEMENT.map((m, i) => (
              <label key={m} className="flex min-h-11 cursor-pointer items-center gap-3 text-body">
                <input type="radio" name="motif" value={m} required={i === 0} className="h-5 w-5 accent-wouj" />
                {t.reasons[m]}
              </label>
            ))}
          </div>
        </fieldset>
        <label htmlFor="siyale-detay" className="mt-3 block text-sm font-semibold">
          {t.details}
        </label>
        <textarea
          id="siyale-detay"
          name="commentaire"
          rows={3}
          maxLength={LONGUEUR_COMMENTAIRE}
          className="mt-1.5 w-full rounded-btn border border-champ bg-canvas px-4 py-3 text-base focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink"
        />
        <button type="submit" className={`${classeBoutonPrincipal} mt-4 w-full sm:w-auto`}>
          {t.submit}
        </button>
      </form>
    </details>
  );
}
