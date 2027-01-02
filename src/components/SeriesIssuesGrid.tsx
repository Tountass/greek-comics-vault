"use client";

import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Heart,
  Loader2,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import {
  CONDITION_OPTIONS,
  CollectionCondition,
  IssueItem,
  UserIssueStatusSummary,
} from "@/types/comics";
import type {
  CatalogSortOption,
  RarityFilterOption,
} from "@/lib/supabase/queries";
import { ComicCoverPlaceholder } from "@/components/ComicCoverPlaceholder";
import { RarityBadge } from "@/components/RarityBadge";
import { createClient } from "@/lib/supabase/client";

interface SeriesIssuesGridProps {
  seriesSlug: string;
  issues: IssueItem[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  availableYears: number[];
  maxIssueNumber: number;
  initialQuery: string;
  initialYear: string;
  initialRarity: RarityFilterOption;
  initialMin: number | null;
  initialMax: number | null;
  initialSort: CatalogSortOption;
  highlightedIssueNumber: number | null;
  jumpNotFound: number | null;
  userStatuses: UserIssueStatusSummary;
  isAuthenticated: boolean;
}

interface RangePill {
  label: string;
  min: number;
  max: number;
}

function buildRangePills(maxNumber: number): RangePill[] {
  if (maxNumber <= 24) return [];

  if (maxNumber <= 100) {
    const step = 25;
    const pills: RangePill[] = [];
    for (let start = 1; start <= maxNumber; start += step) {
      const end = Math.min(maxNumber, start + step - 1);
      pills.push({ label: `#${start}–${end}`, min: start, max: end });
    }
    return pills;
  }

  if (maxNumber <= 300) {
    const step = 50;
    const pills: RangePill[] = [];
    for (let start = 1; start <= maxNumber; start += step) {
      const end = Math.min(maxNumber, start + step - 1);
      pills.push({ label: `#${start}–${end}`, min: start, max: end });
    }
    return pills;
  }

  if (maxNumber <= 600) {
    const step = 100;
    const pills: RangePill[] = [];
    for (let start = 1; start <= maxNumber; start += step) {
      const end = Math.min(maxNumber, start + step - 1);
      pills.push({ label: `#${start}–${end}`, min: start, max: end });
    }
    return pills;
  }

  // Large runs (e.g. Περιπέτεια 1246, Μίκυ Μάους 2452)
  const breakpoints = [1, 101, 251, 501, 1001, 1501, 2001];
  const pills: RangePill[] = [];
  for (let i = 0; i < breakpoints.length; i++) {
    const start = breakpoints[i];
    if (start > maxNumber) break;
    const nextStart = breakpoints[i + 1];
    const end = nextStart ? Math.min(maxNumber, nextStart - 1) : maxNumber;
    pills.push({ label: `#${start}–${end}`, min: start, max: end });
  }
  return pills;
}

export function SeriesIssuesGrid({
  seriesSlug,
  issues,
  totalCount,
  currentPage,
  totalPages,
  availableYears,
  maxIssueNumber,
  initialQuery,
  initialYear,
  initialRarity,
  initialMin,
  initialMax,
  initialSort,
  highlightedIssueNumber,
  jumpNotFound,
  userStatuses,
  isAuthenticated,
}: SeriesIssuesGridProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [jumpInput, setJumpInput] = useState(
    highlightedIssueNumber ? String(highlightedIssueNumber) : ""
  );

  // Bulk checklist mode state (preserved across page flips until Save/Exit)
  const [checklistMode, setChecklistMode] = useState(false);
  const [defaultCondition, setDefaultCondition] =
    useState<CollectionCondition>("very_fine");
  const [draftOwned, setDraftOwned] = useState<Set<string>>(
    () => new Set(userStatuses.ownedIssueIds)
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(initialQuery);
  }, [initialQuery]);

