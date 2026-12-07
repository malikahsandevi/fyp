import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Models & Knowledge Base",
  description: "The MedVision AI model registry and medical knowledge base.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
