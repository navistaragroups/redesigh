import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://navistaragroups.com";
  const routes = [
    "",
    "/about",
    "/philosophy",
    "/team",
    "/projects",
    "/contact",
    "/lets-talk",
    "/tamil-nadu",
    "/roles",
    "/careers",
    "/privacy",
    "/terms",
  ];
  const now = new Date();
  return routes.map((route, idx) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: idx === 0 ? "weekly" : "monthly",
    priority: idx === 0 ? 1 : 0.8,
  }));
}
