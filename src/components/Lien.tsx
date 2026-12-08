"use client";

import Link from "next/link";
import { type ComponentProps, useSyncExternalStore } from "react";
import { ekonomiActive, lireChoix } from "@/lib/ekonomi";

// <Link> de Next.js qui ne précharge rien en mode économie de données : sinon,
// chaque lien visible télécharge d'avance une partie de sa page. À utiliser
// partout à la place de next/link.

type ConnexionReseau = { saveData?: boolean };
const sansAbonnement = () => () => {};

function lireMode() {
  const connexion = (navigator as Navigator & { connection?: ConnexionReseau }).connection;
  return ekonomiActive(lireChoix(document.cookie), connexion?.saveData);
}

export default function Lien(props: ComponentProps<typeof Link>) {
  const ekonomi = useSyncExternalStore(sansAbonnement, lireMode, () => false);
  return <Link {...props} prefetch={ekonomi ? false : props.prefetch} />;
}
