import Link from "@/components/Lien";
import { Suspense } from "react";
import AnnonceCard from "@/components/AnnonceCard";
import NavigationBas from "@/components/NavigationBas";
import { classeBoutonSecondaire, classeBoutonTexte } from "@/components/Champ";
import { type Annonce, COLONNES } from "@/lib/annonces";
import { exigerConnexion } from "@/lib/auth";
import { contexte } from "@/lib/i18n";
import { supabaseServeur } from "@/lib/supabase/server";
import { basculerFavori } from "./actions";

export async function generateMetadata() {
  return { title: (await contexte()).t.favorites.metaTitle };
}

export default async function Favori() {
  const { t } = await contexte();
  return (
    <main
      id="kontni"
      className="conteneur flex-1 py-6 sm:py-10"
    >
      <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">{t.favorites.title}</h1>
      <Suspense fallback={<div className="mt-6 h-64 rounded-card bg-surface-strong" />}>
        <Liste />
      </Suspense>
      <NavigationBas actif="favori" />
    </main>
  );
}

type Ligne = { annonce_id: string; annonce: (Annonce & { prix: number | string }) | null };

async function Liste() {
  await exigerConnexion("/favori");
  const supabase = await supabaseServeur();
  // La RLS des annonces cache celles qui sont vendues, expirées ou retirées :
  // le favori reste, sans annonce, pour que l'acheteur sache ce qu'elle est devenue
  const { data, error } = await supabase
    .from("favoris")
    .select(`annonce_id,annonce:annonces(${COLONNES})`)
    .order("cree_le", { ascending: false })
    .limit(200);

  if (error) throw new Error(`Lecture des favoris impossible : ${error.message}`);
  const lignes = (data ?? []) as unknown as Ligne[];
  const { t: tout, lien } = await contexte();
  const t = tout.favorites;

  if (lignes.length === 0) {
    return (
      <div className="mt-6 rounded-card bg-surface-soft p-8 text-center sm:p-10">
        <p className="font-semibold">{t.emptyTitle}</p>
        <p className="mt-1 text-sm text-muted">{t.emptyText}</p>
        <Link href={lien("/")} className={`${classeBoutonSecondaire} mx-auto mt-4 w-fit`}>
          {t.browse}
        </Link>
      </div>
    );
  }

  return (
    <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-4">
      {lignes.map(({ annonce_id, annonce }) => (
        <li key={annonce_id} className="flex min-w-0 flex-col gap-1">
          {annonce ? (
            <AnnonceCard annonce={{ ...annonce, prix: Number(annonce.prix) }} />
          ) : (
            <div className="flex aspect-square items-center justify-center rounded-card bg-surface-soft p-4 text-center text-sm text-muted">
              {t.unavailable}
            </div>
          )}
          <form action={basculerFavori.bind(null, annonce_id, "/favori", false)}>
            <button type="submit" className={`${classeBoutonTexte} text-sm`}>
              {t.remove}
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}
