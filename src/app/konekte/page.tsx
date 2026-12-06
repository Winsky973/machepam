import { Suspense } from "react";
import { cheminSur } from "@/lib/auth";
import FormKonekte from "./FormKonekte";

export const metadata = { title: "Konekte · MachePam" };

type Props = { searchParams: Promise<{ next?: string; ere?: string }> };

export default function Konekte({ searchParams }: Props) {
  return (
    <main
      id="kontni"
      className="mx-auto w-full max-w-sm flex-1 px-[max(1rem,env(safe-area-inset-left))] py-10 sm:py-16"
    >
      <h1 className="text-balance text-center text-2xl font-bold">Konekte sou MachePam</h1>
      <p className="mt-2 text-pretty text-center text-muted">
        Pou pibliye ak jere anons ou yo.
      </p>
      <div className="mt-8">
        <Suspense fallback={<div className="h-56 rounded-card bg-surface-strong" />}>
          <Contenu searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function Contenu({ searchParams }: Props) {
  const { next, ere } = await searchParams;
  return (
    <>
      {ere && (
        <p role="alert" className="mb-4 rounded-btn bg-wouj/10 p-3 text-sm text-wouj">
          Lyen an pa mache ankò (li ekspire oswa li deja itilize). Mande yon lòt lyen.
        </p>
      )}
      <FormKonekte next={cheminSur(next)} />
    </>
  );
}
