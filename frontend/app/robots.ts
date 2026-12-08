import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/login", "/register", "/history", "/profile", "/result", "/models"],
    },
    sitemap: "https://medvision-iota.vercel.app/sitemap.xml",
  };
}
