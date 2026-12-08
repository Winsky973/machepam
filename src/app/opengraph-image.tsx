import { ImageResponse } from "next/og";
import { messages } from "@/lib/i18n";

// Aperçu par défaut d'un lien MachePam (accueil, recherche, annonce sans photo).
// Généré une fois au build, puis servi comme un fichier statique.
export const alt = messages().ogImage.alt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          gap: 24,
        }}
      >
        <div style={{ display: "flex", fontSize: 140, fontWeight: 700, letterSpacing: -4 }}>
          <span style={{ color: "#00209f" }}>Mache</span>
          <span style={{ color: "#d21034" }}>Pam</span>
        </div>
        <div style={{ fontSize: 48, color: "#18181b" }}>{messages().ogImage.tagline}</div>
        <div style={{ fontSize: 34, color: "#52525b" }}>{messages().ogImage.subtitle}</div>
      </div>
    ),
    size,
  );
}
