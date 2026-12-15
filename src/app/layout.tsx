import type { Metadata, Viewport } from "next";
import { inter, poppins } from "./fonts";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Globetrotted — your year in travel", template: "%s · Globetrotted" },
  description:
    "Log every trip of the year in seconds — city, how you got there, done. Get a cinematic globe video of your year for Instagram and TikTok.",
  applicationName: "Globetrotted",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Globetrotted", statusBarStyle: "black-translucent" },
  openGraph: {
    title: "Globetrotted — your year in travel",
    description: "Turn this year's trips into a cinematic globe video.",
    images: ["/brand/hero.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#070b16",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable}`}>
      <body>{children}</body>
    </html>
  );
}
