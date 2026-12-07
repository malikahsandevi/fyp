import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create a MedVision AI account to run chest X-ray analyses and keep your results in your own history.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
