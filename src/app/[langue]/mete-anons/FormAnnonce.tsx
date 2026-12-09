"use client";

import { type ReactNode, useActionState, useCallback, useEffect, useRef, useState } from "react";
import Avis from "@/components/Avis";
import Champ, { classeBoutonPrincipal, classeChamp } from "@/components/Champ";
import { brouillonDepuisFormulaire, estVide } from "@/lib/brouillon";
import { equivalentPrix, formatPrix, type Devise, urlPhoto } from "@/lib/format";
import { CATEGORIES, DEPARTEMENTS, ETATS } from "@/lib/haiti";
import type { Langue } from "@/lib/langues";
import { cheminMiniature } from "@/lib/photos";
import { avecEtat, lirePrix } from "@/lib/validation/annonce";
import type { Messages } from "@/messages/ht";
import { remplir } from "@/messages/remplir";
import type { EtatAnnonce, ValeursAnnonce } from "./actions";
import SelecteurPhotos from "./SelecteurPhotos";

const ORDRE_CHAMPS = ["titre", "categorie", "etat", "description", "prix", "departement", "commune", "quartier"] as const;

const classeCase = "h-[22px] w-[22px] shrink-0 accent-wouj";
// Choix en boutons (état) : bordure encre et fond gris quand coché
const classeChoix =
  "flex min-h-12 cursor-pointer items-center justify-center rounded-btn border border-champ px-3 text-center text-sm font-semibold text-ink has-checked:border-2 has-checked:border-ink has-checked:bg-surface-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink";

// Attente après la dernière frappe avant d'écrire le brouillon
const DELAI_SAUVEGARDE_MS = 600;

type ActionAnnonce = (etat: EtatAnnonce, form: FormData) => Promise<EtatAnnonce>;

// Titre de section, visible à partir de la tablette (la maquette mobile n'en a pas).
// Omis quand le premier champ porte déjà le même libellé (Foto, Pri) : ce
// libellé prend alors la taille d'un titre.
function Section({ titre, children }: { titre?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-6 md:gap-[18px] md:border-t md:border-hairline md:pt-6 md:first-of-type:border-0 md:first-of-type:pt-0">
      {titre && <h2 className="hidden text-lg font-bold md:block">{titre}</h2>}
      {children}
    </section>
  );
}

// Ce que montre la carte « Jan l ap parèt », relu dans le formulaire à chaque saisie
type Apercu = { titre: string; photo: string; commune: string; etat: string };
function lireApercu(f: FormData): Apercu {
  return {
    titre: String(f.get("titre") ?? "").trim(),
    photo: String(f.get("photos") ?? ""),
    commune: String(f.get("commune") ?? "").trim(),
    etat: String(f.get("etat") ?? ""),
  };
}

