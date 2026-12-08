import { describe, expect, it } from "vitest";
import { depuis, duree, estDecision } from "./moderation";
import { ht } from "@/messages/ht";

describe("modération", () => {
  it("écrit une durée courte en kreyòl", () => {
    expect(duree(0, ht.duration)).toBe("1 min");
    expect(duree(45, ht.duration)).toBe("45 min");
    expect(duree(60, ht.duration)).toBe("1 è");
    expect(duree(6 * 60 + 20, ht.duration)).toBe("6 è");
    expect(duree(3 * 24 * 60, ht.duration)).toBe("3 jou");
  });

  it("compte depuis une date", () => {
    const maintenant = Date.parse("2026-12-08T12:00:00Z");
    expect(depuis("2026-12-08T09:00:00Z", maintenant, ht.duration)).toBe("depi 3 è");
  });

  it("n'accepte que les trois décisions", () => {
    expect(estDecision("remete")).toBe(true);
    expect(estDecision("bani")).toBe(true);
    expect(estDecision("efase")).toBe(false);
    expect(estDecision(null)).toBe(false);
  });
});
