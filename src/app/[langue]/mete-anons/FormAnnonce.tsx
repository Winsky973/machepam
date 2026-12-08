"use client";

import { type ReactNode, useActionState, useCallback, useEffect, useRef, useState } from "react";
import Champ, { classeBoutonPrincipal, classeChamp } from "@/components/Champ";
import { brouillonDepuisFormulaire, estVide } from "@/lib/brouillon";
import { equivalentPrix, type Devise } from "@/lib/format";
import { CATEGORIES, DEPARTEMENTS, ETATS } from "@/lib/haiti";
import type { Langue } from "@/lib/langues";
import { avecEtat, lirePrix } from "@/lib/validation/annonce";
import type { Messages } from "@/messages/ht";
import { remplir } from "@/messages/remplir";
import type { EtatAnnonce, ValeursAnnonce } from "./actions";
import SelecteurPhotos from "./SelecteurPhotos";

const ORDRE_CHAMPS = ["titre", "categorie", "etat", "prix", "departement", "commune", "quartier", "description"] as const;

const classeCase = "h-[22px] w-[22px] shrink-0 accent-wouj";
// Choix en boutons (état) : bordure encre et fond gris quand coché
const classeChoix =
  "flex min-h-12 cursor-pointer items-center justify-center rounded-btn border border-champ px-3 text-center text-sm font-semibold text-ink has-checked:border-2 has-checked:border-ink has-checked:bg-surface-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink";

// Attente après la dernière frappe avant d'écrire le brouillon
const DELAI_SAUVEGARDE_MS = 600;

type ActionAnnonce = (etat: EtatAnnonce, form: FormData) => Promise<EtatAnnonce>;

// Titre de section, visible à partir de la tablette (la maquette mobile n'en a pas).
// Omis quand le premier champ porte déjà le même libellé (Foto, Pri).
function Section({ titre, children }: { titre?: string; children: ReactNode }) {
  return (
    <section
      className="flex flex-col gap-6 sm:border-t sm:border-hairline sm:pt-6 sm:first-of-type:border-0 sm:first-of-type:pt-0"
    >
      {titre && <h2 className="hidden text-lg font-semibold sm:block">{titre}</h2>}
      {children}
    </section>
  );
}

