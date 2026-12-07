import { join } from "node:path";
import { expect, test } from "@playwright/test";
import {
  metadonneesTrouvees,
  OPTIONS_GRANDE,
  OPTIONS_MINIATURE,
  OPTIONS_MOYENNE,
  URL_LIB_COMPRESSION,
} from "../src/lib/compression";
import { segmentExifGps } from "../src/lib/exif.fixture";

// Règle 2 : une photo prise avec sa position GPS ressort de la compression sans
// aucune métadonnée. Vraie librairie (browser-image-compression), réglages de
// l'application, vrai navigateur. Aucun réseau ni compte : page vide.
const LIBRAIRIE = join(process.cwd(), "node_modules/browser-image-compression/dist/browser-image-compression.js");

declare global {
  interface Window {
    imageCompression: (f: File, o: Record<string, unknown>) => Promise<Blob>;
  }
}

test("le Web Worker de compression charge son script depuis MachePam, jamais depuis un CDN", async ({ page }) => {
  const externes: string[] = [];
  page.context().on("request", (r) => {
    if (!r.url().startsWith("http://localhost")) externes.push(r.url());
  });
  await page.goto("/konekte"); // une page du site : même origine que /vendor/
  await page.addScriptTag({ url: URL_LIB_COMPRESSION });

  const type = await page.evaluate(async (reglages) => {
    const c = document.createElement("canvas");
    c.width = 1600;
    c.height = 1200;
    c.getContext("2d")!.fillRect(0, 0, 800, 600);
    const jpeg = await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.9));
    // Réglages exacts de l'application : Web Worker et libURL compris
    const b = await window.imageCompression(new File([jpeg], "foto.jpg", { type: "image/jpeg" }), reglages);
    return b.type;
  }, OPTIONS_GRANDE);

  expect(type).toBe("image/webp");
  expect(externes.filter((u) => u.includes("jsdelivr"))).toEqual([]);
});

test("la compression retire l'EXIF et le GPS des trois tailles, miniature sous 15 Ko", async ({ page }) => {
  await page.setContent("<!doctype html><title>exif</title>");
  await page.addScriptTag({ path: LIBRAIRIE });

  const r = await page.evaluate(
    async ({ exif, reglages }) => {
      // Une « photo » 2000 × 1500 avec du détail, encodée en JPEG puis marquée GPS
      const c = document.createElement("canvas");
      c.width = 2000;
      c.height = 1500;
      const ctx = c.getContext("2d")!;
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle = `hsl(${(i * 37) % 360} 70% 50%)`;
        ctx.fillRect((i * 97) % 2000, (i * 53) % 1500, 120, 90);
      }
      const jpeg = new Uint8Array(await (await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.9))).arrayBuffer());
      const photo = new Uint8Array([...jpeg.subarray(0, 2), ...exif, ...jpeg.subarray(2)]);
      const fichier = new File([photo], "foto.jpg", { type: "image/jpeg" });

      // Même enchaînement que SelecteurPhotos : la grande depuis l'original,
      // la moyenne et la miniature depuis la grande. Sans Web Worker : la page
      // de test n'a pas le script /vendor/, le réencodage canvas est le même.
      const [grande, moyenne, miniature] = reglages;
      const g = await window.imageCompression(fichier, { ...grande, useWebWorker: false });
      const source = new File([g], "foto.webp", { type: "image/webp" });
      const blobs = [
        g,
        await window.imageCompression(source, { ...moyenne, useWebWorker: false }),
        await window.imageCompression(source, { ...miniature, useWebWorker: false }),
      ];
      const sorties = [];
      for (const b of blobs) {
        const img = await createImageBitmap(b);
        sorties.push({ type: b.type, largeur: img.width, octets: Array.from(new Uint8Array(await b.arrayBuffer())) });
      }
      return { entree: Array.from(photo), sorties };
    },
    { exif: segmentExifGps(), reglages: [OPTIONS_GRANDE, OPTIONS_MOYENNE, OPTIONS_MINIATURE] },
  );

  // Contrôle du test lui-même : la photo d'entrée porte bien l'EXIF GPS
  expect(metadonneesTrouvees(Uint8Array.from(r.entree))).toEqual(["EXIF"]);

  const [grande, moyenne, miniature] = r.sorties;
  for (const [sortie, largeurMax] of [[grande, 1600], [moyenne, 800], [miniature, 320]] as const) {
    expect(sortie.type).toBe("image/webp");
    expect(sortie.largeur).toBeLessThanOrEqual(largeurMax);
    expect(metadonneesTrouvees(Uint8Array.from(sortie.octets))).toEqual([]);
  }
  // Règle 7 : miniature sous 15 Ko
  expect(miniature.octets.length).toBeLessThan(15 * 1024);
});
