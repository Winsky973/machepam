// Recopie scripts/service-worker.js dans public/sw.js avec la version du
// déploiement : un nouveau déploiement vide les caches des fichiers de l'ancien
// (voir « activate » dans le service worker). Lancé avant `npm run dev` et `npm run build`.
import { readFileSync, writeFileSync } from "node:fs";

const version = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || Date.now().toString(36);
const source = readFileSync("scripts/service-worker.js", "utf8");
writeFileSync("public/sw.js", source.replace("__VERSION__", version));
