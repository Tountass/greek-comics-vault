"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Filter,
  Heart,
  Layers,
  RotateCcw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { IssueItem, SeriesItem, UserIssueStatusSummary } from "@/types/comics";
import { ComicCoverPlaceholder } from "@/components/ComicCoverPlaceholder";
import { RarityBadge } from "@/components/RarityBadge";

const ISSUES_PER_PAGE = 24;

interface CatalogBrowserProps {
  seriesList: SeriesItem[];
  issuesList: IssueItem[];
  years: number[];
  userStatuses: UserIssueStatusSummary;
}

export function CatalogBrowser({
  seriesList,
  issuesList,
  years,
  userStatuses,
}: CatalogBrowserProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSeries, setSelectedSeries] = useState<string>("all");
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState<number>(1);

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
    searchQuery.trim() !== "" ||
    selectedSeries !== "all" ||
    selectedYear !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedSeries("all");
    setSelectedYear("all");
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleSeriesChange = (value: string) => {
    setSelectedSeries(value);
    setCurrentPage(1);
  };

  const handleYearChange = (value: string) => {
    setSelectedYear(value);
    setCurrentPage(1);
  };

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return issuesList.filter((issue) => {
      if (selectedSeries !== "all" && issue.seriesSlug !== selectedSeries) {
        return false;
      }
      if (
        selectedYear !== "all" &&
        String(issue.release_year) !== selectedYear
      ) {
        return false;
      }
      if (!q) return true;

      return (
        issue.title.toLowerCase().includes(q) ||
        issue.seriesTitle.toLowerCase().includes(q) ||
        issue.publisher.toLowerCase().includes(q) ||
        (issue.edition?.toLowerCase().includes(q) ?? false) ||
        String(issue.issue_number).includes(q) ||
        `#${issue.issue_number}`.includes(q) ||
        String(issue.release_year).includes(q)
      );
    });
  }, [issuesList, searchQuery, selectedSeries, selectedYear]);

  const totalCountsBySeries = useMemo(() => {
    const map = new Map<string, number>();
    for (const issue of issuesList) {
      map.set(issue.seriesSlug, (map.get(issue.seriesSlug) ?? 0) + 1);
    }
    return map;
  }, [issuesList]);

  const matchingCountsBySeries = useMemo(() => {
    const map = new Map<string, number>();
    for (const issue of filteredIssues) {
      map.set(issue.seriesSlug, (map.get(issue.seriesSlug) ?? 0) + 1);
    }
    return map;
  }, [filteredIssues]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredIssues.length / ISSUES_PER_PAGE)
  );
  const safePage = Math.min(currentPage, totalPages);
  const pageStartIndex = (safePage - 1) * ISSUES_PER_PAGE;
  const paginatedIssues = useMemo(
    () =>
      filteredIssues.slice(pageStartIndex, pageStartIndex + ISSUES_PER_PAGE),
    [filteredIssues, pageStartIndex]
  );

  const filteredSeries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return seriesList.filter((series) => {
      if (selectedSeries !== "all" && series.slug !== selectedSeries) {
        return false;
      }
      if (selectedYear !== "all") {
        if ((matchingCountsBySeries.get(series.slug) ?? 0) === 0) {
          return false;
        }
      }
      if (!q) return true;

      const matchesSeriesMeta =
        series.title.toLowerCase().includes(q) ||
        series.publisher.toLowerCase().includes(q) ||
        series.category.toLowerCase().includes(q);

      const matchesAnyIssue =
        (matchingCountsBySeries.get(series.slug) ?? 0) > 0;

      return matchesSeriesMeta || matchesAnyIssue;
    });
  }, [
    seriesList,
    matchingCountsBySeries,
    searchQuery,
    selectedSeries,
    selectedYear,
  ]);

  return (
    <div className="space-y-10">
      {/* Search & Filter Toolbar */}
      <div className="retro-card rounded-xl p-5 sm:p-6 bg-[#fffdf8] space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Bar */}
          <div className="md:col-span-6 relative">
            <label htmlFor="catalog-search" className="sr-only">
              Αναζήτηση στον κατάλογο
            </label>
            <Search className="h-4 w-4 text-[#5c554b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="catalog-search"
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Αναζήτηση (π.χ. Μίκυ Μάους, #1, 1970, Χέλινγκεν)..."
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-10 pr-4 py-2.5 text-sm text-[#1b1917] placeholder:text-[#7c7366] focus:outline-none focus:ring-2 focus:ring-[#c83e2b]"
            />
          </div>

          {/* Series Select */}
          <div className="md:col-span-3 relative">
            <label htmlFor="series-filter" className="sr-only">
              Φίλτρο ανά σειρά
            </label>
            <Filter className="h-4 w-4 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              id="series-filter"
              value={selectedSeries}
              onChange={(e) => handleSeriesChange(e.target.value)}
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-9 pr-3 py-2.5 text-sm font-semibold text-[#1b1917] focus:outline-none focus:ring-2 focus:ring-[#c83e2b] cursor-pointer"
            >
              <option value="all">Όλες οι σειρές</option>
              {seriesList.map((series) => (
                <option key={series.id} value={series.slug}>
                  {series.title}
                </option>
              ))}
            </select>
          </div>

          {/* Year Select */}
          <div className="md:col-span-3 relative">
            <label htmlFor="year-filter" className="sr-only">
              Φίλτρο ανά έτος
            </label>
            <Calendar className="h-4 w-4 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              id="year-filter"
              value={selectedYear}
              onChange={(e) => handleYearChange(e.target.value)}
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-9 pr-3 py-2.5 text-sm font-semibold text-[#1b1917] focus:outline-none focus:ring-2 focus:ring-[#c83e2b] cursor-pointer"
            >
              <option value="all">Όλα τα έτη</option>
              {years.map((year) => (
                <option key={year} value={String(year)}>
                  Έτος {year}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Series Pills + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5c554b]">
              Γρήγορη επιλογή:
            </span>
            <button
              type="button"
              onClick={() => handleSeriesChange("all")}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                selectedSeries === "all"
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
                onClick={() => handleSeriesChange(series.slug)}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  selectedSeries === series.slug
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
            {filteredSeries.map((series) => {
              const matchingCount = matchingCountsBySeries.get(series.slug) ?? 0;
              const totalCount = totalCountsBySeries.get(series.slug) ?? 0;

              return (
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
                      {hasFilters
                        ? `${matchingCount} από ${totalCount} τεύχη`
                        : `${totalCount} τεύχη στον κατάλογο`}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#1e4e79] group-hover:text-[#c83e2b]">
                      <span>Άνοιγμα</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Matching Issues Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1b1917]">
            Τεύχη Καταλόγου{" "}
            <span className="font-mono-retro text-sm font-bold text-[#5c554b]">
              ({filteredIssues.length})
            </span>
          </h2>
          {filteredIssues.length > ISSUES_PER_PAGE && (
            <span className="font-mono-retro text-xs font-bold text-[#5c554b]">
              Εμφάνιση {pageStartIndex + 1}–
              {Math.min(pageStartIndex + ISSUES_PER_PAGE, filteredIssues.length)}{" "}
              από {filteredIssues.length} • Σελίδα {safePage}/{totalPages}
            </span>
          )}
        </div>

        {filteredIssues.length === 0 ? (
          <div className="retro-panel rounded-xl p-10 text-center space-y-3">
            <p className="font-display text-lg font-bold text-[#1b1917]">
              Δεν βρέθηκαν τεύχη
            </p>
            <p className="text-sm text-[#5c554b]">
              Δοκίμασε διαφορετική λέξη-κλειδί ή καθάρισε τα φίλτρα σειράς και
              έτους.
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
              {paginatedIssues.map((issue) => {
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
                      <RarityBadge rarity={issue.rarity} />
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
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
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
                        Math.abs(pageNum - safePage) <= 2
                    )
                    .map((pageNum, idx, arr) => (
                      <span key={pageNum} className="inline-flex items-center gap-1.5">
                        {idx > 0 && pageNum - arr[idx - 1] > 1 && (
                          <span className="px-1 text-xs text-[#5c554b]">…</span>
                        )}
                        <button
                          type="button"
                          onClick={() => setCurrentPage(pageNum)}
                          className={`min-w-[32px] h-8 rounded-md border font-mono-retro text-xs font-bold cursor-pointer transition-colors ${
                            pageNum === safePage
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
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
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
