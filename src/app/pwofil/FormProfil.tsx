"use client";

import { useActionState } from "react";
import Champ, { classeBoutonPrincipal, classeChamp } from "@/components/Champ";
import { enregistrerProfil, type EtatProfil } from "./actions";

export default function FormProfil({
  nom,
  whatsapp,
  next,
}: {
  nom: string;
  whatsapp: string;
  next: string;
}) {
  const [etat, action, enCours] = useActionState<EtatProfil, FormData>(enregistrerProfil, null);
  const e = etat?.erreurs ?? {};
  const v = etat?.valeurs ?? { nom, whatsapp };

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <Champ id="nom" label="Non ou (oswa non biznis ou)" erreur={e.nom}>
        <input
          id="nom"
          name="nom"
          autoComplete="name"
          defaultValue={v.nom}
          maxLength={60}
          placeholder="Jean-Robert…"
          aria-invalid={e.nom ? true : undefined}
          aria-describedby="nom-ere"
          className={classeChamp}
        />
      </Champ>
      <Champ
        id="whatsapp"
        label="Nimewo WhatsApp"
        aide="Achtè ki konekte yo ap kontakte w sou nimewo sa a. Li pa parèt sou anons ou yo."
        erreur={e.whatsapp}
      >
        <input
          id="whatsapp"
          name="whatsapp"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          defaultValue={v.whatsapp}
          placeholder="+509 3712 3456…"
          aria-invalid={e.whatsapp ? true : undefined}
          aria-describedby={e.whatsapp ? "whatsapp-ere" : "whatsapp-aide"}
          className={`${classeChamp} tabular-nums`}
        />
      </Champ>
      {e.general && (
        <p role="alert" className="text-sm text-wouj">
          {e.general}
        </p>
      )}
      {etat?.ok && (
        <p role="status" className="text-sm font-semibold text-bleu">
          Pwofil la anrejistre.
        </p>
      )}
      <button type="submit" disabled={enCours} className={classeBoutonPrincipal}>
        {enCours ? "Ap anrejistre…" : "Anrejistre pwofil la"}
      </button>
    </form>
  );
}
