import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    "https://greek-comics-vault.vercel.app";

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/catalog",
          "/series/",
          "/issue/",
          "/leaderboard",
          "/collector/",
          "/supporter",
        ],
        disallow: [
          "/admin",
          "/admin/",
          "/profile",
          "/profile/",
          "/checklist",
          "/submit",
          "/login",
          "/register",
          "/auth/",
          "/api/",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
