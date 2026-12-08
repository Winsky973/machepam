import Link from "next/link";
import { Suspense } from "react";
import { classeBoutonSecondaire } from "@/components/Champ";
import { cheminSur, exigerConnexion, getProfil } from "@/lib/auth";
import { supabaseServeur } from "@/lib/supabase/server";
import EfaseKont from "./EfaseKont";
import FormProfil from "./FormProfil";

export const metadata = { title: "Pwofil mwen · MachePam" };

type Props = { searchParams: Promise<{ next?: string }> };

export default function Pwofil({ searchParams }: Props) {
  return (
    <main
      id="kontni"
      className="mx-auto w-full max-w-md flex-1 px-[max(1rem,env(safe-area-inset-left))] py-10"
    >
      <h1 className="text-2xl font-bold">Pwofil mwen</h1>
      <Suspense fallback={<div className="mt-6 h-72 rounded-card bg-surface-strong" />}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenu({ searchParams }: Props) {
  const [{ next }, utilisateur] = await Promise.all([searchParams, exigerConnexion("/pwofil")]);
  const [profil, { data: moderateur }] = await Promise.all([
    getProfil(utilisateur.id),
    (await supabaseServeur()).rpc("is_moderator"),
  ]);
  const chemin = next ? cheminSur(next) : "";

  return (
    <>
      <p className="mt-2 text-pretty text-muted">
        {chemin
          ? "Anvan ou pibliye, nou bezwen non ou ak nimewo WhatsApp ou."
          : `Konekte ak ${utilisateur.email ?? "kont ou"}.`}
      </p>
      <div className="mt-6">
        <FormProfil
          nom={profil?.nom ?? ""}
          whatsapp={profil?.whatsapp ? `+${profil.whatsapp}` : ""}
          next={chemin}
        />
      </div>
      {!chemin && moderateur === true && (
        <Link href="/moderasyon" className={`${classeBoutonSecondaire} mt-8 w-full sm:w-auto`}>
          Ale nan moderasyon
        </Link>
      )}
      {/* Pas pendant le passage obligé avant de publier */}
      {!chemin && <EfaseKont />}
    </>
  );
}
