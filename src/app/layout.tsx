import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Self-hosted, OFL licensed. No build-time network calls.
const display = localFont({
  variable: "--font-display",
  display: "swap",
  src: [
    { path: "../fonts/instrument-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/instrument-serif-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
});

const ui = localFont({
  variable: "--font-ui",
  display: "swap",
  src: [{ path: "../fonts/manrope-latin-wght-normal.woff2", weight: "200 800" }],
});

export const metadata: Metadata = {
  title: { default: "STAYIQ — Intelligence behind every stay", template: "%s · STAYIQ" },
  description: "One platform for guest requests, hotel operations and management insight.",
};

export const viewport: Viewport = { themeColor: "#f6f3ed" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${ui.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
