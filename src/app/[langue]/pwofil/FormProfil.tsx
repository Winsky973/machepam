"use client";

import { useActionState } from "react";
import Champ, { classeBoutonPrincipal, classeChamp } from "@/components/Champ";
import type { Messages } from "@/messages/ht";
import { enregistrerProfil, type EtatProfil } from "./actions";

export default function FormProfil({
  nom,
  whatsapp,
  next,
  t,
}: {
  nom: string;
  whatsapp: string;
  next: string;
  t: Messages["profile"]["form"];
}) {
  const [etat, action, enCours] = useActionState<EtatProfil, FormData>(enregistrerProfil, null);
  const e = etat?.erreurs ?? {};
  const v = etat?.valeurs ?? { nom, whatsapp };

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="next" value={next} />
      <Champ id="nom" label={t.name} erreur={e.nom}>
        <input
          id="nom"
          name="nom"
          autoComplete="name"
          defaultValue={v.nom}
          maxLength={60}
          placeholder={t.namePlaceholder}
          aria-invalid={e.nom ? true : undefined}
          aria-describedby="nom-ere"
          className={classeChamp}
        />
      </Champ>
      <Champ
        id="whatsapp"
        label={t.whatsapp}
        aide={t.whatsappHelp}
        erreur={e.whatsapp}
      >
        <input
          id="whatsapp"
          name="whatsapp"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          defaultValue={v.whatsapp}
          placeholder={t.whatsappPlaceholder}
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
          {t.saved}
        </p>
      )}
      <button type="submit" disabled={enCours} className={`${classeBoutonPrincipal} h-14 text-[17px]`}>
        {enCours ? t.saving : t.save}
      </button>
    </form>
  );
}
