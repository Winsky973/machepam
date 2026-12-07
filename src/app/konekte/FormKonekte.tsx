"use client";

import { useActionState, useEffect, useState } from "react";
import { classeBoutonPrincipal, classeChamp } from "@/components/Champ";
import { DELAI_RENVOI_S, LONGUEUR_CODE } from "@/lib/validation/konekte";
import { envoyerCode, verifierCode, type EtatCode, type EtatEmail } from "./actions";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

// Étape 1 (email) puis étape 2 (code). L'étape 2 s'affiche dès que l'envoi a réussi.
export default function FormKonekte({ next }: { next: string }) {
  const [etat, envoyer, envoiEnCours] = useActionState<EtatEmail, FormData>(envoyerCode, null);
  const [changerEmail, setChangerEmail] = useState(false);

  // Un nouvel envoi réussi ramène toujours à l'étape du code
  const [dernierEnvoi, setDernierEnvoi] = useState<number | undefined>();
  if (etat?.envoyeLe && etat.envoyeLe !== dernierEnvoi) {
    setDernierEnvoi(etat.envoyeLe);
    setChangerEmail(false);
  }

  if (etat?.ok && etat.envoyeLe && !changerEmail) {
    return (
      <EtapeCode
        key={etat.envoyeLe} // nouveau code : champ, erreur et compte à rebours repartent de zéro
        email={etat.email}
        next={next}
        envoyeLe={etat.envoyeLe}
        renvoyer={envoyer}
        renvoiEnCours={envoiEnCours}
        onChangerEmail={() => setChangerEmail(true)}
      />
    );
  }

  const erreur = etat && !etat.ok ? etat.message : "";
  return (
    <form action={envoyer} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="next" value={next} />
      <label htmlFor="email" className="text-sm font-semibold">
        Imèl
      </label>
      <input
        id="email"
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        spellCheck={false}
        required
        defaultValue={etat?.email}
        placeholder="non@gmail.com…"
        aria-invalid={erreur ? true : undefined}
        aria-describedby="email-ere"
        className={classeChamp}
      />
      <p id="email-ere" aria-live="polite" className="min-h-5 text-sm text-wouj">
        {erreur}
      </p>
      <button type="submit" disabled={envoiEnCours} className={classeBoutonPrincipal}>
        {envoiEnCours ? "Ap voye…" : "Voye kòd la"}
      </button>

      <div className="my-2 flex items-center gap-3 text-sm text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-hairline" />
        oswa
        <span className="h-px flex-1 bg-hairline" />
      </div>
      <div
        aria-disabled="true"
        className="flex items-center justify-between gap-3 rounded-btn border border-dashed border-hairline px-4 py-3 text-muted"
      >
        <span className="text-sm">
          Resevwa kòd la sou WhatsApp
          <span className="block text-xs">Ap vini byento</span>
        </span>
        <span className="rounded-full bg-surface-strong px-2.5 py-0.5 text-xs font-semibold text-ink">Pita</span>
      </div>

      <p className="mt-2 text-center text-xs text-muted">
        Pa gen modpas. Si ou poko gen kont, n ap kreye l pou ou. Lè ou konekte, ou dakò ak kondisyon itilizasyon yo ak
        règ vi prive MachePam.
      </p>
    </form>
  );
}

