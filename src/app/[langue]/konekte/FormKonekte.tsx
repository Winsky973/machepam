"use client";

import { useActionState, useEffect, useState } from "react";
import { classeBoutonPrincipal, classeBoutonTexte, classeChamp } from "@/components/Champ";
import { IconeMesaj } from "@/components/Icones";
import { DELAI_RENVOI_S, LONGUEUR_CODE } from "@/lib/validation/konekte";
import type { Messages } from "@/messages/ht";
import { remplir } from "@/messages/remplir";

type Textes = Messages["signIn"]["form"];
import { envoyerCode, verifierCode, type EtatCode, type EtatEmail } from "./actions";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
// Maquette : champ et bouton de 56 px, texte de 17 px
const grand = "h-14 text-[17px]";

// Étape 1 (email) puis étape 2 (code). L'étape 2 s'affiche dès que l'envoi a réussi.
export default function FormKonekte({ next, t }: { next: string; t: Textes }) {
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
        t={t}
      />
    );
  }

  const erreur = etat && !etat.ok ? etat.message : "";
  return (
    <form action={envoyer} className="flex flex-col gap-1.5" noValidate>
      <input type="hidden" name="next" value={next} />
      <label htmlFor="email" className="text-[15px] font-semibold">
        {t.email}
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
        placeholder={t.emailPlaceholder}
        aria-invalid={erreur ? true : undefined}
        aria-describedby="email-ere"
        className={`${classeChamp} ${grand}`}
      />
      <p id="email-ere" aria-live="polite" className="min-h-5 text-sm text-wouj">
        {erreur}
      </p>
      <button type="submit" disabled={envoiEnCours} className={`${classeBoutonPrincipal} ${grand}`}>
        {envoiEnCours ? t.sending : t.send}
      </button>

      <div className="my-3.5 flex items-center gap-3 text-[13px] text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-hairline" />
        {t.or}
        <span className="h-px flex-1 bg-hairline" />
      </div>
      <div
        aria-disabled="true"
        className="flex min-h-14 items-center gap-3 rounded-btn border border-dashed border-muted px-3.5 py-2.5 text-body"
      >
        <IconeMesaj className="h-[22px] w-[22px] shrink-0" />
        <span className="flex flex-1 flex-col gap-0.5">
          <span className="font-semibold">{t.whatsapp}</span>
          <span className="text-[13px]">{t.comingSoon}</span>
        </span>
        <span className="rounded-md bg-surface-strong px-2 py-0.5 text-xs font-semibold text-body">{t.later}</span>
      </div>

      <p className="mt-5 text-[13px] leading-normal text-muted">
        {t.terms}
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
  t,
}: {
  email: string;
  next: string;
  envoyeLe: number;
  renvoyer: (f: FormData) => void;
  renvoiEnCours: boolean;
  onChangerEmail: () => void;
  t: Textes;
}) {
  const [etat, verifier, enCours] = useActionState<EtatCode, FormData>(verifierCode, null);
  const [code, setCode] = useState("");
  const reste = useCompteARebours(envoyeLe, DELAI_RENVOI_S);
  const erreur = etat?.message ?? "";
  const [avantEmail, apresEmail] = remplir(t.codeSent, { n: LONGUEUR_CODE }).split("{email}");

  return (
    // data-etape-code : la page masque son accueil (« Byenveni… ») à cette étape
    <div data-etape-code>
      <button type="button" onClick={onChangerEmail} className={`-ml-1 ${classeBoutonTexte} text-[15px]`}>
        {t.changeEmail}
      </button>

      <h1 className="mt-4 text-[26px] font-bold leading-tight">{t.checkEmail}</h1>
      <p className="mt-3 break-words text-pretty text-muted" role="status">
        {avantEmail}
        <strong className="font-semibold text-ink">{email}</strong>
        {apresEmail}
      </p>

      <form action={verifier} className="mt-5 flex flex-col gap-1.5" noValidate>
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        <label htmlFor="kod" className="text-[15px] font-semibold">
          {t.code}
        </label>
        <ChampCode valeur={code} onChange={setCode} invalide={!!erreur} />
        <p id="kod-ere" aria-live="polite" className="min-h-5 text-sm text-wouj">
          {erreur}
        </p>
        <button type="submit" disabled={enCours || code.length < LONGUEUR_CODE} className={`${classeBoutonPrincipal} ${grand}`}>
          {enCours ? t.verifying : t.confirm}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">{t.linkAlso}</p>

      <form action={renvoyer} className="mt-2 text-center">
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next} />
        {reste > 0 ? (
          <p className="flex h-11 items-center justify-center text-sm text-muted tabular-nums" aria-live="off">
            {remplir(t.resendIn, { temps: `0:${String(reste).padStart(2, "0")}` })}
          </p>
        ) : (
          <button
            type="submit"
            disabled={renvoiEnCours}
            className={`${classeBoutonTexte} text-sm`}
          >
            {renvoiEnCours ? t.sending : t.resend}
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
      <div aria-hidden="true" className="grid grid-cols-6 gap-2 md:gap-2.5">
        {Array.from({ length: LONGUEUR_CODE }, (_, i) => (
          <div
            key={i}
            className={`flex h-[60px] items-center justify-center rounded-btn text-2xl font-bold tabular-nums md:h-16 md:text-[26px] ${
              invalide
                ? "border border-wouj"
                : i === Math.min(valeur.length, LONGUEUR_CODE - 1)
                  ? "border-2 border-ink"
                  : "border border-champ"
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
