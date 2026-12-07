import { describe, expect, it } from "vitest";
import { metadonneesTrouvees, OPTIONS_GRANDE, OPTIONS_MINIATURE, OPTIONS_MOYENNE } from "./compression";
import { avecExifGps } from "./exif.fixture";

// JPEG minimal : SOI, un segment APP0 (JFIF), début des pixels (SOS), fin
const JPEG = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x07, 0x4a, 0x46, 0x49, 0x46, 0x00, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9,
]);

function webp(...blocs: [string, number[]][]) {
  const corps = blocs.flatMap(([nom, d]) => {
    const n = d.length;
    return [...nom].map((c) => c.charCodeAt(0)).concat([n & 255, (n >> 8) & 255, 0, 0], d, n % 2 ? [0] : []);
  });
  const t = corps.length + 4;
  return new Uint8Array([..."RIFF"].map((c) => c.charCodeAt(0)).concat([t & 255, (t >> 8) & 255, 0, 0], [..."WEBP"].map((c) => c.charCodeAt(0)), corps));
}

describe("metadonneesTrouvees", () => {
  it("trouve l'EXIF (GPS) d'une photo de téléphone", () => {
    expect(metadonneesTrouvees(JPEG)).toEqual([]);
    expect(metadonneesTrouvees(avecExifGps(JPEG))).toEqual(["EXIF"]);
  });

  it("lit les blocs d'un WebP", () => {
    expect(metadonneesTrouvees(webp(["VP8 ", [1, 2, 3]]))).toEqual([]);
    expect(metadonneesTrouvees(webp(["VP8X", Array(10).fill(0)], ["VP8 ", [1, 2, 3]], ["EXIF", [0x49, 0x49]]))).toEqual(["EXIF"]);
    expect(metadonneesTrouvees(webp(["VP8 ", [1, 2, 3]], ["XMP ", [0x3c]]))).toEqual(["XMP"]);
  });
});

describe("réglages de compression", () => {
  it("réencodent en WebP sans garder l'EXIF", () => {
    for (const o of [OPTIONS_GRANDE, OPTIONS_MOYENNE, OPTIONS_MINIATURE]) {
      expect(o.fileType).toBe("image/webp");
      expect(o.preserveExif).toBe(false);
      expect(o.libURL).toBe("/vendor/browser-image-compression.js"); // pas de CDN externe
    }
  });

  it("visent ~1600, ~800 et ~320 px, miniature sous 15 Ko", () => {
    expect([OPTIONS_GRANDE, OPTIONS_MOYENNE, OPTIONS_MINIATURE].map((o) => o.maxWidthOrHeight)).toEqual([1600, 800, 320]);
    expect(OPTIONS_MINIATURE.maxSizeMB * 1024 * 1024).toBeLessThan(15 * 1024);
  });
});
