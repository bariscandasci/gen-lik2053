import type { Metadata, Viewport } from "next";
import "./globals.css";
import { THEME_INIT_SCRIPT, ThemeProvider } from "@/lib/theme";

export const metadata: Metadata = {
  title: "SurHattı 2053 · Küresel İklim Dayanıklılık Platformu",
  description:
    "1453'ten 2053'e Küresel İklim Kalkanı: Open-Meteo canlı verisi, açıklanabilir yapay zekâ skor motoru ve şehre özel iklim savunma planları. SKH 11 ve SKH 13 ile uyumlu; COP31 Antalya'dan esinlenen, Türkiye'nin iklim geleceği için bir karar destek aracı.",
};

export const viewport: Viewport = {
  themeColor: "#F8FAFC",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        {/* Senkron: ilk boyamadan önce kayıtlı temayı uygular (FOUC yok). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-display antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
