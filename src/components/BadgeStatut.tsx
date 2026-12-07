// Badge de statut d'une annonce, couleurs de la maquette (jetons statut-* de
// globals.css). Les statuts « revi », « ekspire » et « kache » arrivent en
// phase 3 ; aujourd'hui la base n'a que « aktif » et « vann ».
export type Statut = "aktif" | "vann" | "revi" | "ekspire" | "kache";

const STATUTS: Record<Statut, { libelle: string; classe: string }> = {
  aktif: { libelle: "Aktif", classe: "bg-statut-aktif text-statut-aktif-texte" },
  vann: { libelle: "Vann", classe: "bg-statut-vann text-statut-vann-texte" },
  revi: { libelle: "An revi", classe: "bg-statut-revi text-statut-revi-texte" },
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
