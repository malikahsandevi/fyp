import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My History",
  description: "Your saved MedVision AI chest X-ray analyses.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
