import Link from "next/link";
import { signalerAnnonce } from "@/app/anons/[id]/actions";
import { classeBoutonPrincipal, classeBoutonTexte } from "@/components/Champ";
import { getUtilisateur } from "@/lib/auth";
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
  const utilisateur = await getUtilisateur();
  if (!utilisateur) {
    return (
      <Link href={`/konekte?next=${encodeURIComponent(chemin)}`} rel="nofollow" className={classeLien}>
        Siyale anons sa a
      </Link>
    );
  }
  // Son annonce : rien à signaler
  if (utilisateur.id === vendeurId) return null;

  const supabase = await supabaseServeur();
  const { data: deja } = await supabase.from("signalements").select("id").eq("annonce_id", id).maybeSingle();
  if (deja) return <p className="text-sm text-muted">Ou te siyale anons sa a deja. Mèsi.</p>;

  return (
    <details className="group">
      <summary className={`${classeLien} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        Siyale anons sa a
      </summary>
      <form
        action={signalerAnnonce.bind(null, id, chemin)}
        className="mt-3 rounded-card border border-hairline p-4 sm:p-5"
      >
        <fieldset>
          <legend className="font-semibold text-ink">Poukisa w ap siyale l?</legend>
          <p className="mt-1 text-sm text-muted">Vandè a pap konnen se ou.</p>
          <div className="mt-3 flex flex-col">
            {MOTIFS_SIGNALEMENT.map((m, i) => (
              <label key={m.slug} className="flex min-h-11 cursor-pointer items-center gap-3 text-body">
                <input type="radio" name="motif" value={m.slug} required={i === 0} className="h-5 w-5 accent-wouj" />
                {m.libelle}
              </label>
            ))}
          </div>
        </fieldset>
        <label htmlFor="siyale-detay" className="mt-3 block text-sm font-semibold">
          Plis detay (si w vle)
        </label>
        <textarea
          id="siyale-detay"
          name="commentaire"
          rows={3}
          maxLength={LONGUEUR_COMMENTAIRE}
          className="mt-1.5 w-full rounded-btn border border-champ bg-canvas px-4 py-3 text-base focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink"
        />
        <button type="submit" className={`${classeBoutonPrincipal} mt-4 w-full sm:w-auto`}>
          Voye siyalman an
        </button>
      </form>
    </details>
  );
}
