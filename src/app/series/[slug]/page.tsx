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
  CatalogSortOption,
  RarityFilterOption,
  fetchCatalogIssuesPage,
  fetchDistinctIssueYears,
  fetchSeriesHeaderBySlug,
  fetchSeriesIssueBounds,
  fetchUserIssueStatuses,
  findIssuePageInSeries,
  getCurrentUserProfile,
} from "@/lib/supabase/queries";
import { SeriesIssuesGrid } from "@/components/SeriesIssuesGrid";

export const dynamic = "force-dynamic";

interface SeriesPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    q?: string;
    jump?: string;
    min?: string;
    max?: string;
    year?: string;
    rarity?: string;
    sort?: string;
    page?: string;
  }>;
}

const VALID_SORTS = new Set<CatalogSortOption>([
  "issue_asc",
  "issue_desc",
  "rarity_desc",
  "rarity_asc",
]);

const VALID_RARITIES = new Set<RarityFilterOption>([
  "all",
  "very_rare",
  "rare",
  "uncommon",
  "common",
]);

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

  const searchQuery = (sp.q ?? "").trim();
  const selectedYearStr = (sp.year ?? "all").trim() || "all";
  const parsedYear =
    selectedYearStr !== "all" && /^\d{4}$/.test(selectedYearStr)
      ? Number.parseInt(selectedYearStr, 10)
      : null;

  const parsedMin =
    sp.min && /^\d+$/.test(sp.min) ? Number.parseInt(sp.min, 10) : null;
  const parsedMax =
    sp.max && /^\d+$/.test(sp.max) ? Number.parseInt(sp.max, 10) : null;

  const selectedRarity: RarityFilterOption =
    sp.rarity && VALID_RARITIES.has(sp.rarity as RarityFilterOption)
      ? (sp.rarity as RarityFilterOption)
      : "all";

  // Backward compatible with legacy ?sort=asc / ?sort=desc
  const rawSort = sp.sort ?? "issue_asc";
  const selectedSort: CatalogSortOption =
    rawSort === "desc"
      ? "issue_desc"
      : rawSort === "asc"
      ? "issue_asc"
      : VALID_SORTS.has(rawSort as CatalogSortOption)
      ? (rawSort as CatalogSortOption)
      : "issue_asc";

  let parsedPage =
    sp.page && /^\d+$/.test(sp.page)
      ? Math.max(1, Number.parseInt(sp.page, 10))
      : 1;

  // Handle direct Jump-to-Issue (?jump=1450)
  const parsedJump =
    sp.jump && /^\d+$/.test(sp.jump) ? Number.parseInt(sp.jump, 10) : null;
  let highlightedIssueNumber: number | null = null;
  let jumpNotFound: number | null = null;

  if (parsedJump !== null && parsedJump > 0) {
    const jumpSort: CatalogSortOption =
      selectedSort === "issue_desc" ? "issue_desc" : "issue_asc";
    const jumpRes = await findIssuePageInSeries(
      series.id,
      parsedJump,
      24,
      jumpSort
    );
    if (jumpRes.found) {
      parsedPage = jumpRes.page;
      highlightedIssueNumber = parsedJump;
    } else {
      jumpNotFound = parsedJump;
    }
  }

  const isJumpActive = highlightedIssueNumber !== null;

  const [pageResult, availableYears, issueBounds, userStatuses, currentUser] =
    await Promise.all([
      fetchCatalogIssuesPage({
        seriesId: series.id,
        page: parsedPage,
        pageSize: 24,
        year: isJumpActive ? null : parsedYear,
        search: isJumpActive ? null : searchQuery || null,
        rarity: isJumpActive ? "all" : selectedRarity,
        minIssue: isJumpActive ? null : parsedMin,
        maxIssue: isJumpActive ? null : parsedMax,
        sort: isJumpActive
          ? selectedSort === "issue_desc"
            ? "issue_desc"
            : "issue_asc"
          : selectedSort,
      }),
      fetchDistinctIssueYears(series.id),
      fetchSeriesIssueBounds(series.id),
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

      {/* Issues Grid with Quick Finder, Jump-to-Issue, Range Pills & Checklist Mode */}
      <section>
        <SeriesIssuesGrid
          seriesSlug={series.slug}
          issues={pageResult.issues}
          totalCount={pageResult.totalCount}
          currentPage={pageResult.page}
          totalPages={pageResult.totalPages}
          availableYears={availableYears}
          maxIssueNumber={issueBounds.maxNumber}
          initialQuery={isJumpActive ? "" : searchQuery}
          initialYear={isJumpActive ? "all" : parsedYear ? String(parsedYear) : "all"}
          initialRarity={isJumpActive ? "all" : selectedRarity}
          initialMin={isJumpActive ? null : parsedMin}
          initialMax={isJumpActive ? null : parsedMax}
          initialSort={selectedSort}
          highlightedIssueNumber={highlightedIssueNumber}
          jumpNotFound={jumpNotFound}
          userStatuses={userStatuses}
          isAuthenticated={Boolean(currentUser)}
        />
      </section>
    </div>
  );
}
