"use client";

import Link from "next/link";
import { useEffect } from "react";
import { classeBoutonSecondaire } from "@/components/Champ";
import { erreur as textes } from "@/messages/erreur";

// Erreur imprévue (base injoignable, coupure réseau…) : message clair + réessayer.
export default function Erreur({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const t = textes.ht;

  return (
    <main id="kontni" className="mx-auto w-full max-w-md flex-1 px-4 py-16 text-center">
      <p className="text-4xl" aria-hidden="true">
        📶
      </p>
      <h1 className="mt-3 text-xl font-bold">{t.title}</h1>
      <p className="mt-2 text-pretty text-muted">
        {t.text}
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <button
          type="button"
          onClick={() => retry()}
          className="flex h-12 items-center rounded-btn bg-wouj px-6 font-medium text-white transition-colors hover:bg-wouj-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {t.retry}
        </button>
        <Link
          href="/"
          className={classeBoutonSecondaire}
        >
          {t.home}
        </Link>
      </div>
    </main>
  );
}
