import { ImageResponse } from "next/og";
import { messages } from "@/lib/i18n";
import { estLangue, LANGUE_DEFAUT } from "@/lib/langues";

// Aperçu par défaut d'un lien MachePam (accueil, recherche, annonce sans photo),
// une image par langue : /opengraph-image/apercu, /fr/opengraph-image/apercu…
// Générée une fois au build, puis servie comme un fichier statique.
const size = { width: 1200, height: 630 };

type Params = { params: Promise<{ langue: string }> };

async function textes(params: Params["params"]) {
  const { langue } = await params;
  return messages(estLangue(langue) ? langue : LANGUE_DEFAUT).ogImage;
}

// Le texte alternatif change avec la langue : generateImageMetadata (un seul
// aperçu, id « apercu ») plutôt qu'un export const alt fixe.
export async function generateImageMetadata({ params }: Params) {
  return [{ id: "apercu", alt: (await textes(params)).alt, size, contentType: "image/png" }];
}

export default async function Image({ params }: Params) {
  const t = await textes(params);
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
        <div style={{ fontSize: 48, color: "#18181b" }}>{t.tagline}</div>
        <div style={{ fontSize: 34, color: "#52525b" }}>{t.subtitle}</div>
      </div>
    ),
    size,
  );
}
