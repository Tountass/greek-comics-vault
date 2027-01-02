"use client";

import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Filter,
  Heart,
  Layers,
  Loader2,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { IssueItem, SeriesItem, UserIssueStatusSummary } from "@/types/comics";
import type {
  CatalogSortOption,
  RarityFilterOption,
} from "@/lib/supabase/queries";
import { ComicCoverPlaceholder } from "@/components/ComicCoverPlaceholder";
import { RarityBadge } from "@/components/RarityBadge";

interface CatalogBrowserProps {
  seriesList: SeriesItem[];
  issuesList: IssueItem[];
  totalIssuesCount: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
  years: number[];
  initialQuery: string;
  initialSeries: string;
  initialYear: string;
  initialRarity: RarityFilterOption;
  initialSort: CatalogSortOption;
  userStatuses: UserIssueStatusSummary;
}

export function CatalogBrowser({
  seriesList,
  issuesList,
  totalIssuesCount,
  currentPage,
  totalPages,
  pageSize,
  years,
  initialQuery,
  initialSeries,
  initialYear,
  initialRarity,
  initialSort,
  userStatuses,
}: CatalogBrowserProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(initialQuery);

  useEffect(() => {
    setSearchInput(initialQuery);
  }, [initialQuery]);

  const ownedSet = useMemo(
    () => new Set(userStatuses.ownedIssueIds),
    [userStatuses.ownedIssueIds]
  );
  const wishlistSet = useMemo(
    () => new Set(userStatuses.wishlistIssueIds),
    [userStatuses.wishlistIssueIds]
  );
  const verifiedSet = useMemo(
    () => new Set(userStatuses.verifiedIssueIds),
    [userStatuses.verifiedIssueIds]
  );

  const hasFilters =
    initialQuery !== "" ||
    initialSeries !== "all" ||
    initialYear !== "all" ||
    initialRarity !== "all" ||
    initialSort !== "default";

  const navigateWithParams = (next: {
    q?: string;
    series?: string;
    year?: string;
    rarity?: RarityFilterOption;
    sort?: CatalogSortOption;
    page?: number;
  }) => {
    const q = (next.q ?? searchInput).trim();
    const series = next.series ?? initialSeries;
    const year = next.year ?? initialYear;
    const rarity = next.rarity ?? initialRarity;
    const sort = next.sort ?? initialSort;
    const page = next.page ?? 1;

    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (series && series !== "all") sp.set("series", series);
    if (year && year !== "all") sp.set("year", year);
    if (rarity && rarity !== "all") sp.set("rarity", rarity);
    if (sort && sort !== "default") sp.set("sort", sort);
    if (page > 1) sp.set("page", String(page));

    const qs = sp.toString();
    startTransition(() => {
      router.push(qs ? `/catalog?${qs}` : "/catalog");
    });
  };

  // Debounced search sync while typing
  useEffect(() => {
    if (searchInput.trim() === initialQuery) return;
    const timer = setTimeout(() => {
      navigateWithParams({ q: searchInput, page: 1 });
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    navigateWithParams({ q: searchInput, page: 1 });
  };

  const resetFilters = () => {
    setSearchInput("");
    startTransition(() => {
      router.push("/catalog");
    });
  };

  const filteredSeries = useMemo(() => {
    const q = initialQuery.trim().toLowerCase();
    return seriesList.filter((series) => {
      if (initialSeries !== "all" && series.slug !== initialSeries) {
        return false;
      }
      if (!q) return true;
      return (
        series.title.toLowerCase().includes(q) ||
        series.publisher.toLowerCase().includes(q) ||
        series.category.toLowerCase().includes(q) ||
        issuesList.some((i) => i.seriesSlug === series.slug)
      );
    });
  }, [seriesList, issuesList, initialQuery, initialSeries]);

  const pageStartIndex = (currentPage - 1) * pageSize;

  return (
    <div className="space-y-10">
      {/* Search, Filter & Sort Toolbar */}
      <div className="retro-card rounded-xl p-5 sm:p-6 bg-[#fffdf8] space-y-4">
        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 md:grid-cols-12 gap-3"
        >
          {/* Search Bar */}
          <div className="md:col-span-4 relative">
            <label htmlFor="catalog-search" className="sr-only">
              Αναζήτηση στον κατάλογο
            </label>
            <Search className="h-4 w-4 text-[#5c554b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="catalog-search"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Αναζήτηση (Μίκυ, #1, 1970)..."
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-10 pr-9 py-2.5 text-sm text-[#1b1917] placeholder:text-[#7c7366] focus:outline-none focus:ring-2 focus:ring-[#c83e2b]"
            />
            {isPending && (
              <Loader2 className="h-4 w-4 text-[#c83e2b] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
            )}
          </div>

          {/* Series Select */}
          <div className="md:col-span-2 relative">
            <label htmlFor="series-filter" className="sr-only">
              Φίλτρο ανά σειρά
            </label>
            <Filter className="h-3.5 w-3.5 text-[#5c554b] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              id="series-filter"
              value={initialSeries}
              onChange={(e) =>
                navigateWithParams({
                  series: e.target.value,
                  year: "all",
                  page: 1,
                })
              }
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-8 pr-2 py-2.5 text-xs sm:text-sm font-semibold text-[#1b1917] focus:outline-none focus:ring-2 focus:ring-[#c83e2b] cursor-pointer"
            >
              <option value="all">Όλες οι σειρές</option>
              {seriesList.map((series) => (
                <option key={series.id} value={series.slug}>
                  {series.title} ({series.issueCount ?? 0})
                </option>
              ))}
            </select>
          </div>

          {/* Year Select */}
          <div className="md:col-span-2 relative">
            <label htmlFor="year-filter" className="sr-only">
              Φίλτρο ανά έτος
            </label>
            <Calendar className="h-3.5 w-3.5 text-[#5c554b] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              id="year-filter"
              value={initialYear}
              onChange={(e) =>
                navigateWithParams({ year: e.target.value, page: 1 })
              }
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-8 pr-2 py-2.5 text-xs sm:text-sm font-semibold text-[#1b1917] focus:outline-none focus:ring-2 focus:ring-[#c83e2b] cursor-pointer"
            >
              <option value="all">Όλα τα έτη</option>
              {years.map((year) => (
                <option key={year} value={String(year)}>
                  Έτος {year}
                </option>
              ))}
            </select>
          </div>

          {/* Rarity Filter Select */}
          <div className="md:col-span-2 relative">
            <label htmlFor="rarity-filter" className="sr-only">
              Φίλτρο σπανιότητας
            </label>
            <Sparkles className="h-3.5 w-3.5 text-[#5c554b] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              id="rarity-filter"
              value={initialRarity}
              onChange={(e) =>
                navigateWithParams({
                  rarity: e.target.value as RarityFilterOption,
                  page: 1,
                })
              }
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-8 pr-2 py-2.5 text-xs sm:text-sm font-semibold text-[#1b1917] focus:outline-none focus:ring-2 focus:ring-[#c83e2b] cursor-pointer"
            >
              <option value="all">Όλες οι σπανιότητες</option>
              <option value="very_rare">Πολύ Σπάνιο (5)</option>
              <option value="rare">Σπάνιο (4)</option>
              <option value="uncommon">Ασυνήθιστο (2–3)</option>
              <option value="common">Κοινό (1)</option>
            </select>
          </div>

          {/* Sort Select */}
          <div className="md:col-span-2 relative">
            <label htmlFor="catalog-sort" className="sr-only">
              Ταξινόμηση καταλόγου
            </label>
            <ArrowUpDown className="h-3.5 w-3.5 text-[#5c554b] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              id="catalog-sort"
              value={initialSort}
              onChange={(e) =>
                navigateWithParams({
                  sort: e.target.value as CatalogSortOption,
                  page: 1,
                })
              }
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-8 pr-2 py-2.5 text-xs sm:text-sm font-semibold text-[#1b1917] focus:outline-none focus:ring-2 focus:ring-[#c83e2b] cursor-pointer"
            >
              <option value="default">Έτος / Τεύχος ↑</option>
              <option value="year_desc">Έτος / Τεύχος ↓</option>
              <option value="rarity_desc">Σπανιότητα: Πιο Σπάνιο</option>
              <option value="rarity_asc">Σπανιότητα: Πιο Κοινό</option>
              <option value="issue_asc">Τεύχος # ↑</option>
              <option value="issue_desc">Τεύχος # ↓</option>
            </select>
          </div>
        </form>

        {/* Quick Series Pills + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5c554b]">
              Γρήγορη επιλογή:
            </span>
            <button
              type="button"
              onClick={() =>
                navigateWithParams({ series: "all", year: "all", page: 1 })
              }
              className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                initialSeries === "all"
                  ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                  : "bg-[#faf6ee] text-[#3a352e] border-[#c4b7a3] hover:border-[#26221d]"
              }`}
            >
              Όλες ({seriesList.length})
            </button>
            {seriesList.map((series) => (
              <button
                key={series.id}
                type="button"
                onClick={() =>
                  navigateWithParams({
                    series: series.slug,
                    year: "all",
                    page: 1,
                  })
                }
                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  initialSeries === series.slug
                    ? "bg-[#c83e2b] text-[#fffdf8] border-[#26221d]"
                    : "bg-[#faf6ee] text-[#3a352e] border-[#c4b7a3] hover:border-[#26221d]"
                }`}
              >
                {series.title}
              </button>
            ))}
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#c83e2b] hover:underline cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Καθαρισμός φίλτρων</span>
            </button>
          )}
        </div>
      </div>

      {/* Matching Series List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1b1917] flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#c83e2b]" />
            <span>Σειρές Κόμικς</span>
            <span className="font-mono-retro text-sm font-bold text-[#5c554b]">
              ({filteredSeries.length})
            </span>
          </h2>
        </div>

        {filteredSeries.length === 0 ? (
          <div className="retro-panel rounded-lg p-6 text-center text-sm text-[#5c554b]">
            Δεν βρέθηκαν σειρές με τα τρέχοντα φίλτρα.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {filteredSeries.map((series) => (
              <Link
                key={series.id}
                href={`/series/${series.slug}`}
                className="retro-card retro-card-hover rounded-lg p-5 flex flex-col justify-between gap-4 bg-[#fffdf8] group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span
                      className="text-[10px] font-mono-retro font-bold uppercase tracking-wider px-2 py-0.5 rounded-xs text-[#fffdf8]"
                      style={{ backgroundColor: series.accentColor }}
                    >
                      {series.category}
                    </span>
                    <span className="font-mono-retro text-xs font-bold text-[#5c554b]">
                      {series.start_year}–{series.end_year ?? "Σήμερα"}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-extrabold text-[#1b1917] group-hover:text-[#c83e2b] transition-colors">
                    {series.title}
                  </h3>
                  <p className="text-xs font-semibold text-[#5c554b] mt-0.5">
                    {series.publisher}
                  </p>
                  <p className="text-xs text-[#4d463e] mt-2.5 leading-relaxed line-clamp-2">
                    {series.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#e5dac6] flex items-center justify-between text-xs font-bold">
                  <span className="font-mono-retro text-[#3a352e]">
                    {(series.issueCount ?? 0).toLocaleString("el-GR")} τεύχη στον κατάλογο
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#1e4e79] group-hover:text-[#c83e2b]">
                    <span>Άνοιγμα</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Matching Issues Grid (Server-Side Paginated & Sorted) */}
      <section
        className={`space-y-4 transition-opacity ${
          isPending ? "opacity-65" : "opacity-100"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1b1917]">
            Τεύχη Καταλόγου{" "}
            <span className="font-mono-retro text-sm font-bold text-[#5c554b]">
              ({totalIssuesCount.toLocaleString("el-GR")})
            </span>
          </h2>
          {totalIssuesCount > pageSize && (
            <span className="font-mono-retro text-xs font-bold text-[#5c554b]">
              Εμφάνιση {pageStartIndex + 1}–
              {Math.min(pageStartIndex + issuesList.length, totalIssuesCount)}{" "}
              από {totalIssuesCount.toLocaleString("el-GR")} • Σελίδα{" "}
              {currentPage}/{totalPages}
            </span>
          )}
        </div>

        {issuesList.length === 0 ? (
          <div className="retro-panel rounded-xl p-10 text-center space-y-3">
            <p className="font-display text-lg font-bold text-[#1b1917]">
              Δεν βρέθηκαν τεύχη
            </p>
            <p className="text-sm text-[#5c554b]">
              Δοκίμασε διαφορετική λέξη-κλειδί ή καθάρισε τα φίλτρα σειράς,
              έτους και σπανιότητας.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-2 rounded-md bg-[#26221d] text-[#faf6ee] px-4 py-2 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Εμφάνιση όλων των τευχών</span>
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
              {issuesList.map((issue) => {
                const isOwned = ownedSet.has(issue.id);
                const isVerified = verifiedSet.has(issue.id);
                const isWishlist = wishlistSet.has(issue.id);

                return (
                  <Link
                    key={issue.id}
                    href={`/issue/${issue.id}`}
                    className="retro-panel rounded-lg p-3 hover:border-[#26221d] hover:shadow-[3px_3px_0px_#26221d] transition-all flex flex-col gap-3 group"
                  >
                    <div className="relative">
                      <ComicCoverPlaceholder issue={issue} size="sm" />
                      {(isOwned || isWishlist) && (
                        <div className="absolute -top-2 -right-2 z-20 flex flex-col items-end gap-1">
                          {isOwned && (
                            <span
                              title={
                                isVerified
                                  ? "Στη συλλογή σου (Επιβεβαιωμένο)"
                                  : "Στη συλλογή σου"
                              }
                              className="inline-flex items-center gap-1 rounded-full bg-[#2a6f4e] text-[#fffdf8] border border-[#26221d] px-2 py-0.5 text-[10px] font-bold shadow-[1px_1px_0px_#26221d]"
                            >
                              {isVerified ? (
                                <ShieldCheck className="h-3 w-3" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              <span>Συλλογή</span>
                            </span>
                          )}
                          {isWishlist && (
                            <span
                              title="Στο Wishlist σου"
                              className="inline-flex items-center gap-1 rounded-full bg-[#c83e2b] text-[#fffdf8] border border-[#26221d] px-2 py-0.5 text-[10px] font-bold shadow-[1px_1px_0px_#26221d]"
                            >
                              <Heart className="h-3 w-3 fill-current" />
                              <span>Wishlist</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <span className="font-bold text-[#c83e2b] truncate">
                            {issue.seriesTitle}
                          </span>
                          <span className="font-mono-retro font-bold text-[#5c554b]">
                            {issue.release_year}
                          </span>
                        </div>
                        <h3 className="text-xs sm:text-sm font-bold text-[#1b1917] leading-snug mt-0.5 line-clamp-2 group-hover:text-[#1e4e79]">
                          Τεύχος #{issue.issue_number}: {issue.title}
                        </h3>
                      </div>

                      <div className="pt-2 flex items-center justify-between gap-1">
                        <RarityBadge
                          rarity={issue.rarity}
                          confidence={issue.rarity_confidence}
                          note={issue.rarity_note}
                        />
                        {issue.edition && (
                          <span className="font-mono-retro text-[10px] font-bold text-[#5c554b] truncate max-w-[90px]">
                            {issue.edition.split("•").pop()?.trim()}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Σελιδοποίηση καταλόγου"
                className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#dfd4c0]"
              >
                <button
                  type="button"
                  disabled={currentPage <= 1 || isPending}
                  onClick={() =>
                    navigateWithParams({ page: Math.max(1, currentPage - 1) })
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border-2 border-[#26221d] bg-[#fffdf8] hover:bg-[#f2eadb] disabled:opacity-45 px-3 py-1.5 text-xs font-bold text-[#1b1917] cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Προηγούμενη</span>
                </button>

                <div className="flex flex-wrap items-center gap-1.5">
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                    .filter(
                      (pageNum) =>
                        pageNum === 1 ||
                        pageNum === totalPages ||
                        Math.abs(pageNum - currentPage) <= 2
                    )
                    .map((pageNum, idx, arr) => (
                      <span
                        key={pageNum}
                        className="inline-flex items-center gap-1.5"
                      >
                        {idx > 0 && pageNum - arr[idx - 1] > 1 && (
                          <span className="px-1 text-xs text-[#5c554b]">…</span>
                        )}
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => navigateWithParams({ page: pageNum })}
                          className={`min-w-[32px] h-8 px-1.5 rounded-md border font-mono-retro text-xs font-bold cursor-pointer transition-colors ${
                            pageNum === currentPage
                              ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                              : "bg-[#fffdf8] text-[#1b1917] border-[#c4b7a3] hover:border-[#26221d]"
                          }`}
                        >
                          {pageNum}
                        </button>
                      </span>
                    ))}
                </div>

                <button
                  type="button"
                  disabled={currentPage >= totalPages || isPending}
                  onClick={() =>
                    navigateWithParams({
                      page: Math.min(totalPages, currentPage + 1),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border-2 border-[#26221d] bg-[#fffdf8] hover:bg-[#f2eadb] disabled:opacity-45 px-3 py-1.5 text-xs font-bold text-[#1b1917] cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>Επόμενη</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </nav>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
