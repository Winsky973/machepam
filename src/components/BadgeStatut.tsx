import type { Statut } from "@/lib/cycle";

// Badge de statut d'une annonce, couleurs de la maquette (jetons statut-* de
// globals.css). « poko-pibliye » (brouillon) est prévu, sans usage pour l'instant.

const STATUTS: Record<Statut, { libelle: string; classe: string }> = {
  "poko-pibliye": { libelle: "Poko pibliye", classe: "bg-statut-ekspire text-statut-ekspire-texte" },
  aktif: { libelle: "Aktif", classe: "bg-statut-aktif text-statut-aktif-texte" },
  vann: { libelle: "Vann", classe: "bg-statut-vann text-statut-vann-texte" },
  "ap-verifye": { libelle: "N ap verifye l", classe: "bg-statut-verifye text-statut-verifye-texte" },
  ekspire: { libelle: "Ekspire", classe: "bg-statut-ekspire text-statut-ekspire-texte" },
  kache: { libelle: "Kache otomatikman", classe: "bg-statut-kache text-statut-kache-texte" },
};

export default function BadgeStatut({ statut, className = "" }: { statut: Statut; className?: string }) {
  const { libelle, classe } = STATUTS[statut];
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${classe} ${className}`}>
      {libelle}
    </span>
  );
}
