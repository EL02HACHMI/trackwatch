import type { Metadata } from "next";
import { absoluteUrl, siteConfig } from "../lib/seo";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  applicationName: siteConfig.name,
  title: {
    default: siteConfig.title,
    template: `%s | ${siteConfig.name}`
  },
  description: siteConfig.description,
  keywords: [
    "surveillance prix",
    "alerte prix",
    "suivi stock",
    "surveillance page web",
    "alerte changement site web",
    "tracking prix",
    "monitoring contenu web"
  ],
  authors: [{ name: "TrackWatch" }],
  creator: "TrackWatch",
  publisher: "TrackWatch",
  category: "SaaS",
  alternates: {
    canonical: absoluteUrl("/"),
    languages: {
      fr: absoluteUrl("/"),
      "x-default": absoluteUrl("/")
    }
  },
  openGraph: {
    title: siteConfig.title,
    description: siteConfig.description,
    url: absoluteUrl("/"),
    siteName: siteConfig.name,
    locale: siteConfig.locale,
    images: [{ url: absoluteUrl("/opengraph-image"), width: 1200, height: 630, alt: "TrackWatch - alertes de prix, stock et changements web" }],
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.title,
    description: siteConfig.description,
    images: [absoluteUrl("/twitter-image")]
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1
    }
  },
  icons: {
    icon: "/icon"
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
