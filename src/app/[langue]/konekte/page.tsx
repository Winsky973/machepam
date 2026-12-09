import { Suspense } from "react";
import Avis from "@/components/Avis";
import { cheminSur } from "@/lib/auth";
import { contexte } from "@/lib/i18n";
import FormKonekte from "./FormKonekte";

export async function generateMetadata() {
  return { title: (await contexte()).t.signIn.metaTitle };
}

type Props = { searchParams: Promise<{ next?: string; ere?: string }> };

// Maquette : plein écran sur mobile ; dès la tablette, carte centrée de 480 px
// titrée « Konekte oswa enskri », sur fond gris clair. Le fond gris rejoint le
// pied de page (-mb-16 compense son mt-16).
// À l'étape du code, « Tcheke imèl ou » prend la place de l'accueil (:has).
export default async function Konekte({ searchParams }: Props) {
  const t = (await contexte()).t.signIn;
  return (
    <main
      id="kontni"
      className="flex w-full flex-1 justify-center bg-canvas md:-mb-16 md:items-start md:bg-surface-soft md:px-8 md:pt-20 md:pb-32 lg:pt-16"
    >
      <div className="group w-full max-w-[480px] md:overflow-hidden md:rounded-card md:border md:border-hairline md:bg-canvas md:shadow-float">
        <p className="hidden h-16 items-center justify-center border-b border-surface-strong text-[17px] font-bold md:flex">
          {t.cardTitle}
        </p>
        <div className="px-[max(1.5rem,env(safe-area-inset-left))] py-7 md:p-8">
          <div className="mb-5 group-has-[[data-etape-code]]:hidden">
            <h1 className="text-balance text-[26px] font-bold leading-tight">{t.title}</h1>
            <p className="mt-3 text-pretty text-muted">{t.subtitle}</p>
          </div>
          <Suspense fallback={<div className="h-72 rounded-card bg-surface-strong" />}>
            <Contenu searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

async function Contenu({ searchParams }: Props) {
  const [{ next, ere }, { t: tout }] = await Promise.all([searchParams, contexte()]);
  const t = tout.signIn;
  return (
    <>
      {ere && (
        <Avis ton="erreur" className="mb-4">
          {t.linkExpired}
        </Avis>
      )}
      <FormKonekte next={cheminSur(next)} t={t.form} />
    </>
  );
}
