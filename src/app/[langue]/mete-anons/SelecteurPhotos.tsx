"use client";

import imageCompression from "browser-image-compression";
import { useEffect, useRef, useState } from "react";
import { urlPhoto } from "@/lib/format";
import { OPTIONS_GRANDE, OPTIONS_MINIATURE, OPTIONS_MOYENNE } from "@/lib/compression";
import { cheminMiniature, cheminMoyen, fichiersPhoto, nouveauChemin } from "@/lib/photos";
import { supabaseNavigateur } from "@/lib/supabase/client";
import { MAX_PHOTOS } from "@/lib/validation/annonce";
import type { Messages } from "@/messages/ht";
import { remplir } from "@/messages/remplir";

// dejaPubliee : photo enregistrée sur l'annonce. On ne la supprime pas du stockage ici :
// c'est le serveur qui le fait après l'enregistrement (si le vendeur abandonne, rien n'est perdu).
type Photo = { chemin: string; apercu: string; dejaPubliee: boolean };

// Compresse sur le téléphone (économise les données), puis envoie directement à Supabase Storage.
export default function SelecteurPhotos({
  dossier,
  initiales = [],
  erreur,
  onEnvoiEnCours,
  onChange,
  t,
}: {
  dossier: string; // id de l'utilisateur
  initiales?: string[]; // photos déjà publiées (modification d'annonce)
  erreur?: string;
  onEnvoiEnCours: (enCours: boolean) => void;
  onChange?: () => void; // une photo ajoutée, retirée ou déplacée (brouillon)
  t: Messages["listingForm"]["photos"];
}) {
  const [photos, setPhotos] = useState<Photo[]>(() =>
    initiales.map((chemin) => ({ chemin, apercu: urlPhoto(cheminMiniature(chemin)), dejaPubliee: true })),
  );
  const [enCours, setEnCours] = useState(0);
  const [message, setMessage] = useState("");
  // Photos glissées au-dessus de la case « Ajoute » (ordinateur)
  const [survol, setSurvol] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // Prévient le formulaire tant qu'au moins une photo est en cours d'envoi
  useEffect(() => onEnvoiEnCours(enCours > 0), [enCours, onEnvoiEnCours]);

  // Prévient le formulaire après chaque changement de la liste (pas au montage)
  const premierRendu = useRef(true);
  useEffect(() => {
    if (premierRendu.current) {
      premierRendu.current = false;
      return;
    }
    onChange?.();
  }, [photos, onChange]);

  async function ajouter(fichiers: FileList | null) {
    if (!fichiers?.length) return;
    const place = MAX_PHOTOS - photos.length - enCours;
    const choisis = Array.from(fichiers).slice(0, place);
    if (fichiers.length > place) setMessage(remplir(t.max, { max: MAX_PHOTOS }));
    else setMessage("");
    if (input.current) input.current.value = "";
    if (!choisis.length) return;

    setEnCours((n) => n + choisis.length);
    const supabase = supabaseNavigateur();

    await Promise.all(
      choisis.map(async (fichier) => {
        try {
          // Réencodage WebP : retire EXIF et GPS (règle 2, voir @/lib/compression).
          // Moyenne et miniature partent de la grande, déjà propre et plus légère.
          const grande = await imageCompression(fichier, { ...OPTIONS_GRANDE });
          const source = new File([grande], "foto.webp", { type: "image/webp" });
          const [moyenne, petite] = await Promise.all([
            imageCompression(source, { ...OPTIONS_MOYENNE }),
            imageCompression(source, { ...OPTIONS_MINIATURE }),
          ]);
          const chemin = nouveauChemin(dossier, crypto.randomUUID());
          const options = { contentType: "image/webp", cacheControl: "31536000" };
          const envois = await Promise.all([
            supabase.storage.from("foto").upload(chemin, grande, options),
            supabase.storage.from("foto").upload(cheminMoyen(chemin), moyenne, options),
            supabase.storage.from("foto").upload(cheminMiniature(chemin), petite, options),
          ]);
          const echec = envois.find((r) => r.error);
          if (echec) {
            // Pas de photo à moitié envoyée : on efface ce qui est arrivé
            await supabase.storage.from("foto").remove(fichiersPhoto(chemin));
            throw echec.error;
          }
          setPhotos((p) => [...p, { chemin, apercu: urlPhoto(cheminMiniature(chemin)), dejaPubliee: false }]);
        } catch {
          setMessage(t.uploadFailed);
        } finally {
          setEnCours((n) => n - 1);
        }
      }),
    );
  }

  async function retirer(photo: Photo) {
    setPhotos((p) => p.filter((x) => x.chemin !== photo.chemin));
    // Photo envoyée pendant cette session et jamais enregistrée : on peut l'effacer tout de suite
    if (!photo.dejaPubliee) {
      await supabaseNavigateur()
        .storage.from("foto")
        .remove(fichiersPhoto(photo.chemin));
    }
  }

  function mettrePrincipale(chemin: string) {
    setPhotos((p) => [...p.filter((x) => x.chemin === chemin), ...p.filter((x) => x.chemin !== chemin)]);
  }

  const plein = photos.length + enCours >= MAX_PHOTOS;

  return (
    <div className="flex flex-col gap-2 md:gap-2.5">
      {/* Titre de la section Foto dès la tablette */}
      <span id="photos-label" className="text-[15px] font-semibold md:text-lg md:font-bold">
        {t.label}{" "}
        <span className="text-[15px] font-normal text-muted tabular-nums">
          {remplir(t.count, { n: photos.length, max: MAX_PHOTOS })}
        </span>
      </span>
      {photos.map((p) => (
        <input key={p.chemin} type="hidden" name="photos" value={p.chemin} />
      ))}
      <ul aria-labelledby="photos-label" className="grid grid-cols-4 gap-2 md:gap-2.5">
        {photos.map((p, i) => (
          <li
            key={p.chemin}
            className={`relative aspect-square overflow-hidden rounded-[10px] bg-surface-strong md:rounded-btn ${i === 0 ? "border-2 border-ink" : ""}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local, déjà compressé */}
            <img src={p.apercu} alt={remplir(t.photoAlt, { i: i + 1 })} width={320} height={320} className="h-full w-full object-cover" />
            {i === 0 ? (
              <span className="absolute bottom-1 left-1 rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-semibold text-white md:bottom-1.5 md:left-1.5 md:px-2 md:text-xs">
                {t.main}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => mettrePrincipale(p.chemin)}
                aria-label={remplir(t.makeMain, { i: i + 1 })}
                className="absolute bottom-1 left-1 flex h-9 w-9 items-center justify-center rounded-full bg-canvas/90 text-base shadow-float hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-bleu"
              >
                <span aria-hidden="true">★</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => retirer(p)}
              aria-label={remplir(t.remove, { i: i + 1 })}
              className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full bg-ink/80 text-white hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
            >
              <span aria-hidden="true">✕</span>
            </button>
          </li>
        ))}
        {Array.from({ length: enCours }, (_, i) => (
          <li key={`c${i}`} className="flex aspect-square items-center justify-center rounded-[10px] bg-surface-strong text-xs text-muted motion-safe:animate-pulse md:rounded-btn">
            {t.uploading}
          </li>
        ))}
        {!plein && (
          <li>
            <label
              // Zone de dépôt : on peut aussi y glisser des photos depuis l'ordinateur
              onDragOver={(e) => {
                e.preventDefault();
                setSurvol(true);
              }}
              onDragLeave={() => setSurvol(false)}
              onDrop={(e) => {
                e.preventDefault();
                setSurvol(false);
                ajouter(e.dataTransfer.files);
              }}
              className={`flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[10px] border-[1.5px] border-dashed text-sm font-semibold text-ink transition-colors hover:border-ink hover:bg-surface-soft focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ink md:rounded-btn ${
                survol ? "border-ink bg-surface-soft" : "border-muted"
              }`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
              {t.add}
              <input
                ref={input}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => ajouter(e.target.files)}
              />
            </label>
          </li>
        )}
      </ul>
      <p className="text-[13px] text-muted md:text-sm">
        <span className="hidden md:inline">{t.drop} </span>
        {t.help}
      </p>
      <p aria-live="polite" className="text-sm text-wouj empty:hidden">
        {erreur ?? message}
      </p>
    </div>
  );
}
