import { Metadata } from "next";
import Link from "next/link";
import { BookPlus, CheckSquare } from "lucide-react";
import {
  CatalogSortOption,
  RarityFilterOption,
  fetchAllSeriesWithCounts,
  fetchCatalogIssuesPage,
  fetchDistinctIssueYears,
  fetchUserIssueStatuses,
} from "@/lib/supabase/queries";
import { CatalogBrowser } from "@/components/CatalogBrowser";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Κατάλογος Κόμικς — Greek Comics Vault",
  description:
    "Περιηγηθείτε στις κλασικές ελληνικές σειρές κόμικς (Μίκυ Μάους, Μεγάλο Μίκυ, Μπλεκ, Μεγάλος Μπλεκ, Ζαγκόρ, Περιπέτεια, Όμπραξ) με αναζήτηση και φίλτρα ανά σειρά, έτος και σπανιότητα.",
};

const VALID_RARITIES = new Set<RarityFilterOption>([
  "all",
  "very_rare",
  "rare",
  "uncommon",
  "common",
]);

const VALID_SORTS = new Set<CatalogSortOption>([
  "default",
  "year_asc",
  "year_desc",
  "issue_asc",
  "issue_desc",
  "rarity_desc",
  "rarity_asc",
]);

interface CatalogPageProps {
  searchParams: Promise<{
    q?: string;
    series?: string;
    year?: string;
    rarity?: string;
    sort?: string;
    page?: string;
  }>;
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const params = await searchParams;
  const searchQuery = (params.q ?? "").trim();
  const selectedSeriesSlug = (params.series ?? "all").trim() || "all";
  const selectedYearStr = (params.year ?? "all").trim() || "all";
  const parsedYear =
    selectedYearStr !== "all" && /^\d{4}$/.test(selectedYearStr)
      ? Number.parseInt(selectedYearStr, 10)
      : null;
  const selectedRarity: RarityFilterOption =
    params.rarity && VALID_RARITIES.has(params.rarity as RarityFilterOption)
      ? (params.rarity as RarityFilterOption)
      : "all";
  const selectedSort: CatalogSortOption =
    params.sort && VALID_SORTS.has(params.sort as CatalogSortOption)
      ? (params.sort as CatalogSortOption)
      : "default";
  const parsedPage =
    params.page && /^\d+$/.test(params.page)
      ? Math.max(1, Number.parseInt(params.page, 10))
      : 1;

  const seriesList = await fetchAllSeriesWithCounts();
  const activeSeries =
    selectedSeriesSlug !== "all"
      ? seriesList.find((s) => s.slug === selectedSeriesSlug) ?? null
      : null;

  const qLower = searchQuery.toLowerCase();
  const matchingSeriesIds = qLower
    ? seriesList
        .filter(
          (s) =>
            s.title.toLowerCase().includes(qLower) ||
            s.publisher.toLowerCase().includes(qLower) ||
            s.category.toLowerCase().includes(qLower)
        )
        .map((s) => s.id)
    : [];

  const [pageResult, years, userStatuses] = await Promise.all([
    fetchCatalogIssuesPage({
      page: parsedPage,
      pageSize: 24,
      seriesId: activeSeries?.id ?? null,
      year: parsedYear,
      search: searchQuery || null,
      matchingSeriesIds,
      rarity: selectedRarity,
      sort: selectedSort,
    }),
    fetchDistinctIssueYears(activeSeries?.id ?? null),
    fetchUserIssueStatuses(),
  ]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-mono-retro uppercase tracking-widest text-[#c83e2b] font-bold">
            Ψηφιακή Αρχειοθέτηση • Supabase
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1b1917]">
            Κατάλογος Ελληνικών Κόμικς
          </h1>
          <p className="text-sm sm:text-base text-[#5c554b] max-w-2xl">
            Αναζήτησε σειρές και τεύχη ή φιλτράρισε ανά σειρά, έτος κυκλοφορίας
            και σπανιότητα. Πάτησε σε οποιαδήποτε σειρά ή τεύχος για αναλυτικές
            πληροφορίες.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          <Link
            href="/submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#faf6ee] hover:bg-[#ede3d0] text-[#1b1917] font-bold text-xs sm:text-sm px-3.5 py-2.5 border-2 border-[#26221d] shadow-[2px_2px_0px_#26221d]"
          >
            <BookPlus className="h-4 w-4 text-[#c83e2b]" />
            <span>Πρότεινε τεύχος / σειρά</span>
          </Link>
          <Link
            href="/checklist"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#2a6f4e] hover:bg-[#225b40] text-[#fffdf8] font-bold text-xs sm:text-sm px-4 py-2.5 border-2 border-[#26221d] shadow-[3px_3px_0px_#26221d]"
          >
            <CheckSquare className="h-4 w-4" />
            <span>Μαζική Συμπλήρωση</span>
          </Link>
        </div>
      </div>

      <CatalogBrowser
        seriesList={seriesList}
        issuesList={pageResult.issues}
        totalIssuesCount={pageResult.totalCount}
        currentPage={pageResult.page}
        totalPages={pageResult.totalPages}
        pageSize={pageResult.pageSize}
        years={years}
        initialQuery={searchQuery}
        initialSeries={activeSeries ? activeSeries.slug : "all"}
        initialYear={parsedYear ? String(parsedYear) : "all"}
        initialRarity={selectedRarity}
        initialSort={selectedSort}
        userStatuses={userStatuses}
      />
    </div>
  );
}
