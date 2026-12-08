// Mode « économie de données » : la personne le choisit dans le pied de page
// (cookie ekonomi : "1" oui, "0" non). Sans choix, on suit le réglage
// « économiser les données » du téléphone (en-tête Save-Data, navigator.connection.saveData).
// Sans import serveur : le composant client Lien s'en sert aussi.

export const COOKIE_EKONOMI = "ekonomi";

export function ekonomiActive(choix: string | undefined, saveData: boolean | undefined) {
  if (choix === "1") return true;
  if (choix === "0") return false;
  return saveData === true;
}

// Valeur du cookie dans document.cookie
export function lireChoix(cookies: string) {
  return cookies
    .split("; ")
    .find((c) => c.startsWith(`${COOKIE_EKONOMI}=`))
    ?.slice(COOKIE_EKONOMI.length + 1);
}
