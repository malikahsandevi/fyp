import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Analysis Result",
  description: "Your MedVision AI chest X-ray analysis result and report.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
