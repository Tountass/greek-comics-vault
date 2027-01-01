import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Building2,
  CalendarRange,
} from "lucide-react";
import {
  fetchCatalogIssuesPage,
  fetchDistinctIssueYears,
  fetchSeriesHeaderBySlug,
  fetchUserIssueStatuses,
  getCurrentUserProfile,
} from "@/lib/supabase/queries";
import { SeriesIssuesGrid } from "@/components/SeriesIssuesGrid";

export const dynamic = "force-dynamic";

interface SeriesPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    year?: string;
    sort?: string;
    page?: string;
  }>;
}

export async function generateMetadata({
  params,
}: SeriesPageProps): Promise<Metadata> {
  const { slug } = await params;
  const series = await fetchSeriesHeaderBySlug(slug);
  if (!series) {
    return { title: "Σειρά δεν βρέθηκε" };
  }
  return {
    title: `${series.title} (${series.start_year}–${series.end_year ?? "Σήμερα"})`,
    description: series.description,
    openGraph: {
      title: `${series.title} — Greek Comics Vault`,
      description: series.description,
      locale: "el_GR",
    },
  };
}

export default async function SeriesPage({
  params,
  searchParams,
}: SeriesPageProps) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const series = await fetchSeriesHeaderBySlug(slug);

  if (!series) {
    notFound();
  }

  const selectedYearStr = (sp.year ?? "all").trim() || "all";
  const parsedYear =
    selectedYearStr !== "all" && /^\d{4}$/.test(selectedYearStr)
      ? Number.parseInt(selectedYearStr, 10)
      : null;
  const sortOrder: "asc" | "desc" = sp.sort === "desc" ? "desc" : "asc";
  const parsedPage =
    sp.page && /^\d+$/.test(sp.page)
      ? Math.max(1, Number.parseInt(sp.page, 10))
      : 1;

  const [pageResult, availableYears, userStatuses, currentUser] =
    await Promise.all([
      fetchCatalogIssuesPage({
        seriesId: series.id,
        page: parsedPage,
        pageSize: 24,
        year: parsedYear,
        sortOrder,
      }),
      fetchDistinctIssueYears(series.id),
      fetchUserIssueStatuses(),
      getCurrentUserProfile(),
    ]);

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-semibold text-[#5c554b]">
        <Link
          href="/catalog"
          className="inline-flex items-center gap-1 hover:text-[#c83e2b] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Επιστροφή στον Κατάλογο</span>
        </Link>
        <span>/</span>
        <span className="text-[#1b1917] font-bold">{series.title}</span>
      </nav>

      {/* Series Masthead Card */}
      <section className="retro-card rounded-xl overflow-hidden bg-[#fffdf8]">
        <div
          className="p-6 sm:p-8 border-b-2 border-[#26221d] text-[#fffdf8] relative overflow-hidden"
          style={{ backgroundColor: series.accentColor }}
        >
          <div className="absolute inset-0 halftone-overlay opacity-25 pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="inline-block font-mono-retro text-[11px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-xs bg-[#1b1917]/80 text-[#faf6ee] mb-3">
                {series.badgeLabel}
              </span>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
                {series.title}
              </h1>
              <p className="text-sm sm:text-base text-[#fffdf8]/90 mt-1">
                {series.publisher}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 rounded bg-[#fffdf8]/15 border border-[#fffdf8]/30 px-3 py-1.5">
                <Building2 className="h-3.5 w-3.5" />
                {series.publisher}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded bg-[#fffdf8]/15 border border-[#fffdf8]/30 px-3 py-1.5 font-mono-retro">
                <CalendarRange className="h-3.5 w-3.5" />
                {series.start_year}–{series.end_year ?? "Σήμερα"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded bg-[#1b1917]/75 px-3 py-1.5 font-mono-retro">
                <BookOpen className="h-3.5 w-3.5" />
                {(series.issueCount ?? pageResult.totalCount).toLocaleString(
                  "el-GR"
                )}{" "}
                τεύχη στη βάση
              </span>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-2">
          <h2 className="font-display text-lg font-bold text-[#1b1917]">
            Σχετικά με τη σειρά
          </h2>
          <p className="text-sm sm:text-base text-[#3a352e] leading-relaxed">
            {series.description}
          </p>
        </div>
      </section>

      {/* Issues Grid with Server-Side Pagination + Checklist Mode */}
      <section>
        <SeriesIssuesGrid
          seriesSlug={series.slug}
          issues={pageResult.issues}
          totalCount={pageResult.totalCount}
          currentPage={pageResult.page}
          totalPages={pageResult.totalPages}
          availableYears={availableYears}
          initialYear={parsedYear ? String(parsedYear) : "all"}
          initialSort={sortOrder}
          userStatuses={userStatuses}
          isAuthenticated={Boolean(currentUser)}
        />
      </section>
    </div>
  );
}
