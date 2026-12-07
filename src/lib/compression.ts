// Réglages de compression des photos (SelecteurPhotos) et contrôle des
// métadonnées. Ce module n'importe pas la librairie de compression : il est lu
// aussi par les tests (Node et Playwright).
//
// Règle 2 : toute photo est réencodée en WebP sur le téléphone. Ce réencodage
// passe par un canvas, qui ne garde que les pixels : EXIF (dont GPS) et XMP
// disparaissent. e2e/exif.spec.ts le vérifie avec la vraie librairie.

// Le Web Worker de la librairie charge ce script : servi par MachePam
// (copié par scripts/copier-compression.mjs), pas par un CDN externe.
export const URL_LIB_COMPRESSION = "/vendor/browser-image-compression.js";

// Trois tailles par photo (voir src/lib/photos.ts). La grande est tirée de
// l'original ; la moyenne et la miniature, de la grande (déjà nettoyée, plus
// rapide sur un petit téléphone).
export const OPTIONS_GRANDE = {
  maxWidthOrHeight: 1600,
  maxSizeMB: 0.2,
  fileType: "image/webp",
  useWebWorker: true,
  libURL: URL_LIB_COMPRESSION,
  preserveExif: false, // explicite : ne jamais passer à true
} as const;

export const OPTIONS_MOYENNE = {
  maxWidthOrHeight: 800,
  maxSizeMB: 0.08,
  fileType: "image/webp",
  useWebWorker: true,
  libURL: URL_LIB_COMPRESSION,
  preserveExif: false,
} as const;

// Règle 7 : miniature < 15 Ko
export const OPTIONS_MINIATURE = {
  maxWidthOrHeight: 320,
  maxSizeMB: 0.014,
  fileType: "image/webp",
  useWebWorker: true,
  libURL: URL_LIB_COMPRESSION,
  preserveExif: false,
} as const;

const ascii = (o: Uint8Array, debut: number, longueur: number) =>
  String.fromCharCode(...o.subarray(debut, debut + longueur));

function contient(o: Uint8Array, motif: string) {
  const m = Array.from(motif, (c) => c.charCodeAt(0));
  for (let i = 0; i <= o.length - m.length; i++) {
    if (m.every((b, j) => o[i + j] === b)) return true;
  }
  return false;
}

// Liste les blocs de métadonnées présents dans une image JPEG ou WebP :
// "EXIF" (dont les coordonnées GPS) et "XMP". Une liste vide = image propre.
export function metadonneesTrouvees(o: Uint8Array): string[] {
  const trouvees = new Set<string>();

  if (ascii(o, 0, 4) === "RIFF" && ascii(o, 8, 4) === "WEBP") {
    // WebP : suite de blocs « nom (4 octets) + taille (32 bits LE) + données »
    for (let p = 12; p + 8 <= o.length; ) {
      const nom = ascii(o, p, 4);
      const taille = o[p + 4] | (o[p + 5] << 8) | (o[p + 6] << 16) | (o[p + 7] << 24);
      if (nom === "EXIF") trouvees.add("EXIF");
      if (nom === "XMP ") trouvees.add("XMP");
      p += 8 + taille + (taille % 2);
    }
  } else if (o[0] === 0xff && o[1] === 0xd8) {
    // JPEG : segments jusqu'au début des pixels (SOS, FFDA)
    for (let p = 2; p + 4 <= o.length && o[p] === 0xff && o[p + 1] !== 0xda; ) {
      const taille = (o[p + 2] << 8) | o[p + 3];
      if (o[p + 1] === 0xe1) {
        if (ascii(o, p + 4, 4) === "Exif") trouvees.add("EXIF");
        if (ascii(o, p + 4, 23) === "http://ns.adobe.com/xap") trouvees.add("XMP");
      }
      p += 2 + taille;
    }
  }

  // Filet de sécurité, quel que soit le format
  if (contient(o, "Exif\0\0")) trouvees.add("EXIF");
  if (contient(o, "http://ns.adobe.com/xap")) trouvees.add("XMP");
  return [...trouvees].sort();
}
