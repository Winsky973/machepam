import { redirect } from "next/navigation";
import { Suspense } from "react";
import { exigerConnexion, getProfil } from "@/lib/auth";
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
  const profil = await getProfil(utilisateur.id);
  // Sans WhatsApp, personne ne pourrait contacter le vendeur
  if (!profil?.whatsapp || !profil.nom) redirect("/pwofil?next=/mete-anons");
  return <FormAnnonce dossierPhotos={utilisateur.id} action={publierAnnonce} />;
}
