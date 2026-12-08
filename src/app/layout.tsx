import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Header from "@/components/Header";
import { OPEN_GRAPH, urlSite } from "@/lib/site";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const DESCRIPTION =
  "Anons gratis an Ayiti : moto, machin, kay, tè, telefòn, sèvis. Kontakte vandè a dirèkteman sou WhatsApp.";

export const metadata: Metadata = {
  // Base des adresses absolues des aperçus (og:image, og:url, canonical)
  metadataBase: new URL(urlSite()),
  title: "MachePam · Achte ak vann an Ayiti",
  description: DESCRIPTION,
  openGraph: { ...OPEN_GRAPH, title: "MachePam · Achte ak vann an Ayiti", description: DESCRIPTION },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  // Permet d'utiliser env(safe-area-inset-*) pour les écrans à encoche
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ht" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#kontni"
          className="sr-only z-50 rounded-btn bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Ale nan kontni an
        </a>
        <Header />
        {children}
        <footer className="mt-16 border-t border-hairline bg-surface-soft pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 px-[max(1rem,env(safe-area-inset-left))] py-8 text-sm text-muted sm:flex-row sm:justify-between sm:px-6">
            <p>
              © 2026 <span translate="no">MachePam</span> · Fèt pou Ayiti{" "}
              <span aria-hidden="true">🇭🇹</span>
            </p>
            <p>Achte ak vann an sekirite : rankontre nan yon kote piblik.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
