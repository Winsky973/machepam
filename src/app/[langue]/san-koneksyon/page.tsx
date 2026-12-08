import { classeBoutonPrincipal, classeBoutonSecondaire } from "@/components/Champ";
import { contexte } from "@/lib/i18n";

// Page « san koneksyon » : le service worker (public/sw.js) la garde sur le
// téléphone et l'affiche à la place d'une page qu'il n'a pas quand le réseau
// manque. Statique et sans JavaScript à elle : liens ordinaires.
export async function generateMetadata() {
  return { title: (await contexte()).t.offline.metaTitle, robots: { index: false } };
}

export default async function SanKoneksyon() {
  const { t, lien } = await contexte();
  return (
    <main id="kontni" className="mx-auto w-full max-w-md flex-1 px-4 py-16 text-center">
      <p className="text-4xl" aria-hidden="true">
        📶
      </p>
      <h1 className="mt-3 text-balance text-xl font-bold">{t.offline.title}</h1>
      <p className="mt-2 text-pretty text-muted">{t.offline.text}</p>
      <p className="mt-2 text-pretty text-sm text-muted">{t.offline.saved}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {/* Adresse vide : recharge la page demandée (le service worker sert cette page à sa place) */}
        <a href="" className={classeBoutonPrincipal}>
          {t.offline.retry}
        </a>
        <a href={lien("/")} className={classeBoutonSecondaire}>
          {t.offline.home}
        </a>
      </div>
    </main>
  );
}
