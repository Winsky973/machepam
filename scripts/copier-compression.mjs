// Copie le script de browser-image-compression dans public/vendor/ pour que
// son Web Worker le charge depuis MachePam plutôt que depuis cdn.jsdelivr.net
// (un téléchargement externe de moins, et aucune dépendance à un CDN tiers).
// Lancé automatiquement avant `npm run dev` et `npm run build`.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const source = require.resolve("browser-image-compression/dist/browser-image-compression.js");
mkdirSync("public/vendor", { recursive: true });
copyFileSync(source, "public/vendor/browser-image-compression.js");