// Formulaire commun : publication (sans valeurs initiales) et modification.
// Avec `cleBrouillon`, la saisie est gardée sur le téléphone tant qu'elle n'est pas publiée.
export default function FormAnnonce({
  dossierPhotos,
  action: actionServeur,
  initiales,
  photosInitiales = [],
  libelle,
  libelleEnCours,
  taux = null,
  cleBrouillon,
  brouillonRepris = false,
  onEffacerBrouillon,
  t,
  noms,
  langue,
}: {
  dossierPhotos: string;
  action: ActionAnnonce;
  initiales?: ValeursAnnonce;
  photosInitiales?: string[];
  libelle?: string;
  libelleEnCours?: string;
  taux?: number | null; // gourdes pour 1 $ US, pour l'équivalent indicatif
  cleBrouillon?: string;
  brouillonRepris?: boolean;
  onEffacerBrouillon?: () => void;
  t: Messages["listingForm"];
  noms: Messages["names"]; // catégories, départements et états dans la langue de la page
  langue: Langue; // format du prix équivalent
}) {
  const [etat, action, enCours] = useActionState<EtatAnnonce, FormData>(actionServeur, null);
  const [photosEnCours, setPhotosEnCours] = useState(false);
  const [departement, setDepartement] = useState(initiales?.departement ?? "");
  const [categorie, setCategorie] = useState(initiales?.categorie ?? "");
  const [gratuit, setGratuit] = useState(initiales?.gratuit ?? false);
  const [devise, setDevise] = useState<Devise>(initiales?.devise === "USD" ? "USD" : "HTG");
  const [prixSaisi, setPrixSaisi] = useState(initiales?.prix ?? "");
  // Tant que le vendeur n'a pas choisi la devise, elle suit la catégorie
  // (USD pour véhicules, terrains et logements). En modification, on garde la sienne.
  const [deviseChoisie, setDeviseChoisie] = useState(Boolean(initiales?.prix));
  const [sauve, setSauve] = useState(brouillonRepris);
  const form = useRef<HTMLFormElement>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined);
  const e = etat?.erreurs ?? {};
  const v = etat?.valeurs ?? initiales;

  function changerCategorie(slug: string) {
    setCategorie(slug);
    const parDefaut = CATEGORIES.find((c) => c.slug === slug)?.devise;
    if (!deviseChoisie && parDefaut) setDevise(parDefaut);
  }

  // Brouillon : écrit peu après la dernière modification, jamais pendant la frappe
  const planifierSauvegarde = useCallback(() => {
    if (!cleBrouillon) return;
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(() => {
      if (!form.current) return;
      const brouillon = brouillonDepuisFormulaire(new FormData(form.current), Date.now());
      try {
        if (estVide(brouillon)) localStorage.removeItem(cleBrouillon);
        else localStorage.setItem(cleBrouillon, JSON.stringify(brouillon));
        setSauve(!estVide(brouillon));
      } catch {
        // Stockage plein ou interdit (navigation privée) : le formulaire marche sans brouillon
      }
    }, DELAI_SAUVEGARDE_MS);
  }, [cleBrouillon]);

  useEffect(() => () => clearTimeout(minuteur.current), []);

  // Après un envoi refusé : focus sur le premier champ en erreur, et le
  // brouillon (effacé à l'envoi) est réécrit
  useEffect(() => {
    if (!etat) return;
    const premier = ORDRE_CHAMPS.find((nom) => etat.erreurs[nom]);
    if (premier) form.current?.querySelector<HTMLElement>(`[name="${premier}"]`)?.focus();
    planifierSauvegarde();
  }, [etat, planifierSauvegarde]);

  const communes = DEPARTEMENTS.find((d) => d.slug === departement)?.communes ?? [];
  const aria = (nom: keyof NonNullable<EtatAnnonce>["erreurs"]) => ({
    "aria-invalid": e[nom] ? true : undefined,
    "aria-describedby": e[nom] ? `${nom}-ere` : undefined,
  });

  const prix = lirePrix(prixSaisi);
  const equivalent = taux && prix ? equivalentPrix(prix, devise, taux, langue) : null;

  return (
    <form
      ref={form}
      action={action}
      onChange={planifierSauvegarde}
      onSubmit={() => {
        // Publication en cours : le brouillon n'a plus lieu d'être (réécrit si l'envoi est refusé)
        clearTimeout(minuteur.current);
        if (cleBrouillon) localStorage.removeItem(cleBrouillon);
      }}
      className="flex flex-col gap-6"
      noValidate
    >
      {cleBrouillon && (
        <div className="-mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-muted">
          <p aria-live="polite">{sauve ? t.draftSaved : t.draft}</p>
          {brouillonRepris && onEffacerBrouillon && (
            <button
              type="button"
              onClick={() => {
                clearTimeout(minuteur.current);
                localStorage.removeItem(cleBrouillon);
                onEffacerBrouillon();
              }}
              className="min-h-11 rounded-btn px-1 font-semibold text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ink"
            >
              {t.startOver}
            </button>
          )}
        </div>
      )}

      <Section>
        <SelecteurPhotos
          dossier={dossierPhotos}
          initiales={photosInitiales}
          erreur={e.photos}
          onEnvoiEnCours={setPhotosEnCours}
          onChange={planifierSauvegarde}
          t={t.photos}
        />
      </Section>

      <Section titre={t.details}>
        <Champ id="titre" label={t.title} aide={t.titleHelp} erreur={e.titre}>
          <input
            id="titre"
            name="titre"
            defaultValue={v?.titre}
            maxLength={100}
            autoComplete="off"
            placeholder={t.titlePlaceholder}
            {...aria("titre")}
            className={classeChamp}
          />
        </Champ>

        <Champ id="categorie" label={t.category} erreur={e.categorie}>
          <select
            id="categorie"
            name="categorie"
            value={categorie}
            onChange={(ev) => changerCategorie(ev.target.value)}
            {...aria("categorie")}
            className={classeChamp}
          >
            <option value="" disabled>
              {t.pickCategory}
            </option>
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {noms.categories[c.slug] ?? c.nom}
              </option>
            ))}
          </select>
        </Champ>

        {/* L'état n'a pas de sens pour un terrain, un logement, un emploi ou un service */}
        {avecEtat(categorie) && (
          <fieldset aria-describedby={e.etat ? "etat-ere" : undefined} className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-semibold">{t.condition}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ETATS.map((et) => (
                <label key={et.slug} className={classeChoix}>
                  <input
                    type="radio"
                    name="etat"
                    value={et.slug}
                    defaultChecked={v?.etat === et.slug}
                    className="sr-only"
                  />
                  {noms.conditions[et.slug] ?? et.nom}
                </label>
              ))}
            </div>
            <p id="etat-ere" aria-live="polite" className="text-sm text-wouj empty:hidden">
              {e.etat ?? ""}
            </p>
          </fieldset>
        )}
      </Section>

      <Section>
        <div className="flex flex-col gap-2">
          {!gratuit && (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="prix" className="text-sm font-semibold">
                  {t.price}
                </label>
                <div className="flex gap-2">
                  <input
                    id="prix"
                    name="prix"
                    inputMode="numeric"
                    autoComplete="off"
                    defaultValue={v?.prix}
                    onChange={(ev) => setPrixSaisi(ev.target.value)}
                    placeholder={t.pricePlaceholder}
                    aria-invalid={e.prix ? true : undefined}
                    aria-describedby={e.prix ? "prix-ere" : equivalent ? "prix-aide" : undefined}
                    className={`${classeChamp} flex-1 tabular-nums`}
                  />
                  <fieldset className="flex shrink-0 overflow-hidden rounded-btn border border-champ">
                    <legend className="sr-only">{t.currency}</legend>
                    {(["HTG", "USD"] as const).map((d) => (
                      <label
                        key={d}
                        className="flex h-12 w-16 cursor-pointer items-center justify-center text-sm font-semibold text-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-bleu"
                      >
                        <input
                          type="radio"
                          name="devise"
                          value={d}
                          checked={devise === d}
                          onChange={() => {
                            setDevise(d);
                            setDeviseChoisie(true);
                          }}
                          className="sr-only"
                        />
                        {d === "USD" ? "$ US" : "HTG"}
                      </label>
                    ))}
                  </fieldset>
                </div>
                {equivalent && !e.prix && (
                  <p id="prix-aide" className="text-xs text-muted tabular-nums">
                    {remplir(t.equivalent, { montant: equivalent })}
                  </p>
                )}
                <p id="prix-ere" aria-live="polite" className="text-sm text-wouj empty:hidden">
                  {e.prix ?? ""}
                </p>
              </div>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
                <input type="checkbox" name="a_debattre" defaultChecked={v?.a_debattre} className={classeCase} />
                {t.negotiable}
              </label>
            </>
          )}
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
            <input
              type="checkbox"
              name="gratuit"
              checked={gratuit}
              onChange={(ev) => setGratuit(ev.target.checked)}
              className={classeCase}
            />
            {t.free}
          </label>
          {/* Un don garde une devise valable : le serveur met le prix à 0 */}
          {gratuit && <input type="hidden" name="devise" value={devise} />}
        </div>
      </Section>

      <Section titre={t.location}>
        <div className="grid grid-cols-2 gap-3">
          <Champ id="departement" label={t.department} erreur={e.departement}>
            <select
              id="departement"
              name="departement"
              value={departement}
              onChange={(ev) => setDepartement(ev.target.value)}
              {...aria("departement")}
              className={classeChamp}
            >
              <option value="" disabled>
                {t.pick}
              </option>
              {DEPARTEMENTS.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {noms.departments[d.slug] ?? d.nom}
                </option>
              ))}
            </select>
          </Champ>
          <Champ id="commune" label={t.commune} erreur={e.commune}>
            <input
              id="commune"
              name="commune"
              list="communes"
              defaultValue={v?.commune}
              maxLength={60}
              autoComplete="off"
              placeholder={t.communePlaceholder}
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
          id="quartier"
          label={t.neighborhood}
          aide={t.neighborhoodHelp}
          erreur={e.quartier}
        >
          <input
            id="quartier"
            name="quartier"
            defaultValue={v?.quartier}
            maxLength={60}
            autoComplete="off"
            placeholder={t.neighborhoodPlaceholder}
            {...aria("quartier")}
            className={classeChamp}
          />
        </Champ>

        <Champ
          id="description"
          label={t.description}
          aide={t.descriptionHelp}
          erreur={e.description}
        >
          <textarea
            id="description"
            name="description"
            rows={5}
            maxLength={3000}
            defaultValue={v?.description}
            placeholder={t.descriptionPlaceholder}
            {...aria("description")}
            className={`${classeChamp} h-auto py-3`}
          />
        </Champ>
      </Section>

      {e.general && (
        <p role="alert" className="rounded-btn bg-wouj/10 p-3 text-sm text-wouj">
          {e.general}
        </p>
      )}

      {/* Mobile : bouton collé en bas de l'écran, toujours à portée de pouce */}
      <div className="sticky bottom-0 z-10 -mx-[max(1rem,env(safe-area-inset-left))] border-t border-hairline bg-canvas/95 px-[max(1rem,env(safe-area-inset-left))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <button
          type="submit"
          disabled={enCours || photosEnCours}
          className={`${classeBoutonPrincipal} w-full`}
        >
          {enCours ? (libelleEnCours ?? t.publishing) : photosEnCours ? t.photosUploading : (libelle ?? t.publish)}
        </button>
      </div>
    </form>
  );
}
