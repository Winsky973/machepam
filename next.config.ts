import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // CSS (Tailwind, ~8 Ko gzip) dans le <head> : un aller-retour de moins avant
    // le premier affichage, soit ~2 s en Slow 3G (e2e/budgets.spec.ts)
    inlineCss: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
