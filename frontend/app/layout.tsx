import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { MotionConfig } from "framer-motion";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", weight: ["400", "500", "600", "700", "800", "900"] });

export const metadata: Metadata = {
  title: "MedVision AI — Smart Chest X-Ray Analysis",
  description:
    "MedVision AI is an intelligent medical assistant that helps in early detection of chest abnormalities using advanced AI technology. Upload a chest X-ray and get instant analysis with detailed insights.",
};

/** Applies the persisted theme BEFORE first paint (no flash): the saved
 *  choice lives in localStorage ("medvision-theme"); default is light. */
const themeInitScript = `(function(){try{var t=localStorage.getItem("medvision-theme");if(t==="dark"){document.documentElement.classList.add("dark");}}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={`${inter.variable} antialiased`}>
        {/* reducedMotion="user": every framer-motion transform animation on
            the site honours the OS prefers-reduced-motion setting. */}
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </body>
    </html>
  );
}
