// Contact d'un vendeur : où envoyer l'acheteur selon la réponse de la fonction
// SQL contact_vendeur (voir supabase/migrations/20261206020000_contact_vendeur.sql).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function estIdAnnonce(id: string) {
  return UUID.test(id);
}

export function cheminKontak(id: string) {
  return `/kontak/${id}`;
}

export function cheminConnexion(id: string) {
  return `/konekte?next=${encodeURIComponent(cheminKontak(id))}`;
}

// Code SQLSTATE renvoyé par contact_vendeur → chemin de redirection
export function cheminApresErreur(id: string, code: string | undefined): string {
  switch (code) {
    case "MP001":
      return cheminConnexion(id);
    case "MP002":
      return `/anons/${id}?kontak=limit`;
    case "MP003":
      return `/anons/${id}`; // vendue ou supprimée : la fiche le dit (ou 404)
    case "MP004":
      return `/anons/${id}?kontak=san-nimewo`;
    default:
      return `/anons/${id}?kontak=ere`;
  }
}
