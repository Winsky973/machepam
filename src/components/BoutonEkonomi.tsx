import { choisirEkonomi } from "@/app/[langue]/actions";
import { contexte } from "@/lib/i18n";
import { modeEkonomi } from "@/lib/ekonomi-serveur";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

// Interrupteur du pied de page : un formulaire, il marche sans JavaScript.
// Lit les cookies : à placer derrière un <Suspense>.
export default async function BoutonEkonomi() {
  const [actif, { t }] = await Promise.all([modeEkonomi(), contexte()]);
  return (
    <form action={choisirEkonomi.bind(null, !actif)} className="flex flex-wrap items-center gap-x-2">
      <button
        type="submit"
        aria-pressed={actif}
        aria-describedby="ekonomi-aide"
        className={`-mx-2 flex min-h-11 items-center gap-2 rounded-btn px-2 font-semibold text-ink ${focus}`}
      >
        <span
          aria-hidden="true"
          className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${actif ? "justify-end bg-ink" : "bg-champ"}`}
        >
          <span className="h-5 w-5 rounded-full bg-canvas" />
        </span>
        {t.dataSaver.label}
        <span className="font-normal text-muted">· {actif ? t.dataSaver.on : t.dataSaver.off}</span>
      </button>
      <span id="ekonomi-aide">{t.dataSaver.help}</span>
    </form>
  );
}
