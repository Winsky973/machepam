import type { Etat } from "@/lib/haiti";
import type { Messages } from "@/messages/ht";

// État d'un article (Nèf, Tankou nèf, Bon eta, Pou repare), badge gris de la
// maquette (cartes de Chache, fiche, aperçu de Mete anons). Sans hook : le
// parent passe les noms (t.names.conditions).
export default function BadgeEtat({ etat, noms }: { etat: Etat; noms: Messages["names"]["conditions"] }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-md bg-surface-strong px-2 py-0.5 text-xs font-semibold text-ink">
      {noms[etat] ?? etat}
    </span>
  );
}
