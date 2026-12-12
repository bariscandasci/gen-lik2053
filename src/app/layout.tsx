import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SurHattı 2053 · Küresel İklim Dayanıklılık Platformu",
  description:
    "1453'ten 2053'e Küresel İklim Kalkanı: Open-Meteo canlı verisi, açıklanabilir yapay zekâ skor motoru ve şehre özel iklim savunma planları. SKH 11, SKH 13 ve COP31 Antalya YZ Taahhüdü ile uyumlu.",
};

export const viewport: Viewport = {
  themeColor: "#020617",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className="dark">
      <body className="font-display antialiased">{children}</body>
    </html>
  );
}
