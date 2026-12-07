// Mot à taper pour confirmer la suppression du compte (évite un clic par erreur)
export const MOT_CONFIRMATION = "EFASE";

export function confirmationValide(saisie: string) {
  return saisie.trim().toUpperCase() === MOT_CONFIRMATION;
}
