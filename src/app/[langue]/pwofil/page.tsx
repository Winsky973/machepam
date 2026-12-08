import Link from "@/components/Lien";
import { Suspense } from "react";
import { classeBoutonSecondaire } from "@/components/Champ";
import { cheminSur, exigerConnexion, getProfil } from "@/lib/auth";
import { contexte } from "@/lib/i18n";
import { remplir } from "@/messages/remplir";
import { supabaseServeur } from "@/lib/supabase/server";
import EfaseKont from "./EfaseKont";
import FormProfil from "./FormProfil";

export async function generateMetadata() {
  return { title: (await contexte()).t.profile.metaTitle };
}

type Props = { searchParams: Promise<{ next?: string }> };

export default async function Pwofil({ searchParams }: Props) {
  const { t } = await contexte();
  return (
    <main
      id="kontni"
      className="mx-auto w-full max-w-md flex-1 px-[max(1rem,env(safe-area-inset-left))] py-10"
    >
      <h1 className="text-2xl font-bold">{t.profile.title}</h1>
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
  const { t: tout, lien } = await contexte();
  const t = tout.profile;

  return (
    <>
      <p className="mt-2 text-pretty text-muted">
        {chemin ? t.beforePublishing : remplir(t.signedInAs, { email: utilisateur.email ?? t.yourAccount })}
      </p>
      <div className="mt-6">
        <FormProfil
          nom={profil?.nom ?? ""}
          whatsapp={profil?.whatsapp ? `+${profil.whatsapp}` : ""}
          next={chemin}
          t={t.form}
        />
      </div>
      {!chemin && moderateur === true && (
        <Link href={lien("/moderasyon")} className={`${classeBoutonSecondaire} mt-8 w-full sm:w-auto`}>
          {t.goToModeration}
        </Link>
      )}
      {/* Pas pendant le passage obligé avant de publier */}
      {!chemin && <EfaseKont t={t.deleteAccount} />}
    </>
  );
}