// Formulaire commun : publication (sans valeurs initiales) et modification.
// Avec `cleBrouillon`, la saisie est gardée sur le téléphone tant qu'elle n'est pas publiée.
export default function FormAnnonce({
  entete,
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
  entete?: ReactNode; // titre de la page (rendu serveur), en haut de la colonne du formulaire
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
  const [apercu, setApercu] = useState<Apercu>(() => ({
    titre: initiales?.titre ?? "",
    photo: photosInitiales[0] ?? "",
    commune: initiales?.commune ?? "",
    etat: initiales?.etat ?? "",
  }));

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

  // Chaque saisie : la carte « Jan l ap parèt » suit, le brouillon est planifié
  const rafraichir = useCallback(() => {
    if (form.current) setApercu(lireApercu(new FormData(form.current)));
    planifierSauvegarde();
  }, [planifierSauvegarde]);

  // Après un envoi refusé : focus sur le premier champ en erreur, et le
  // brouillon (effacé à l'envoi) est réécrit
  useEffect(() => {
    if (!etat) return;
    const premier = ORDRE_CHAMPS.find((nom) => etat.erreurs[nom]);
    if (premier) form.current?.querySelector<HTMLElement>(`[name="${premier}"]`)?.focus();
    rafraichir();
  }, [etat, rafraichir]);

  const communes = DEPARTEMENTS.find((d) => d.slug === departement)?.communes ?? [];
  const aria = (nom: keyof NonNullable<EtatAnnonce>["erreurs"]) => ({
    "aria-invalid": e[nom] ? true : undefined,
    "aria-describedby": e[nom] ? `${nom}-ere` : undefined,
  });

  const prix = lirePrix(prixSaisi);
  const equivalent = taux && prix ? equivalentPrix(prix, devise, taux, langue) : null;

  const prixApercu = gratuit ? t.freePrice : prix ? formatPrix(prix, devise, langue) : null;
  const lieuApercu = [
    [apercu.commune, noms.departments[departement]].filter(Boolean).join(", "),
    avecEtat(categorie) && apercu.etat ? noms.conditions[apercu.etat] : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    // Ordinateur : « Jan l ap parèt » à droite du formulaire ; tablette : dessous
    <div className="lg:flex lg:items-start lg:gap-12">
      <form
        ref={form}
        action={action}
        onChange={rafraichir}
        onSubmit={() => {
          // Publication en cours : le brouillon n'a plus lieu d'être (réécrit si l'envoi est refusé)
          clearTimeout(minuteur.current);
          if (cleBrouillon) localStorage.removeItem(cleBrouillon);
        }}
        className="flex w-full min-w-0 max-w-[680px] flex-col gap-6 md:gap-7 lg:flex-1"
        noValidate
      >
        {entete}
        {cleBrouillon && (
          <div className="-mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-muted">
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
            onChange={rafraichir}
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

          {/* Dès la tablette : catégorie et état côte à côte */}
          <div className="flex flex-col gap-6 md:grid md:grid-cols-2 md:gap-4">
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
                <legend className="mb-1.5 text-[15px] font-semibold">{t.condition}</legend>
                <div className="grid grid-cols-2 gap-2">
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
          </div>

          <Champ id="description" label={t.description} aide={t.descriptionHelp} erreur={e.description}>
            <textarea
              id="description"
              name="description"
              rows={5}
              maxLength={3000}
              defaultValue={v?.description}
              placeholder={t.descriptionPlaceholder}
              {...aria("description")}
              className={`${classeChamp} h-auto resize-y py-3 leading-normal`}
            />
          </Champ>
        </Section>

        <Section>
          <div className="flex flex-col gap-2">
            {!gratuit && (
              <div className="flex flex-col gap-1.5 md:gap-3">
                {/* Libellé du champ et titre de la section Pri dès la tablette */}
                <label htmlFor="prix" className="text-[15px] font-semibold md:text-lg md:font-bold">
                  {t.price}
                </label>
                <div className="flex gap-2 md:max-w-[420px] md:gap-2.5">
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
                        className="flex h-12 w-[60px] cursor-pointer items-center justify-center text-[15px] font-semibold text-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-bleu md:w-16"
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
                  <p id="prix-aide" className="text-[13px] text-muted tabular-nums">
                    {remplir(t.equivalent, { montant: equivalent })}
                  </p>
                )}
                <p id="prix-ere" aria-live="polite" className="text-sm text-wouj empty:hidden">
                  {e.prix ?? ""}
                </p>
              </div>
            )}
            <div className="flex flex-col md:flex-row md:flex-wrap md:gap-x-6">
              {!gratuit && (
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-base">
                  <input type="checkbox" name="a_debattre" defaultChecked={v?.a_debattre} className={classeCase} />
                  {t.negotiable}
                </label>
              )}
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-base">
                <input
                  type="checkbox"
                  name="gratuit"
                  checked={gratuit}
                  onChange={(ev) => setGratuit(ev.target.checked)}
                  className={classeCase}
                />
                {t.free}
              </label>
            </div>
            {/* Un don garde une devise valable : le serveur met le prix à 0 */}
            {gratuit && <input type="hidden" name="devise" value={devise} />}
          </div>
        </Section>

        <Section titre={t.location}>
          {/* Mobile : département et commune sur une ligne, quartier dessous ; ensuite les trois */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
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
            <div className="col-span-2 md:col-span-1">
              <Champ id="quartier" label={t.neighborhood} erreur={e.quartier}>
                <input
                  id="quartier"
                  name="quartier"
                  defaultValue={v?.quartier}
                  maxLength={60}
                  autoComplete="off"
                  placeholder={t.neighborhoodPlaceholder}
                  aria-invalid={e.quartier ? true : undefined}
                  aria-describedby={e.quartier ? "quartier-ere" : "quartier-aide"}
                  className={classeChamp}
                />
              </Champ>
            </div>
          </div>
          {/* Aide du quartier sous la ligne entière (maquette) */}
          <p id="quartier-aide" className="-mt-3 text-[13px] text-muted md:-mt-2">
            {t.neighborhoodHelp}
          </p>
        </Section>

        {e.general && <Avis ton="erreur">{e.general}</Avis>}

        {/* Mobile : bouton collé en bas de l'écran, toujours à portée de pouce ; ensuite, à droite sous un trait */}
        <div className="sticky bottom-0 z-10 -mx-[max(1.25rem,env(safe-area-inset-left))] border-t border-hairline bg-canvas/95 px-[max(1.25rem,env(safe-area-inset-left))] pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 backdrop-blur md:static md:mx-0 md:flex md:justify-end md:bg-transparent md:px-0 md:pb-0 md:pt-6 md:backdrop-blur-none">
          <button
            type="submit"
            disabled={enCours || photosEnCours}
            className={`${classeBoutonPrincipal} h-14 w-full text-[17px] md:h-[52px] md:w-auto md:px-7 md:text-base`}
          >
            {enCours ? (libelleEnCours ?? t.publishing) : photosEnCours ? t.photosUploading : (libelle ?? t.publish)}
          </button>
        </div>
      </form>

      {/* « Jan l ap parèt » : la carte telle qu'elle sera dans les listes, et des conseils (pas sur mobile) */}
      <aside
        aria-labelledby="apercu-tit"
        className="mt-10 hidden max-w-[680px] grid-cols-2 items-start gap-4 md:grid lg:sticky lg:top-28 lg:mt-0 lg:flex lg:w-[340px] lg:shrink-0 lg:flex-col lg:items-stretch"
      >
        <h2 id="apercu-tit" className="col-span-2 text-[15px] font-semibold text-muted">
          {t.preview}
        </h2>
        <div className="flex flex-col gap-1.5 rounded-card border border-hairline p-4 shadow-float">
          <div className="aspect-square overflow-hidden rounded-btn bg-surface-strong">
            {apercu.photo && (
              // eslint-disable-next-line @next/next/no-img-element -- miniature déjà envoyée (src/lib/photos.ts)
              <img src={urlPhoto(cheminMiniature(apercu.photo))} alt="" width={320} height={320} className="h-full w-full object-cover" />
            )}
          </div>
          <p className={`mt-1.5 line-clamp-2 break-words font-semibold ${apercu.titre ? "" : "text-muted"}`}>
            {apercu.titre || t.previewTitle}
          </p>
          {prixApercu && <p className="text-[17px] font-bold tabular-nums">{prixApercu}</p>}
          {lieuApercu && <p className="text-sm text-muted">{lieuApercu}</p>}
        </div>
        <div className="rounded-card border border-hairline bg-surface-soft px-5 py-4">
          <p className="text-[15px] font-bold">{t.tipsTitle}</p>
          <ul className="mt-1.5 list-disc pl-[18px] text-sm leading-relaxed text-body">
            <li>{t.tipPhotos}</li>
            <li>{t.tipCondition}</li>
            <li>{t.tipDuration}</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
