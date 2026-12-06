// Données de test : un segment EXIF minimal contenant une position GPS
// (latitude 18,5° N, Port-au-Prince), comme en ajoute un téléphone.
// Utilisé par src/lib/compression.test.ts et e2e/exif.spec.ts.

// TIFF little-endian : IFD0 (1 entrée : GPSInfo) → IFD GPS (2 entrées)
function tiffAvecGps() {
  const t = new DataView(new ArrayBuffer(80));
  let p = 0;
  const u16 = (v: number) => (t.setUint16(p, v, true), (p += 2));
  const u32 = (v: number) => (t.setUint32(p, v, true), (p += 4));
  u16(0x4949); u16(42); u32(8); // en-tête « II*\0 », IFD0 à l'octet 8
  u16(1); u16(0x8825); u16(4); u32(1); u32(26); u32(0); // IFD0 : GPSInfo → 26
  u16(2); // IFD GPS (octet 26)
  u16(0x0001); u16(2); u32(2); u32(0x4e); // GPSLatitudeRef = "N"
  u16(0x0002); u16(5); u32(3); u32(56); // GPSLatitude → 3 rationnels à l'octet 56
  u32(0);
  // 56 : 18/1, 30/1, 0/1 (degrés, minutes, secondes)
  [18, 1, 30, 1, 0, 1].forEach((v, i) => t.setUint32(56 + 4 * i, v, true));
  return new Uint8Array(t.buffer);
}

// Segment APP1 complet : FFE1 + taille + "Exif\0\0" + TIFF
export function segmentExifGps(): number[] {
  const charge = [..."Exif\0\0"].map((c) => c.charCodeAt(0)).concat([...tiffAvecGps()]);
  const taille = charge.length + 2;
  return [0xff, 0xe1, taille >> 8, taille & 0xff, ...charge];
}

// Insère le segment juste après le marqueur SOI (FFD8) d'un JPEG
export function avecExifGps(jpeg: Uint8Array): Uint8Array {
  return new Uint8Array([...jpeg.subarray(0, 2), ...segmentExifGps(), ...jpeg.subarray(2)]);
}
