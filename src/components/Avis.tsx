import type { ReactNode } from "react";

// Bandeau de retour après une action (?siyale=, ?kontak=, ?avi=, ?fet=, ?ere=)
// ou d'erreur de formulaire. Sans hook : utilisable côté serveur et client.
// - info : neutre (résultat d'une action) ;
// - attention : jaune de la maquette (« … resevwa plizyè siyalman ») ;
// - erreur : action refusée, saisie à corriger.
const TONS = {
  info: "border border-hairline bg-surface-soft text-ink",
  attention: "bg-statut-verifye text-statut-verifye-texte",
  erreur: "bg-wouj/10 text-wouj",
} as const;

export default function Avis({
  children,
  ton = "info",
  className = "",
}: {
  children: ReactNode;
  ton?: keyof typeof TONS;
  className?: string;
}) {
  return (
    <p role="alert" className={`rounded-btn px-4 py-3 text-sm leading-normal ${TONS[ton]} ${className}`}>
      {children}
    </p>
  );
}
