import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { langue as langueDeLAdresse } from "next/root-params";
import { Suspense } from "react";
import BoutonEkonomi from "@/components/BoutonEkonomi";
import EnregistrerSW from "@/components/EnregistrerSW";
import Header from "@/components/Header";
import SelecteurLangue from "@/components/SelecteurLangue";
import { contexte } from "@/lib/i18n";
import { estLangue, LANGUES, LOCALES_OG } from "@/lib/langues";
import { OPEN_GRAPH, urlSite } from "@/lib/site";
import "../globals.css";

// Une version de chaque page par langue : /… (ht, réécrit en /ht/… par le
// proxy), /fr/…, /en/….
export function generateStaticParams() {
  return LANGUES.map((langue) => ({ langue }));
}

export async function generateMetadata(): Promise<Metadata> {
  const { t, langue } = await contexte();
  return {
    // Base des adresses absolues des aperçus (og:image, og:url, canonical)
    metadataBase: new URL(urlSite()),
    title: t.site.title,
    description: t.site.description,
    openGraph: { ...OPEN_GRAPH, locale: LOCALES_OG[langue], title: t.site.title, description: t.site.description },
    // Application installable : manifeste dans la langue de la page
    manifest: `/${langue}/manifest.webmanifest`,
    icons: { apple: "/icones/apple-180.png" },
    appleWebApp: { title: "MachePam", statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  themeColor: "#ffffff",
  // Permet d'utiliser env(safe-area-inset-*) pour les écrans à encoche
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/[langue]">) {
  // Le proxy n'envoie ici que ht, fr ou en ; une autre valeur n'a pas de page
  if (!estLangue(await langueDeLAdresse())) notFound();
  const { t, langue } = await contexte();
  return (
    <html lang={langue} className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <a
          href="#kontni"
          className="sr-only z-50 rounded-btn bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          {t.site.skipToContent}
        </a>
        <EnregistrerSW />
        <Header />
        {children}
        <footer className="mt-16 border-t border-hairline bg-surface-soft pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 px-[max(1rem,env(safe-area-inset-left))] py-8 text-sm text-muted sm:flex-row sm:justify-between sm:px-6">
            <p>
              © 2026 <span translate="no">MachePam</span> · {t.site.madeFor}{" "}
              <span aria-hidden="true">🇭🇹</span>
            </p>
            <p>{t.site.footerSafety}</p>
          </div>
          <div className="mx-auto max-w-7xl px-[max(1rem,env(safe-area-inset-left))] pb-6 text-sm text-muted sm:px-6">
            <SelecteurLangue langue={langue} libelle={t.site.languages} />
            {/* Lit le cookie du mode économie : arrive après le reste de la page */}
            <Suspense fallback={<div className="min-h-11" />}>
              <BoutonEkonomi />
            </Suspense>
          </div>
        </footer>
      </body>
    </html>
  );
}
