import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { MotionConfig } from "framer-motion";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", weight: ["400", "500", "600", "700", "800", "900"] });

const SITE_URL = "https://medvision-iota.vercel.app";
const SITE_DESCRIPTION =
  "Med Vision AI – Intelligent Medical Image Analysis Assistant. It analyses a chest X-ray with a deep-learning model, scores 14 thoracic findings, explains each prediction with Grad-CAM heatmaps, and drafts a report grounded in retrieved medical evidence with citations.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Med Vision AI – Intelligent Medical Image Analysis Assistant",
    template: "%s — Med Vision AI",
  },
  description: SITE_DESCRIPTION,
  keywords: ["chest X-ray analysis", "DenseNet-121", "Grad-CAM", "medical AI", "radiology report", "Med Vision AI"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Med Vision AI",
    title: "Med Vision AI – Intelligent Medical Image Analysis Assistant",
    description: SITE_DESCRIPTION,
    url: "/",
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Med Vision AI – Intelligent Medical Image Analysis Assistant" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Med Vision AI – Intelligent Medical Image Analysis Assistant",
    description: SITE_DESCRIPTION,
    images: ["/og-image.jpg"],
  },
  robots: { index: true, follow: true },
};

/** Factual structured data only: what the tool is and what it does.
 *  No ratings, reviews or performance claims are published anywhere. */
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Med Vision AI",
  url: `${SITE_URL}/`,
  applicationCategory: "HealthApplication",
  operatingSystem: "Web browser",
  description: SITE_DESCRIPTION,
  featureList:
    "DenseNet-121 chest X-ray analysis scoring 14 findings, Grad-CAM heatmaps, reports grounded in retrieved medical evidence (RAG), per-user analysis history",
};

/** Applies the persisted theme BEFORE first paint (no flash): the saved
 *  choice lives in localStorage ("medvision-theme"); default is light. */
const themeInitScript = `(function(){try{var t=localStorage.getItem("medvision-theme");if(t==="dark"){document.documentElement.classList.add("dark");}}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </head>
      <body className={`${inter.variable} antialiased`}>
        {/* reducedMotion="user": every framer-motion transform animation on
            the site honours the OS prefers-reduced-motion setting. */}
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </body>
    </html>
  );
}
