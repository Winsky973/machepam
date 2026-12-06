"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Champ, { classeBoutonPrincipal, classeChamp } from "@/components/Champ";
import { CATEGORIES, DEPARTEMENTS } from "@/lib/haiti";
import type { EtatAnnonce, ValeursAnnonce } from "./actions";
import SelecteurPhotos from "./SelecteurPhotos";

const ORDRE_CHAMPS = ["titre", "categorie", "prix", "departement", "commune", "description"] as const;

type ActionAnnonce = (etat: EtatAnnonce, form: FormData) => Promise<EtatAnnonce>;

// Formulaire commun : publication (sans valeurs initiales) et modification.
export default function FormAnnonce({
  dossierPhotos,
  action: actionServeur,
  initiales,
  photosInitiales = [],
  libelle = "Pibliye anons lan",
  libelleEnCours = "Ap pibliye…",
}: {
  dossierPhotos: string;
  action: ActionAnnonce;
  initiales?: ValeursAnnonce;
  photosInitiales?: string[];
  libelle?: string;
  libelleEnCours?: string;
}) {
  const [etat, action, enCours] = useActionState<EtatAnnonce, FormData>(actionServeur, null);
  const [photosEnCours, setPhotosEnCours] = useState(false);
  const [departement, setDepartement] = useState(initiales?.departement ?? "");
  const form = useRef<HTMLFormElement>(null);
  const e = etat?.erreurs ?? {};
  const v = etat?.valeurs ?? initiales;

  // Après un envoi refusé : focus sur le premier champ en erreur
  useEffect(() => {
    if (!etat) return;
    const premier = ORDRE_CHAMPS.find((nom) => etat.erreurs[nom]);
    if (premier) form.current?.querySelector<HTMLElement>(`[name="${premier}"]`)?.focus();
  }, [etat]);

  const communes = DEPARTEMENTS.find((d) => d.slug === departement)?.communes ?? [];
  const aria = (nom: keyof NonNullable<EtatAnnonce>["erreurs"]) => ({
    "aria-invalid": e[nom] ? true : undefined,
    "aria-describedby": e[nom] ? `${nom}-ere` : undefined,
  });

  return (
    <form ref={form} action={action} className="flex flex-col gap-6" noValidate>
      <SelecteurPhotos
        dossier={dossierPhotos}
        initiales={photosInitiales}
        erreur={e.photos}
        onEnvoiEnCours={setPhotosEnCours}
      />

      <Champ id="titre" label="Tit anons lan" aide="Egzanp : Moto Haojue 125 2023, papye an règ" erreur={e.titre}>
        <input
          id="titre"
          name="titre"
          defaultValue={v?.titre}
          maxLength={100}
          autoComplete="off"
          placeholder="Kisa w ap vann…"
          {...aria("titre")}
          className={classeChamp}
        />
      </Champ>

      <Champ id="categorie" label="Kategori" erreur={e.categorie}>
        <select id="categorie" name="categorie" defaultValue={v?.categorie ?? ""} {...aria("categorie")} className={classeChamp}>
          <option value="" disabled>
            Chwazi yon kategori
          </option>
          {CATEGORIES.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.nom}
            </option>
          ))}
        </select>
      </Champ>

      <div className="grid grid-cols-[1fr_auto] gap-3">
        <Champ id="prix" label="Pri" erreur={e.prix}>
          <input
            id="prix"
            name="prix"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={v?.prix}
            placeholder="185000…"
            {...aria("prix")}
            className={`${classeChamp} tabular-nums`}
          />
        </Champ>
        <Champ id="devise" label="Lajan" erreur={e.devise}>
          <select id="devise" name="devise" defaultValue={v?.devise ?? "HTG"} className={`${classeChamp} w-28`}>
            <option value="HTG">HTG</option>
            <option value="USD">$ US</option>
          </select>
        </Champ>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 sm:gap-3">
        <Champ id="departement" label="Depatman" erreur={e.departement}>
          <select
            id="departement"
            name="departement"
            value={departement}
            onChange={(ev) => setDepartement(ev.target.value)}
            {...aria("departement")}
            className={classeChamp}
          >
            <option value="" disabled>
              Chwazi
            </option>
            {DEPARTEMENTS.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.nom}
              </option>
            ))}
          </select>
        </Champ>
        <Champ id="commune" label="Komin / katye" erreur={e.commune}>
          <input
            id="commune"
            name="commune"
            list="communes"
            defaultValue={v?.commune}
            maxLength={60}
            autoComplete="off"
            placeholder="Dèlma 33…"
            {...aria("commune")}
            className={classeChamp}
          />
          <datalist id="communes">
            {communes.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Champ>
      </div>

      <Champ
        id="description"
        label="Deskripsyon"
        aide="Eta, ane, kilomèt, sa ki enkli… Plis detay = plis achtè."
        erreur={e.description}
      >
        <textarea
          id="description"
          name="description"
          rows={5}
          maxLength={3000}
          defaultValue={v?.description}
          placeholder="Dekri sa w ap vann nan…"
          {...aria("description")}
          className={`${classeChamp} h-auto py-3`}
        />
      </Champ>

      {e.general && (
        <p role="alert" className="rounded-btn bg-wouj/10 p-3 text-sm text-wouj">
          {e.general}
        </p>
      )}

      <button type="submit" disabled={enCours || photosEnCours} className={classeBoutonPrincipal}>
        {enCours ? libelleEnCours : photosEnCours ? "Tann foto yo fin monte…" : libelle}
      </button>
    </form>
  );
}
