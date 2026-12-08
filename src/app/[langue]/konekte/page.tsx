import { Suspense } from "react";
import { cheminSur } from "@/lib/auth";
import { contexte } from "@/lib/i18n";
import FormKonekte from "./FormKonekte";

export async function generateMetadata() {
  return { title: (await contexte()).t.signIn.metaTitle };
}

type Props = { searchParams: Promise<{ next?: string; ere?: string }> };

// Maquette : plein écran sur mobile ; carte centrée de 480 px sur fond gris
// clair sur tablette et ordinateur. Le fond gris rejoint le pied de page
// (-mb-16 compense son mt-16).
export default async function Konekte({ searchParams }: Props) {
  const t = (await contexte()).t.signIn;
  return (
    <main
      id="kontni"
      className="flex w-full flex-1 justify-center bg-canvas sm:-mb-16 sm:items-start sm:bg-surface-soft sm:px-6 sm:pt-16 sm:pb-32"
    >
      <div className="w-full max-w-[480px] px-[max(1rem,env(safe-area-inset-left))] py-8 sm:rounded-card sm:bg-canvas sm:p-8 sm:shadow-float">
        <h1 className="text-balance text-2xl font-bold tracking-tight">{t.title}</h1>
        <p className="mt-1 text-pretty text-muted">{t.subtitle}</p>
        <div className="mt-6">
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
        <p role="alert" className="mb-4 rounded-btn bg-wouj/10 p-3 text-sm text-wouj">
          {t.linkExpired}
        </p>
      )}
      <FormKonekte next={cheminSur(next)} t={t.form} />
    </>
  );
}
