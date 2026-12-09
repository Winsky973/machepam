// Icônes de la navigation (en-tête, barre du bas) et de la fiche, tracés de la maquette.
// Décoratives : le texte ou l'aria-label du lien porte le sens.

type Props = { className?: string };

const base = {
  "aria-hidden": true,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

export function IconeAkey({ className = "h-[22px] w-[22px]" }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
    </svg>
  );
}

export function IconeFavori({ className = "h-[22px] w-[22px]" }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
    </svg>
  );
}

export function IconePibliye({ className = "h-[22px] w-[22px]" }: Props) {
  return (
    <svg {...base} className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

export function IconeAnonsMwen({ className = "h-[22px] w-[22px]" }: Props) {
  return (
    <svg {...base} className={className}>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8 9h8M8 13h8M8 17h5" />
    </svg>
  );
}

export function IconeKont({ className = "h-5 w-5" }: Props) {
  return (
    <svg {...base} className={className}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </svg>
  );
}

// Fiche annonce
export function IconeRetour({ className = "h-5 w-5" }: Props) {
  return (
    <svg {...base} strokeWidth={2.2} className={className}>
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

export function IconePataje({ className = "h-[18px] w-[18px]" }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
    </svg>
  );
}

export function IconeBouclier({ className = "h-[18px] w-[18px]" }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />
    </svg>
  );
}

export function IconeDrapo({ className = "h-4 w-4" }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M5 21V4h11l-1.5 4L16 12H5" />
    </svg>
  );
}

export function IconeMesaj({ className = "h-5 w-5" }: Props) {
  return (
    <svg {...base} className={className}>
      <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z" />
    </svg>
  );
}

export function IconeFemen({ className = "h-5 w-5" }: Props) {
  return (
    <svg {...base} strokeWidth={2.2} className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