function EtapeCode({
  email,
  next,
  envoyeLe,
  renvoyer,
  renvoiEnCours,
  onChangerEmail,
}: {
  email: string;
  next: string;
  envoyeLe: number;
  renvoyer: (f: FormData) => void;
  renvoiEnCours: boolean;
  onChangerEmail: () => void;
}) {
  const [etat, verifier, enCours] = useActionState<EtatCode, FormData>(verifierCode, null);
  const [code, setCode] = useState("");
  const reste = useCompteARebours(envoyeLe, DELAI_RENVOI_S);
  const erreur = etat?.message ?? "";

  return (
    <div>
      <button
        type="button"
        onClick={onChangerEmail}
        className={`-ml-1 flex h-11 items-center gap-1 rounded-btn px-1 text-sm text-muted hover:text-ink ${focus}`}
      >
        <span aria-hidden="true">←</span> Chanje imèl la
      </button>

      <h2 className="mt-2 text-xl font-semibold tracking-tight">Tcheke imèl ou</h2>
      <p className="mt-1 break-words text-pretty text-muted" role="status">
        Nou voye yon kòd {LONGUEUR_CODE} chif nan <strong className="font-semibold text-ink">{email}</strong>. Si ou pa
        wè l, gade nan dosye Spam lan.
      </p>

      <form action={verifier} className="mt-6 flex flex-col gap-3" noValidate>
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <label htmlFor="kod" className="text-sm font-semibold">
          Kòd la
        </label>
        <ChampCode valeur={code} onChange={setCode} invalide={!!erreur} />
        <p id="kod-ere" aria-live="polite" className="min-h-5 text-sm text-wouj">
          {erreur}
        </p>
        <button type="submit" disabled={enCours || code.length < LONGUEUR_CODE} className={classeBoutonPrincipal}>
          {enCours ? "Ap verifye…" : "Konfime"}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">Ou ka klike sou lyen ki nan imèl la tou.</p>

      <form action={renvoyer} className="mt-2 text-center">
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        {reste > 0 ? (
          <p className="flex h-11 items-center justify-center text-sm text-muted tabular-nums" aria-live="off">
            Ou ka mande yon lòt kòd nan 0:{String(reste).padStart(2, "0")}
          </p>
        ) : (
          <button
            type="submit"
            disabled={renvoiEnCours}
            className={`h-11 rounded-btn px-3 text-sm font-semibold text-ink underline underline-offset-4 ${focus}`}
          >
            {renvoiEnCours ? "Ap voye…" : "Voye yon lòt kòd"}
          </button>
        )}
      </form>
    </div>
  );
}

// Un seul vrai champ (collage, remplissage automatique du code sur mobile),
// affiché comme 6 cases d'un chiffre.
function ChampCode({ valeur, onChange, invalide }: { valeur: string; onChange: (v: string) => void; invalide: boolean }) {
  return (
    <div className="relative">
      <div aria-hidden="true" className="grid grid-cols-6 gap-2">
        {Array.from({ length: LONGUEUR_CODE }, (_, i) => (
          <div
            key={i}
            className={`flex h-14 items-center justify-center rounded-btn border text-2xl font-semibold tabular-nums ${
              invalide ? "border-wouj" : i === Math.min(valeur.length, LONGUEUR_CODE - 1) ? "border-ink" : "border-hairline"
            }`}
          >
            {valeur[i] ?? ""}
          </div>
        ))}
      </div>
      <input
        id="kod"
        name="kod"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={LONGUEUR_CODE}
        autoFocus
        value={valeur}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, LONGUEUR_CODE))}
        aria-invalid={invalide || undefined}
        aria-describedby="kod-ere"
        className={`absolute inset-0 h-full w-full rounded-btn text-transparent caret-transparent opacity-0 ${focus} focus-visible:opacity-100 focus-visible:bg-transparent`}
      />
    </div>
  );
}

// Secondes restantes avant de pouvoir redemander un code. Le composant est
// remonté à chaque envoi (key), d'où une valeur de départ calculée une fois.
function useCompteARebours(depuis: number, duree: number) {
  const [reste, setReste] = useState(() => Math.max(0, duree - Math.floor((Date.now() - depuis) / 1000)));
  useEffect(() => {
    const t = setInterval(() => {
      const r = Math.max(0, duree - Math.floor((Date.now() - depuis) / 1000));
      setReste(r);
      if (r === 0) clearInterval(t);
    }, 1000);
    return () => clearInterval(t);
  }, [depuis, duree]);
  return reste;
}
