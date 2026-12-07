"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Champ, { classeBoutonPrincipal, classeChamp } from "@/components/Champ";
import { CATEGORIES, DEPARTEMENTS, ETATS } from "@/lib/haiti";
import { avecEtat } from "@/lib/validation/annonce";
import type { EtatAnnonce, ValeursAnnonce } from "./actions";
import SelecteurPhotos from "./SelecteurPhotos";

const ORDRE_CHAMPS = ["titre", "categorie", "etat", "prix", "departement", "commune", "quartier", "description"] as const;

const classeCase = "h-5 w-5 shrink-0 accent-wouj";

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
  const [categorie, setCategorie] = useState(initiales?.categorie ?? "");
  const [gratuit, setGratuit] = useState(initiales?.gratuit ?? false);
  const [devise, setDevise] = useState(initiales?.devise || "HTG");
  // Tant que le vendeur n'a pas choisi la devise, elle suit la catégorie
  // (USD pour véhicules, terrains et logements). En modification, on garde la sienne.
  const [deviseChoisie, setDeviseChoisie] = useState(Boolean(initiales));

  function changerCategorie(slug: string) {
    setCategorie(slug);
    const parDefaut = CATEGORIES.find((c) => c.slug === slug)?.devise;
    if (!deviseChoisie && parDefaut) setDevise(parDefaut);
  }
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
        <select
          id="categorie"
          name="categorie"
          value={categorie}
          onChange={(ev) => changerCategorie(ev.target.value)}
          {...aria("categorie")}
          className={classeChamp}
        >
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

      {/* L'état n'a pas de sens pour un terrain, un logement, un emploi ou un service */}
      {avecEtat(categorie) && (
        <fieldset aria-describedby={e.etat ? "etat-ere" : undefined} className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-semibold">Eta</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ETATS.map((et) => (
              <label
                key={et.slug}
                className="flex min-h-12 cursor-pointer items-center justify-center rounded-btn border border-champ px-3 text-center text-sm font-semibold text-ink has-checked:border-ink has-checked:bg-surface-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
              >
                <input
                  type="radio"
                  name="etat"
                  value={et.slug}
                  defaultChecked={v?.etat === et.slug}
                  className="sr-only"
                />
                {et.nom}
              </label>
            ))}
          </div>
          <p id="etat-ere" aria-live="polite" className="text-sm text-wouj empty:hidden">
            {e.etat ?? ""}
          </p>
        </fieldset>
      )}

      <div className="flex flex-col gap-3">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
          <input
            type="checkbox"
            name="gratuit"
            checked={gratuit}
            onChange={(ev) => setGratuit(ev.target.checked)}
            className={classeCase}
          />
          Se yon don, li gratis
        </label>

        {!gratuit && (
          <>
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
                <select
                  id="devise"
                  name="devise"
                  value={devise}
                  onChange={(ev) => {
                    setDevise(ev.target.value);
                    setDeviseChoisie(true);
                  }}
                  className={`${classeChamp} w-28`}
                >
                  <option value="HTG">HTG</option>
                  <option value="USD">$ US</option>
                </select>
              </Champ>
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
              <input type="checkbox" name="a_debattre" defaultChecked={v?.a_debattre} className={classeCase} />
              Pri a ka diskite
            </label>
          </>
        )}
        {/* Un don garde une devise valable : le serveur met le prix à 0 */}
        {gratuit && <input type="hidden" name="devise" value={devise} />}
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
        <Champ id="commune" label="Komin" erreur={e.commune}>
          <input
            id="commune"
            name="commune"
            list="communes"
            defaultValue={v?.commune}
            maxLength={60}
            autoComplete="off"
            placeholder="Dèlma…"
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

      <Champ id="quartier" label="Katye (si ou vle)" aide="Pa janm mete adrès egzak ou." erreur={e.quartier}>
        <input
          id="quartier"
          name="quartier"
          defaultValue={v?.quartier}
          maxLength={60}
          autoComplete="off"
          placeholder="Dèlma 33…"
          {...aria("quartier")}
          className={classeChamp}
        />
      </Champ>

      <Champ
        id="description"
        label="Deskripsyon"
        aide="Ane, kilomèt, sa ki enkli… Plis detay = plis achtè."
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
