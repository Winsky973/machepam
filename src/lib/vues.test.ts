import { describe, expect, it } from "vitest";
import { cheminVue, estRobot, vueAcceptee } from "./vues";

const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

describe("vues", () => {
  it("donne le chemin de la route, sans préfixe de langue", () => {
    expect(cheminVue("abc")).toBe("/vizit/abc");
  });

  it("reconnaît les robots et les aperçus de liens", () => {
    expect(estRobot(CHROME_ANDROID)).toBe(false);
    for (const agent of [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "WhatsApp/2.23.20.0 A",
      "facebookexternalhit/1.1",
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/131.0.0.0 Safari/537.36",
      "curl/8.4.0",
      "",
      null,
    ]) {
      expect(estRobot(agent)).toBe(true);
    }
  });

  it("ne compte qu'en production, depuis le site, par un navigateur", () => {
    const base = { environnement: "production", agent: CHROME_ANDROID, site: "same-origin" };
    expect(vueAcceptee(base)).toBe(true);
    // Navigateur trop ancien pour envoyer Sec-Fetch-Site
    expect(vueAcceptee({ ...base, site: null })).toBe(true);

    expect(vueAcceptee({ ...base, environnement: undefined })).toBe(false);
    expect(vueAcceptee({ ...base, environnement: "preview" })).toBe(false);
    expect(vueAcceptee({ ...base, environnement: "development" })).toBe(false);
    expect(vueAcceptee({ ...base, site: "cross-site" })).toBe(false);
    expect(vueAcceptee({ ...base, site: "same-site" })).toBe(false);
    expect(vueAcceptee({ ...base, agent: "Googlebot" })).toBe(false);
  });
});
