// Textes de la page d'erreur (src/app/[langue]/error.tsx). Ce composant client ne
// reçoit pas de props du serveur : il importe ce petit fichier, pas les dictionnaires.
export const erreur = {
  ht: {
    title: "Gen yon pwoblèm",
    text: "Nou pa rive chaje paj la. Verifye koneksyon entènèt ou epi eseye ankò.",
    retry: "Eseye ankò",
    home: "Akèy",
  },
  fr: {
    title: "Un problème est survenu",
    text: "La page n'a pas pu se charger. Vérifiez votre connexion Internet et réessayez.",
    retry: "Réessayer",
    home: "Accueil",
  },
  en: {
    title: "Something went wrong",
    text: "We couldn't load the page. Check your internet connection and try again.",
    retry: "Try again",
    home: "Home",
  },
};
