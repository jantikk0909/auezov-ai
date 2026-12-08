import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/components/providers/AppContext";
import { Header } from "@/components/layout/Header";
import { DefenseScenarioModal } from "@/components/layout/DefenseScenarioModal";

export const metadata: Metadata = {
  title: "ӘУЕЗОВ ӘЛЕМІ / AUEZOV WORLD — Интерактивті білім беру платформасы",
  description:
    "Мұхтар Әуезовтің өмірі мен шығармашылығына арналған 3D-мұражай, цифрлық карта, мультимедиалық сабақтар және ӘУЕЗОВ AI экожүйесі."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="kk"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Noto+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased selection:bg-brass selection:text-obsidian">
        <AppProvider>
          {/* Текстура старой бумаги с лёгким зерном (noise overlay, opacity: 0.03 по п. 3.3 ТЗ) */}
          <svg
            className="noise-overlay pointer-events-none fixed inset-0 z-[60] h-full w-full opacity-[0.03]"
            aria-hidden="true"
          >
            <filter id="auezovPaperNoise">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.8"
                numOctaves="3"
                stitchTiles="stitch"
              />
            </filter>
            <rect width="100%" height="100%" filter="url(#auezovPaperNoise)" />
          </svg>

          <div className="relative flex min-h-screen flex-col">
            <Header />
            <main className="flex-1">{children}</main>
            <DefenseScenarioModal />

            <footer className="border-t border-brass/20 bg-[#121b25] py-6">
              <div className="site-container flex flex-wrap items-center justify-between gap-3 text-sm text-parchment-muted">
                <span className="font-serif text-lg font-bold text-brass-light">Әуезов әлемі</span>
                <span>Жидебай фотосы · <a className="underline" href="https://commons.wikimedia.org/wiki/File:Abai_House_in_Zhidebay.JPG">Yakov Fedorov</a> · <a className="underline" href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a></span>
              </div>
            </footer>
          </div>
        </AppProvider>
      </body>
    </html>
  );
}
