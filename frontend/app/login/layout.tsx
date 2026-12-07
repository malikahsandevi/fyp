import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Log In",
  description: "Log in to MedVision AI to run chest X-ray analyses and see your saved history.",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
