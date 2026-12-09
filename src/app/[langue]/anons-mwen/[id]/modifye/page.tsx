import Link from "@/components/Lien";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { modifierAnnonce } from "@/app/[langue]/mete-anons/actions";
import Entete from "@/app/[langue]/mete-anons/Entete";
import FormAnnonce from "@/app/[langue]/mete-anons/FormAnnonce";
import { COLONNES, type Annonce } from "@/lib/annonces";
import { exigerConnexion } from "@/lib/auth";
import { contexte } from "@/lib/i18n";
import { supabaseServeur } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await contexte()).t.publish.editMetaTitle };
}

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ModifyeAnons({ params }: Props) {
  const { t: tout, lien } = await contexte();
  const t = tout.publish;
  const entete = (
    <div>
      <Link
        href={lien("/anons-mwen")}
        className="-ml-2 inline-flex h-11 items-center gap-1 rounded-btn px-2 text-sm font-semibold text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-bleu"
      >
        <span aria-hidden="true">←</span> {t.myAccount}
      </Link>
      <Entete titre={t.editTitle} />
    </div>
  );
  return (
    <main id="kontni" className="conteneur flex-1 pb-8 pt-3 md:pb-12 md:pt-5 lg:pt-6">
      <Suspense
        fallback={
          <div className="flex max-w-[680px] flex-col gap-6">
            {entete}
            <div className="h-[36rem] rounded-card bg-surface-strong" />
          </div>
        }
      >
        <Contenu params={params} entete={entete} />
      </Suspense>
    </main>
  );
}

async function Contenu({ params, entete }: Props & { entete: ReactNode }) {
  const [{ id }, utilisateur] = await Promise.all([params, exigerConnexion("/anons-mwen")]);
  if (!UUID.test(id)) notFound();

  // Lecture avec la session : seule une annonce de l'utilisateur est trouvée (RLS + filtre)
  const supabase = await supabaseServeur();
  const { data } = await supabase
    .from("annonces")
    .select(COLONNES)
    .eq("id", id)
    .eq("vendeur_id", utilisateur.id)
    .maybeSingle();
  if (!data) notFound();
  const annonce = data as unknown as Annonce;
  const { t: tout, langue } = await contexte();
  const t = tout.listingForm;

  return (
    <FormAnnonce
      entete={entete}
      dossierPhotos={utilisateur.id}
      action={modifierAnnonce.bind(null, annonce.id)}
      photosInitiales={annonce.photos}
      initiales={{
        titre: annonce.titre,
        description: annonce.description,
        prix: String(Number(annonce.prix)),
        devise: annonce.devise,
        categorie: annonce.categorie,
        departement: annonce.departement,
        commune: annonce.commune,
        etat: annonce.etat ?? "",
        quartier: annonce.quartier ?? "",
        a_debattre: annonce.a_debattre,
        gratuit: annonce.gratuit,
      }}
      libelle={t.save}
      libelleEnCours={t.saving}
      t={t}
      noms={tout.names}
      langue={langue}
    />
  );
}
