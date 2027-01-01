import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { COPY } from "@/lib/copy";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  variable: "--font-instrument",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#efeaf5" },
    { media: "(prefers-color-scheme: dark)", color: "#1a0f45" },
  ],
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(COPY.SITE.url),
  title: {
    default: COPY.titles.home,
    template: "%s",
  },
  description:
    "Navistara Groups is a multidisciplinary Indian enterprise rooted in Tamil Nadu (Cumbum, Theni District & Coimbatore), connecting technology, creative media, and logistics into one unified ecosystem.",
  keywords: [
    "Navistara Groups",
    "Navistara Technologies",
    "Navistara Logistics",
    "Navistara Visuals",
    "JORA",
    "UDYAM-TN-23-0073293",
    "Tamil Nadu enterprise",
    "Coimbatore",
    "Cumbum",
    "Theni",
  ],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/images/icon-192.png",
    apple: "/images/icon-512.png",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: COPY.SITE.url,
    siteName: COPY.SITE.name,
    title: COPY.titles.home,
    description:
      "One Vision. Infinite Possibilities. Multidisciplinary enterprise rooted in Tamil Nadu.",
    images: [{ url: "/images/navistara-logo.jpg", alt: COPY.SITE.name }],
  },
  twitter: {
    card: "summary_large_image",
    title: COPY.titles.home,
    description:
      "One Vision. Infinite Possibilities. Multidisciplinary enterprise rooted in Tamil Nadu.",
    images: ["/images/navistara-logo.jpg"],
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${COPY.SITE.url}/#organization`,
        name: COPY.SITE.name,
        url: COPY.SITE.url,
        email: COPY.SITE.email,
        foundingDate: "2025-07-22",
        logo: `${COPY.SITE.url}/images/navistara-logo.webp`,
        address: {
          "@type": "PostalAddress",
          addressLocality: "Cumbum, Theni District",
          addressRegion: "Tamil Nadu",
          addressCountry: "IN",
        },
        geo: {
          "@type": "GeoCoordinates",
          latitude: COPY.SITE.lat,
          longitude: COPY.SITE.lng,
        },
      },
      {
        "@type": "WebSite",
        "@id": `${COPY.SITE.url}/#website`,
        url: COPY.SITE.url,
        name: COPY.SITE.name,
        publisher: { "@id": `${COPY.SITE.url}/#organization` },
      },
    ],
  };

  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
