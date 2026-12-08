// Mot à taper pour confirmer la suppression du compte (évite un clic par erreur) :
// profile.deleteAccount.confirmWord du dictionnaire (EFASE, SUPPRIMER, DELETE).
export function confirmationValide(saisie: string, mot: string) {
  return saisie.trim().toUpperCase() === mot;
}
