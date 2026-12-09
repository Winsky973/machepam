import { cache } from "react";
import Link from "@/components/Lien";
import { basculerFavori } from "@/app/[langue]/favori/actions";
import { classeBoutonTexte } from "@/components/Champ";
import { getUtilisateur } from "@/lib/auth";
import { contexte } from "@/lib/i18n";
import { supabaseServeur } from "@/lib/supabase/server";

// Rond blanc posé sur la photo (mobile, tablette) ; « Sove » à côté de
// « Pataje » sur ordinateur.
const classes = {
  rond: "flex h-11 w-11 items-center justify-center rounded-full bg-canvas text-ink shadow-float transition-colors hover:bg-surface-soft active:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu",
  texte: `${classeBoutonTexte} px-3`,
};

function Coeur({ plein }: { plein: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`h-[18px] w-[18px] ${plein ? "fill-wouj text-wouj" : "fill-none"}`}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
    </svg>
  );
}

// La fiche pose le bouton deux fois (photo, en-tête ordinateur) : une seule
// lecture de la session et des favoris par requête.
const lireFavori = cache(async (id: string) => {
  const utilisateur = await getUtilisateur();
  if (!utilisateur) return null;
  const supabase = await supabaseServeur();
  const { data } = await supabase.from("favoris").select("annonce_id").eq("annonce_id", id).maybeSingle();
  return { enFavori: Boolean(data) };
});

// Cœur de la fiche : un formulaire, il marche sans JavaScript. Lit la session :
// à placer derrière un <Suspense>. chemin : adresse de la fiche, sans préfixe de langue.
export default async function BoutonFavori({
  id,
  chemin,
  variante = "rond",
}: {
  id: string;
  chemin: string;
  variante?: "rond" | "texte";
}) {
  const { t: tout, lien } = await contexte();
  const t = tout.favorite;
  const etat = await lireFavori(id);
  // « rond » : icône seule, nommée par aria-label ; « texte » : nommée par « Sove »
  const nom = (libelle: string) => (variante === "rond" ? { "aria-label": libelle } : {});
  const texte = variante === "texte" ? t.save : null;

  if (!etat) {
    return (
      <Link href={`${lien("/konekte")}?next=${encodeURIComponent(chemin)}`} {...nom(t.add)} className={classes[variante]}>
        <Coeur plein={false} />
        {texte}
      </Link>
    );
  }

  return (
    <form action={basculerFavori.bind(null, id, chemin, !etat.enFavori)}>
      <button type="submit" aria-pressed={etat.enFavori} {...nom(etat.enFavori ? t.remove : t.add)} className={classes[variante]}>
        <Coeur plein={etat.enFavori} />
        {texte}
      </button>
    </form>
  );
}
