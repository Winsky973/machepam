import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { classeBoutonSecondaire } from "@/components/Champ";
import { exigerConnexion, getProfil } from "@/lib/auth";
import { limiteAtteinte, type Quota } from "@/lib/limites";
import { supabaseServeur } from "@/lib/supabase/server";
import { publierAnnonce } from "./actions";
import FormAnnonce from "./FormAnnonce";

export const metadata = { title: "Mete yon anons · MachePam" };

export default function MeteAnons() {
  return (
    <main
      id="kontni"
      className="mx-auto w-full max-w-xl flex-1 px-[max(1rem,env(safe-area-inset-left))] py-8 sm:py-10"
    >
      <h1 className="text-2xl font-bold">Mete yon anons</h1>
      <p className="mt-1 text-muted">Gratis. Achtè yo ap kontakte w dirèkteman sou WhatsApp.</p>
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
  const [profil, { data: quota }] = await Promise.all([
    getProfil(utilisateur.id),
    supabase.rpc("mon_quota").maybeSingle<Quota>(),
  ]);
  // Sans WhatsApp, personne ne pourrait contacter le vendeur
  if (!profil?.whatsapp || !profil.nom) redirect("/pwofil?next=/mete-anons");

  // Limite déjà atteinte : on le dit avant que le vendeur remplisse tout le formulaire
  const limite = limiteAtteinte(quota);
  if (limite) {
    return (
      <div role="status" className="rounded-card bg-surface-soft p-6">
        <p className="font-semibold text-ink">{limite}</p>
        <Link href="/anons-mwen" className={`${classeBoutonSecondaire} mt-4 w-fit`}>
          Ale nan anons mwen yo
        </Link>
      </div>
    );
  }
  return <FormAnnonce dossierPhotos={utilisateur.id} action={publierAnnonce} />;
}
