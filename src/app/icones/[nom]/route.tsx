import { ImageResponse } from "next/og";

// Icônes de l'application installée (manifeste) et de l'écran d'accueil iPhone.
// Générées une fois au build. Le nom porte l'extension .png : le proxy ne les
// fait pas passer par [langue].
const ICONES = {
  "192.png": { taille: 192, marge: 0.12 },
  "512.png": { taille: 512, marge: 0.12 },
  // « maskable » : Android découpe l'icône en cercle ou en goutte ; le logo
  // reste dans la zone sûre (80 % central)
  "masque-512.png": { taille: 512, marge: 0.24 },
  "apple-180.png": { taille: 180, marge: 0.12 },
} as const;

type Nom = keyof typeof ICONES;

export function generateStaticParams() {
  return Object.keys(ICONES).map((nom) => ({ nom }));
}

export async function GET(_: Request, { params }: RouteContext<"/icones/[nom]">) {
  const { nom } = await params;
  const icone = ICONES[nom as Nom];
  if (!icone) return new Response(null, { status: 404 });
  const { taille, marge } = icone;
  const police = Math.round(taille * (1 - 2 * marge) * 0.62);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          fontSize: police,
          fontWeight: 700,
          letterSpacing: -police * 0.06,
        }}
      >
        <span style={{ color: "#00209f" }}>M</span>
        <span style={{ color: "#d21034" }}>P</span>
      </div>
    ),
    { width: taille, height: taille },
  );
}
