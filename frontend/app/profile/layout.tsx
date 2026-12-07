import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Profile",
  description: "Your MedVision AI account details and analysis activity.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
