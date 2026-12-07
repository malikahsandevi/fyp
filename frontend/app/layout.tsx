import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { MotionConfig } from "framer-motion";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", weight: ["400", "500", "600", "700", "800", "900"] });

const SITE_URL = "https://medvision-iota.vercel.app";
const SITE_DESCRIPTION =
  "MedVision AI is an intelligent medical assistant that helps in early detection of chest abnormalities using advanced AI technology. Upload a chest X-ray and get instant analysis with detailed insights.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "MedVision AI — Smart Chest X-Ray Analysis",
    template: "%s — MedVision AI",
  },
  description: SITE_DESCRIPTION,
  keywords: ["chest X-ray analysis", "DenseNet-121", "Grad-CAM", "medical AI", "radiology report", "MedVision AI"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "MedVision AI",
    title: "MedVision AI — Smart Chest X-Ray Analysis",
    description: SITE_DESCRIPTION,
    url: "/",
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "MedVision AI — Smart Chest X-Ray Analysis" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "MedVision AI — Smart Chest X-Ray Analysis",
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
  name: "MedVision AI",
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
