import type { StatutAffiche } from "@/lib/cycle";
import { contexte } from "@/lib/i18n";

// Badge de statut d'une annonce, couleurs de la maquette (jetons statut-* de
// globals.css). « poko-pibliye » (brouillon) est prévu, sans usage pour l'instant.

// Libellés : status.<statut> du dictionnaire
const CLASSES: Record<StatutAffiche, string> = {
  "poko-pibliye": "bg-statut-ekspire text-statut-ekspire-texte",
  aktif: "bg-statut-aktif text-statut-aktif-texte",
  vann: "bg-statut-vann text-statut-vann-texte",
  "ap-verifye": "bg-statut-verifye text-statut-verifye-texte",
  ekspire: "bg-statut-ekspire text-statut-ekspire-texte",
  kache: "bg-statut-kache text-statut-kache-texte",
  "kache-ekip": "bg-statut-kache text-statut-kache-texte",
};

export default async function BadgeStatut({ statut, className = "" }: { statut: StatutAffiche; className?: string }) {
  const libelle = (await contexte()).t.status[statut];
  const classe = CLASSES[statut];
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${classe} ${className}`}>
      {libelle}
    </span>
  );
}
