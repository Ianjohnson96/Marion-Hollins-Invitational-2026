import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Cormorant Garamond — the display face, self-hosted (no external font CDN).
const cormorant = localFont({
  src: [
    { path: "./fonts/cormorant-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/cormorant-500i.woff2", weight: "500", style: "italic" },
    { path: "./fonts/cormorant-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/cormorant-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-cormorant",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Marion Hollins Invitational 2026 · Pasatiempo Golf Club",
  description:
    "The 2026 Marion Hollins Invitational at Pasatiempo Golf Club — schedule, flights, formats, the Horse Race, parimutuel betting, and contests.",
  icons: { icon: "/favicon.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#163c28" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={cormorant.variable}>
      <body>{children}</body>
    </html>
  );
}
