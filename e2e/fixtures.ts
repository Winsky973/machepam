import { test as base, expect } from "@playwright/test";

// Profil « Slow 3G » de Chrome DevTools : environ 50 Ko/s dans chaque sens et
// 2 s d'aller-retour. C'est le réseau de référence du PRD.
const SLOW_3G = {
  offline: false,
  latency: 2000,
  downloadThroughput: (500 * 1024 * 0.8) / 8,
  uploadThroughput: (500 * 1024 * 0.8) / 8,
};

// Chaque page des tests passe par cette limitation réseau.
export const test = base.extend({
  // (« fournir » plutôt que « use » : ESLint le prendrait pour le hook React)
  page: async ({ page }, fournir) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", SLOW_3G);
    await fournir(page);
  },
});

export { expect };
