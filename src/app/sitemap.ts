import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    "https://greek-comics-vault.vercel.app";

  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${siteUrl}/catalog`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/leaderboard`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/supporter`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/copyright`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  // Dynamically append public series & issue routes (excludes /admin and private routes)
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return staticRoutes;
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    });

    const [{ data: seriesData }, { data: issuesData }] = await Promise.all([
      supabase.from("series").select("slug, created_at"),
      supabase.from("issues").select("id, created_at"),
    ]);

    const seriesRoutes: MetadataRoute.Sitemap = (seriesData ?? []).map((s) => ({
      url: `${siteUrl}/series/${encodeURIComponent(s.slug)}`,
      lastModified: s.created_at ? new Date(s.created_at) : now,
      changeFrequency: "weekly",
      priority: 0.85,
    }));

    const issueRoutes: MetadataRoute.Sitemap = (issuesData ?? []).map((i) => ({
      url: `${siteUrl}/issue/${i.id}`,
      lastModified: i.created_at ? new Date(i.created_at) : now,
      changeFrequency: "weekly",
      priority: 0.75,
    }));

    return [...staticRoutes, ...seriesRoutes, ...issueRoutes];
  } catch {
    return staticRoutes;
  }
}
