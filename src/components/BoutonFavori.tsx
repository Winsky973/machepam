import Link from "@/components/Lien";
import { basculerFavori } from "@/app/[langue]/favori/actions";
import { getUtilisateur } from "@/lib/auth";
import { contexte } from "@/lib/i18n";
import { supabaseServeur } from "@/lib/supabase/server";

const classe =
  "flex h-11 w-11 items-center justify-center rounded-full bg-surface-strong text-ink transition-colors hover:bg-hairline active:bg-hairline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu";

function Coeur({ plein }: { plein: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`h-5 w-5 ${plein ? "fill-wouj text-wouj" : "fill-none"}`}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
    </svg>
  );
}

// Cœur de la fiche : un formulaire, il marche sans JavaScript. Lit la session :
// à placer derrière un <Suspense>. chemin : adresse de la fiche, sans préfixe de langue.
export default async function BoutonFavori({ id, chemin }: { id: string; chemin: string }) {
  const { t: tout, lien } = await contexte();
  const t = tout.favorite;
  const utilisateur = await getUtilisateur();
  if (!utilisateur) {
    return (
      <Link href={`${lien("/konekte")}?next=${encodeURIComponent(chemin)}`} aria-label={t.add} className={classe}>
        <Coeur plein={false} />
      </Link>
    );
  }

  const supabase = await supabaseServeur();
  const { data } = await supabase.from("favoris").select("annonce_id").eq("annonce_id", id).maybeSingle();
  const enFavori = Boolean(data);

  return (
    <form action={basculerFavori.bind(null, id, chemin, !enFavori)}>
      <button
        type="submit"
        aria-pressed={enFavori}
        aria-label={enFavori ? t.remove : t.add}
        className={classe}
      >
        <Coeur plein={enFavori} />
      </button>
    </form>
  );
}
