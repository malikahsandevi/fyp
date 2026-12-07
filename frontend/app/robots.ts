import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Account and admin surfaces carry per-user data — keep them out of
      // search indexes.
      disallow: ["/login", "/register", "/history", "/profile", "/result", "/models"],
    },
    sitemap: "https://medvision-iota.vercel.app/sitemap.xml",
  };
}
