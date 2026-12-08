import Link from "@/components/Lien";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { classeBoutonSecondaire } from "@/components/Champ";
import { lireTaux } from "@/lib/annonces";
import { exigerConnexion, getProfil } from "@/lib/auth";
import { contexte } from "@/lib/i18n";
import { limiteAtteinte, lireQuota } from "@/lib/limites";
import { supabaseServeur } from "@/lib/supabase/server";
import FormNouvelleAnnonce from "./FormNouvelleAnnonce";

export async function generateMetadata() {
  return { title: (await contexte()).t.publish.metaTitle };
}

export default async function MeteAnons() {
  const t = (await contexte()).t.publish;
  return (
    <main
      id="kontni"
      className="mx-auto w-full max-w-xl flex-1 px-[max(1rem,env(safe-area-inset-left))] py-8 sm:py-10"
    >
      <h1 className="text-2xl font-bold">{t.title}</h1>
      <p className="mt-1 text-muted">{t.subtitle}</p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-[36rem] rounded-card bg-surface-strong" />}>
          <Contenu />
        </Suspense>
      </div>
    </main>
  );
}

async function Contenu() {
  const utilisateur = await exigerConnexion("/mete-anons");
  const supabase = await supabaseServeur();
  const [profil, quota, taux, { t, langue, lien }] = await Promise.all([
    getProfil(utilisateur.id),
    lireQuota(supabase),
    lireTaux(),
    contexte(),
  ]);
  // Sans WhatsApp, personne ne pourrait contacter le vendeur
  if (!profil?.whatsapp || !profil.nom) redirect(lien("/pwofil?next=/mete-anons"));

  // Limite déjà atteinte : on le dit avant que le vendeur remplisse tout le formulaire
  const limite = limiteAtteinte(quota, t.limits);
  if (limite) {
    return (
      <div role="status" className="rounded-card bg-surface-soft p-6">
        <p className="font-semibold text-ink">{limite}</p>
        <Link href={lien("/anons-mwen")} className={`${classeBoutonSecondaire} mt-4 w-fit`}>
          {t.publish.goToMyListings}
        </Link>
      </div>
    );
  }
  return <FormNouvelleAnnonce utilisateurId={utilisateur.id} taux={taux} t={t.listingForm} noms={t.names} langue={langue} />;
}
