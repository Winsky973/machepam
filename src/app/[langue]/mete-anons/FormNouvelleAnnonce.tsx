"use client";

import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { type Brouillon, cleBrouillon, lireBrouillon } from "@/lib/brouillon";
import type { Langue } from "@/lib/langues";
import type { Messages } from "@/messages/ht";
import { publierAnnonce } from "./actions";
import FormAnnonce from "./FormAnnonce";

// Lecture du brouillon une seule fois par affichage de la page : la saisie qui
// suit l'écrit à nouveau, elle ne doit pas recharger le formulaire.
const lus = new Map<string, Brouillon | null>();
const sansAbonnement = () => () => {};

function useBrouillonStocke(cle: string, utilisateurId: string) {
  return useSyncExternalStore(
    sansAbonnement,
    () => {
      if (!lus.has(cle)) {
        let texte: string | null = null;
        try {
          texte = localStorage.getItem(cle);
        } catch {
          // Stockage interdit (navigation privée) : pas de brouillon
        }
        lus.set(cle, lireBrouillon(texte, utilisateurId, Date.now()));
      }
      return lus.get(cle) ?? null;
    },
    () => null, // rendu serveur : aucun brouillon
  );
}

// Publication d'une nouvelle annonce, avec reprise du brouillon gardé sur le téléphone.
export default function FormNouvelleAnnonce({
  entete,
  utilisateurId,
  taux,
  t,
  noms,
  langue,
}: {
  entete: ReactNode;
  utilisateurId: string;
  taux: number | null;
  t: Messages["listingForm"];
  noms: Messages["names"];
  langue: Langue;
}) {
  const cle = cleBrouillon(utilisateurId);
  const stocke = useBrouillonStocke(cle, utilisateurId);
  const [efface, setEfface] = useState(false);

  // En quittant la page, la prochaine visite relira le brouillon à jour
  useEffect(() => () => void lus.delete(cle), [cle]);

  const brouillon = efface ? null : stocke;

  return (
    <FormAnnonce
      // Nouveau montage quand le brouillon arrive (après l'hydratation) ou est effacé
      key={brouillon ? "brouillon" : efface ? "efface" : "vide"}
      entete={entete}
      dossierPhotos={utilisateurId}
      action={publierAnnonce}
      initiales={brouillon?.valeurs}
      photosInitiales={brouillon?.photos}
      taux={taux}
      cleBrouillon={cle}
      brouillonRepris={Boolean(brouillon)}
      onEffacerBrouillon={() => setEfface(true)}
      t={t}
      noms={noms}
      langue={langue}
    />
  );
}