  // Smooth scroll to jumped issue card if present on current page
  useEffect(() => {
    if (!highlightedIssueNumber) return;
    const el = document.getElementById(`issue-card-${highlightedIssueNumber}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightedIssueNumber, currentPage]);

  const initialOwnedSet = useMemo(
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

  const rangePills = useMemo(
    () => buildRangePills(maxIssueNumber),
    [maxIssueNumber]
  );

  const hasActiveFilters =
    initialQuery !== "" ||
    initialYear !== "all" ||
    initialRarity !== "all" ||
    initialMin !== null ||
    initialMax !== null ||
    initialSort !== "issue_asc" ||
    highlightedIssueNumber !== null;

  const navigateSeriesParams = (next: {
    q?: string;
    year?: string;
    rarity?: RarityFilterOption;
    min?: number | null;
    max?: number | null;
    sort?: CatalogSortOption;
    page?: number;
  }) => {
    const q = (next.q !== undefined ? next.q : searchInput).trim();
    const year = next.year ?? initialYear;
    const rarity = next.rarity ?? initialRarity;
    const min = next.min !== undefined ? next.min : initialMin;
    const max = next.max !== undefined ? next.max : initialMax;
    const sort = next.sort ?? initialSort;
    const page = next.page ?? 1;

    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (year && year !== "all") sp.set("year", year);
    if (rarity && rarity !== "all") sp.set("rarity", rarity);
    if (min !== null && min > 0) sp.set("min", String(min));
    if (max !== null && max > 0) sp.set("max", String(max));
    if (sort && sort !== "issue_asc") sp.set("sort", sort);
    if (page > 1) sp.set("page", String(page));

    const qs = sp.toString();
    startTransition(() => {
      router.push(qs ? `/series/${seriesSlug}?${qs}` : `/series/${seriesSlug}`);
    });
  };

  // Debounced search sync while typing
  useEffect(() => {
    if (searchInput.trim() === initialQuery) return;
    const timer = setTimeout(() => {
      navigateSeriesParams({ q: searchInput, min: null, max: null, page: 1 });
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    navigateSeriesParams({ q: searchInput, min: null, max: null, page: 1 });
  };

  const handleJumpSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = jumpInput.replace(/^#/, "").trim();
    if (!/^\d+$/.test(cleaned)) return;
    const num = Number.parseInt(cleaned, 10);
    if (num <= 0) return;

    const sp = new URLSearchParams();
    sp.set("jump", String(num));
    if (initialSort === "issue_desc") {
      sp.set("sort", "issue_desc");
    }
    startTransition(() => {
      router.push(`/series/${seriesSlug}?${sp.toString()}`);
    });
  };

  const resetAllFilters = () => {
    setSearchInput("");
    setJumpInput("");
    startTransition(() => {
      router.push(`/series/${seriesSlug}`);
    });
  };

  const toAdd = useMemo(
    () => Array.from(draftOwned).filter((id) => !initialOwnedSet.has(id)),
    [draftOwned, initialOwnedSet]
  );
  const toRemove = useMemo(
    () => Array.from(initialOwnedSet).filter((id) => !draftOwned.has(id)),
    [draftOwned, initialOwnedSet]
  );
  const hasPendingChanges = toAdd.length > 0 || toRemove.length > 0;

  const enterChecklistMode = () => {
    if (!isAuthenticated) {
      router.push(`/login?next=${encodeURIComponent(`/series/${seriesSlug}`)}`);
      return;
    }
    setDraftOwned(new Set(userStatuses.ownedIssueIds));
    setFeedback(null);
    setErrorMsg(null);
    setChecklistMode(true);
  };

  const exitChecklistMode = () => {
    setDraftOwned(new Set(userStatuses.ownedIssueIds));
    setErrorMsg(null);
    setChecklistMode(false);
  };

  const toggleDraftOwned = (issueId: string) => {
    setDraftOwned((prev) => {
      const next = new Set(prev);
      if (next.has(issueId)) next.delete(issueId);
      else next.add(issueId);
      return next;
    });
  };

  const selectAllOnCurrentPage = () => {
    setDraftOwned((prev) => {
      const next = new Set(prev);
      for (const issue of issues) {
        next.add(issue.id);
      }
      return next;
    });
  };

  const handleSaveBatch = async () => {
    if (!hasPendingChanges) {
      setChecklistMode(false);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push(`/login?next=${encodeURIComponent(`/series/${seriesSlug}`)}`);
        return;
      }

      if (toAdd.length > 0) {
        const rows = toAdd.map((issueId) => ({
          user_id: user.id,
          issue_id: issueId,
          condition: defaultCondition,
          verification_status: "declared",
        }));

        const { error: upsertErr } = await supabase
          .from("user_collections")
          .upsert(rows, { onConflict: "user_id,issue_id" });

        if (upsertErr) throw upsertErr;
      }

      if (toRemove.length > 0) {
        const { error: deleteErr } = await supabase
          .from("user_collections")
          .delete()
          .eq("user_id", user.id)
          .in("issue_id", toRemove);

        if (deleteErr) throw deleteErr;
      }

      const parts: string[] = [];
      if (toAdd.length > 0) parts.push(`+${toAdd.length} προσθήκες`);
      if (toRemove.length > 0) parts.push(`-${toRemove.length} αφαιρέσεις`);

      setFeedback(`Η συλλογή ενημερώθηκε (${parts.join(", ")})!`);
      setChecklistMode(false);
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Αποτυχία μαζικής αποθήκευσης συλλογής."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Quick Finder, Jump-to-Issue, Filters & Range Pills */}
      <div className="retro-card rounded-xl p-4 sm:p-5 bg-[#fffdf8] space-y-4">
        {/* Top Row: Search + Direct Jump-to-Issue */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <form
            onSubmit={handleSearchSubmit}
            className="lg:col-span-5 relative"
          >
            <label htmlFor="series-quick-search" className="sr-only">
              Αναζήτηση τεύχους στη σειρά
            </label>
            <Search className="h-4 w-4 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="series-quick-search"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Αναζήτηση αριθμού ή τίτλου (π.χ. #50, 1972)..."
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-9 pr-9 py-2 text-xs sm:text-sm text-[#1b1917] placeholder:text-[#7c7366] focus:outline-none focus:ring-2 focus:ring-[#c83e2b]"
            />
            {isPending && (
              <Loader2 className="h-4 w-4 text-[#c83e2b] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
            )}
          </form>

          <form
            onSubmit={handleJumpSubmit}
            className="lg:col-span-3 flex items-center gap-1.5"
          >
            <div className="relative flex-1">
              <Crosshair className="h-3.5 w-3.5 text-[#5c554b] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="number"
                min={1}
                max={Math.max(maxIssueNumber, 9999)}
                aria-label="Άμεση μετάβαση σε αριθμό τεύχους"
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                placeholder="Μετάβαση σε #..."
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-8 pr-2 py-2 text-xs sm:text-sm font-mono-retro text-[#1b1917] placeholder:text-[#7c7366] focus:outline-none focus:ring-2 focus:ring-[#d99b26]"
              />
            </div>
            <button
              type="submit"
              disabled={!jumpInput.trim() || isPending}
              className="rounded-md bg-[#d99b26] hover:bg-[#c98d1d] disabled:opacity-50 text-[#1b1917] font-bold text-xs px-3 py-2 border-2 border-[#26221d] whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              Πήγαινε
            </button>
          </form>

          {/* Year, Rarity & Sort Controls */}
          <div className="lg:col-span-4 grid grid-cols-3 gap-2">
            <div className="relative">
              <Calendar className="h-3.5 w-3.5 text-[#5c554b] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="Φίλτρο έτους σειράς"
                value={initialYear}
                onChange={(e) =>
                  navigateSeriesParams({ year: e.target.value, page: 1 })
                }
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-7 pr-2 py-2 text-xs font-bold text-[#1b1917] cursor-pointer"
              >
                <option value="all">Έτος</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Sparkles className="h-3.5 w-3.5 text-[#5c554b] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="Φίλτρο σπανιότητας σειράς"
                value={initialRarity}
                onChange={(e) =>
                  navigateSeriesParams({
                    rarity: e.target.value as RarityFilterOption,
                    page: 1,
                  })
                }
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-7 pr-2 py-2 text-xs font-bold text-[#1b1917] cursor-pointer"
              >
                <option value="all">Σπανιότ.</option>
                <option value="very_rare">Πολύ Σπάνιο</option>
                <option value="rare">Σπάνιο</option>
                <option value="uncommon">Ασυνήθιστο</option>
                <option value="common">Κοινό</option>
              </select>
            </div>

            <div className="relative">
              <ArrowUpDown className="h-3.5 w-3.5 text-[#5c554b] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="Ταξινόμηση τευχών σειράς"
                value={initialSort}
                onChange={(e) =>
                  navigateSeriesParams({
                    sort: e.target.value as CatalogSortOption,
                    page: 1,
                  })
                }
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-7 pr-2 py-2 text-xs font-bold text-[#1b1917] cursor-pointer"
              >
                <option value="issue_asc"># ↑ (1→)</option>
                <option value="issue_desc"># ↓ (←1)</option>
                <option value="rarity_desc">Σπάνια ↓</option>
                <option value="rarity_asc">Κοινά ↑</option>
              </select>
            </div>
          </div>
        </div>

        {/* Range Quick-Jump Pills */}
        {rangePills.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#e5dac6]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5c554b] mr-1">
              Γρήγορο άλμα:
            </span>
            <button
              type="button"
              onClick={() =>
                navigateSeriesParams({ min: null, max: null, page: 1 })
              }
              className={`px-2.5 py-1 rounded-full text-[11px] font-mono-retro font-bold border transition-colors cursor-pointer ${
                initialMin === null && initialMax === null
                  ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                  : "bg-[#faf6ee] text-[#3a352e] border-[#c4b7a3] hover:border-[#26221d]"
              }`}
            >
              Όλα
            </button>
            {rangePills.map((pill) => {
              const active =
                initialMin === pill.min && initialMax === pill.max;
              return (
                <button
                  key={pill.label}
                  type="button"
                  onClick={() =>
                    navigateSeriesParams({
                      min: pill.min,
                      max: pill.max,
                      q: "",
                      page: 1,
                    })
                  }
                  className={`px-2.5 py-1 rounded-full text-[11px] font-mono-retro font-bold border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#c83e2b] text-[#fffdf8] border-[#26221d]"
                      : "bg-[#faf6ee] text-[#3a352e] border-[#c4b7a3] hover:border-[#26221d]"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Bottom Status & Checklist Toggle Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#e5dac6]">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs sm:text-sm font-bold text-[#1b1917]">
              Εμφανίζονται{" "}
              <span className="font-mono-retro text-[#c83e2b]">
                {totalCount.toLocaleString("el-GR")}
              </span>{" "}
              τεύχη
              {totalPages > 1 && (
                <span className="font-mono-retro text-xs text-[#5c554b] ml-1.5">
                  (Σελίδα {currentPage}/{totalPages})
                </span>
              )}
            </p>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#c83e2b] hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Καθαρισμός</span>
              </button>
            )}
          </div>

          {!checklistMode ? (
            <button
              type="button"
              onClick={enterChecklistMode}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#2a6f4e] hover:bg-[#225b40] text-[#fffdf8] px-3 py-1.5 text-xs font-bold border-2 border-[#26221d] shadow-[2px_2px_0px_#26221d] cursor-pointer"
            >
              <CheckSquare className="h-3.5 w-3.5" />
              <span>Μαζική Συμπλήρωση</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={exitChecklistMode}
              className="inline-flex items-center gap-1 rounded-md bg-[#f2eadb] hover:bg-[#e5d9c2] text-[#1b1917] px-3 py-1.5 text-xs font-bold border border-[#26221d] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Κλείσιμο Checklist</span>
            </button>
          )}
        </div>
      </div>

      {/* Jump-to-Issue Feedback Banner */}
      {highlightedIssueNumber !== null && (
        <div className="rounded-lg border border-[#dfa75d] bg-[#fbe9d0] p-3 text-xs font-bold text-[#9b4d08] flex items-center justify-between gap-2">
          <span>
            Μεταβήκατε απευθείας στη σελίδα {currentPage} — το{" "}
            <span className="font-mono-retro">#{highlightedIssueNumber}</span>{" "}
            είναι επισημασμένο παρακάτω.
          </span>
          <button
            type="button"
            onClick={resetAllFilters}
            className="underline cursor-pointer shrink-0"
          >
            Κλείσιμο
          </button>
        </div>
      )}

      {jumpNotFound !== null && (
        <div className="rounded-lg border border-[#db8d84] bg-[#f8deda] p-3 text-xs text-[#9e2216] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            Δεν βρέθηκε το τεύχος <strong>#{jumpNotFound}</strong> σε αυτή τη
            σειρά.
          </span>
        </div>
      )}

      {/* Checklist Action Banner */}
      {checklistMode && (
        <div className="retro-card rounded-xl p-4 bg-[#f4faf6] border-[#2a6f4e] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs sm:text-sm font-extrabold text-[#1e5c3e]">
              Λειτουργία Μαζικής Συμπλήρωσης — πάτα πάνω στα τεύχη που έχεις!
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#3a352e]">
              <label className="inline-flex items-center gap-1.5 font-semibold">
                <span>Προεπιλεγμένη κατάσταση νέων:</span>
                <select
                  value={defaultCondition}
                  onChange={(e) =>
                    setDefaultCondition(e.target.value as CollectionCondition)
                  }
                  className="rounded border border-[#26221d] bg-[#fffdf8] px-2 py-1 text-xs font-bold text-[#1b1917]"
                >
                  {CONDITION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={selectAllOnCurrentPage}
                className="text-xs font-bold text-[#1e4e79] hover:underline cursor-pointer"
              >
                Επιλογή σελίδας ({issues.length})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasPendingChanges && (
              <span className="font-mono-retro text-xs font-bold text-[#1b1917] bg-[#fffdf8] border border-[#d7cbb8] px-2.5 py-1 rounded">
                {toAdd.length > 0 ? `+${toAdd.length} ` : ""}
                {toRemove.length > 0 ? `-${toRemove.length}` : ""}
              </span>
            )}
            <button
              type="button"
              disabled={saving || !hasPendingChanges}
              onClick={() => void handleSaveBatch()}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#c83e2b] hover:bg-[#b13322] disabled:opacity-50 text-[#fffdf8] font-bold text-xs px-4 py-2 border-2 border-[#26221d] shadow-[2px_2px_0px_#26221d] cursor-pointer disabled:cursor-not-allowed"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Αποθήκευση Αλλαγών</span>
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div className="rounded-lg border border-[#96cca9] bg-[#e3f2ea] p-3 text-xs font-bold text-[#1e5c3e]">
          {feedback}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-[#db8d84] bg-[#f8deda] p-3 text-xs text-[#9e2216] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Issues Grid or Empty State */}
      {issues.length === 0 ? (
        <div className="retro-panel rounded-xl p-10 text-center space-y-3 bg-[#fffdf8]">
          <p className="font-display text-lg font-bold text-[#1b1917]">
            Δεν βρέθηκαν τεύχη
          </p>
          <p className="text-sm text-[#5c554b]">
            Δοκίμασε διαφορετικό αριθμό τεύχους ή καθάρισε τα φίλτρα.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-2 rounded-md bg-[#26221d] text-[#faf6ee] px-4 py-2 text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Εμφάνιση όλων των τευχών</span>
          </button>
        </div>
      ) : (
        <div
          className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5 transition-opacity ${
            isPending ? "opacity-65" : "opacity-100"
          }`}
        >
          {issues.map((issue) => {
            const isOwned = checklistMode
              ? draftOwned.has(issue.id)
              : initialOwnedSet.has(issue.id);
            const isVerified = verifiedSet.has(issue.id);
            const isWishlist = wishlistSet.has(issue.id);
            const isHighlighted =
              highlightedIssueNumber !== null &&
              issue.issue_number === highlightedIssueNumber;

            const cardInner = (
              <>
                <div className="relative">
                  <ComicCoverPlaceholder issue={issue} size="md" />
                  {checklistMode ? (
                    <div className="absolute -top-2 -right-2 z-20">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border-2 border-[#26221d] px-2.5 py-1 text-[11px] font-extrabold shadow-[2px_2px_0px_#26221d] ${
                          isOwned
                            ? "bg-[#2a6f4e] text-[#fffdf8]"
                            : "bg-[#fffdf8] text-[#1b1917]"
                        }`}
                      >
                        {isOwned ? (
                          <CheckSquare className="h-3.5 w-3.5" />
                        ) : (
                          <Square className="h-3.5 w-3.5" />
                        )}
                        <span>{isOwned ? "Το έχω" : "Επιλογή"}</span>
                      </span>
                    </div>
                  ) : (
                    (isOwned || isWishlist) && (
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
                    )
                  )}
                </div>

                <div className="space-y-1.5 flex-1 flex flex-col justify-between text-left">
                  <div>
                    <div className="flex items-center justify-between gap-1 text-xs">
                      <span className="font-mono-retro font-extrabold text-[#c83e2b]">
                        Τεύχος #{issue.issue_number}
                      </span>
                      <span className="font-mono-retro font-bold text-[#5c554b]">
                        {issue.release_year}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#1b1917] leading-snug mt-0.5 line-clamp-2 group-hover:text-[#1e4e79]">
                      {issue.title}
                    </h3>
                  </div>

                  <div className="pt-2 border-t border-[#efe6d6] flex items-center justify-between gap-1">
                    <RarityBadge
                      rarity={issue.rarity}
                      confidence={issue.rarity_confidence}
                      note={issue.rarity_note}
                    />
                    {isVerified && checklistMode ? (
                      <span className="text-[10px] font-bold text-[#2a6f4e]">
                        Έχει φωτό
                      </span>
                    ) : (
                      issue.edition && (
                        <span className="font-mono-retro text-[10px] font-bold text-[#5c554b] truncate max-w-[90px]">
                          {issue.edition.split("•").pop()?.trim()}
                        </span>
                      )
                    )}
                  </div>
                </div>
              </>
            );

            if (checklistMode) {
              return (
                <button
                  key={issue.id}
                  id={`issue-card-${issue.issue_number}`}
                  type="button"
                  onClick={() => toggleDraftOwned(issue.id)}
                  className={`rounded-lg p-3 transition-all flex flex-col gap-3 group cursor-pointer border-2 ${
                    isOwned
                      ? "bg-[#f0f9f4] border-[#2a6f4e] shadow-[3px_3px_0px_#2a6f4e]"
                      : "bg-[#fffdf8] border-[#d7cbb8] hover:border-[#26221d]"
                  } ${isHighlighted ? "ring-4 ring-[#d99b26]" : ""}`}
                >
                  {cardInner}
                </button>
              );
            }

            return (
              <Link
                key={issue.id}
                id={`issue-card-${issue.issue_number}`}
                href={`/issue/${issue.id}`}
                className={`retro-panel rounded-lg p-3 hover:border-[#26221d] hover:shadow-[3px_3px_0px_#26221d] transition-all flex flex-col gap-3 group ${
                  isHighlighted ? "ring-4 ring-[#d99b26] border-[#d99b26]" : ""
                }`}
              >
                {cardInner}
              </Link>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="Σελιδοποίηση τευχών σειράς"
          className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#dfd4c0]"
        >
          <button
            type="button"
            disabled={currentPage <= 1 || isPending}
            onClick={() =>
              navigateSeriesParams({ page: Math.max(1, currentPage - 1) })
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
                <span key={pageNum} className="inline-flex items-center gap-1.5">
                  {idx > 0 && pageNum - arr[idx - 1] > 1 && (
                    <span className="px-1 text-xs text-[#5c554b]">…</span>
                  )}
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => navigateSeriesParams({ page: pageNum })}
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
              navigateSeriesParams({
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
  );
}
