import Link from "@/components/Lien";
import { redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { classeBoutonSecondaire } from "@/components/Champ";
import { lireTaux } from "@/lib/annonces";
import { exigerConnexion, getProfil } from "@/lib/auth";
import { contexte } from "@/lib/i18n";
import { limiteAtteinte, lireQuota } from "@/lib/limites";
import { supabaseServeur } from "@/lib/supabase/server";
import Entete from "./Entete";
import FormNouvelleAnnonce from "./FormNouvelleAnnonce";

export async function generateMetadata() {
  return { title: (await contexte()).t.publish.metaTitle };
}

export default async function MeteAnons() {
  const t = (await contexte()).t.publish;
  const entete = <Entete titre={t.title} sousTitre={t.subtitle} />;
  return (
    <main id="kontni" className="conteneur flex-1 pb-8 pt-5 md:pb-12 md:pt-7 lg:pt-8">
      <Suspense
        fallback={
          <div className="flex max-w-[680px] flex-col gap-6">
            {entete}
            <div className="h-[36rem] rounded-card bg-surface-strong" />
          </div>
        }
      >
        <Contenu entete={entete} />
      </Suspense>
    </main>
  );
}

async function Contenu({ entete }: { entete: ReactNode }) {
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
      <div className="flex max-w-[680px] flex-col gap-6">
        {entete}
        <div role="status" className="rounded-card bg-surface-soft p-6">
          <p className="font-semibold text-ink">{limite}</p>
          <Link href={lien("/anons-mwen")} className={`${classeBoutonSecondaire} mt-4 w-fit`}>
            {t.publish.goToMyListings}
          </Link>
        </div>
      </div>
    );
  }
  return (
    <FormNouvelleAnnonce
      entete={entete}
      utilisateurId={utilisateur.id}
      taux={taux}
      t={t.listingForm}
      noms={t.names}
      langue={langue}
    />
  );
}
