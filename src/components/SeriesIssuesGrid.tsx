"use client";

import { useMemo, useState, useTransition } from "react";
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
  Heart,
  Loader2,
  Save,
  ShieldCheck,
  Square,
  X,
} from "lucide-react";
import {
  CONDITION_OPTIONS,
  CollectionCondition,
  IssueItem,
  UserIssueStatusSummary,
} from "@/types/comics";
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
  initialYear: string;
  initialSort: "asc" | "desc";
  userStatuses: UserIssueStatusSummary;
  isAuthenticated: boolean;
}

export function SeriesIssuesGrid({
  seriesSlug,
  issues,
  totalCount,
  currentPage,
  totalPages,
  availableYears,
  initialYear,
  initialSort,
  userStatuses,
  isAuthenticated,
}: SeriesIssuesGridProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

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

  const navigateSeriesParams = (next: {
    year?: string;
    sort?: "asc" | "desc";
    page?: number;
  }) => {
    const year = next.year ?? initialYear;
    const sort = next.sort ?? initialSort;
    const page = next.page ?? 1;

    const sp = new URLSearchParams();
    if (year && year !== "all") sp.set("year", year);
    if (sort === "desc") sp.set("sort", "desc");
    if (page > 1) sp.set("page", String(page));

    const qs = sp.toString();
    startTransition(() => {
      router.push(qs ? `/series/${seriesSlug}?${qs}` : `/series/${seriesSlug}`);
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
      if (next.has(issueId)) {
        next.delete(issueId);
      } else {
        next.add(issueId);
      }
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
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#dfd4c0]">
        <div className="flex items-center gap-3">
          <p className="text-sm font-bold text-[#1b1917] flex items-center gap-2">
            <span>
              Τεύχη της Σειράς{" "}
              <span className="font-mono-retro text-[#5c554b]">
                ({totalCount.toLocaleString("el-GR")})
              </span>
            </span>
            {isPending && (
              <Loader2 className="h-3.5 w-3.5 text-[#c83e2b] animate-spin" />
            )}
          </p>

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

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Calendar className="h-3.5 w-3.5 text-[#5c554b] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              aria-label="Φίλτρο έτους σειράς"
              value={initialYear}
              onChange={(e) =>
                navigateSeriesParams({ year: e.target.value, page: 1 })
              }
              className="rounded-md border border-[#26221d] bg-[#fffdf8] pl-8 pr-3 py-1.5 text-xs font-bold text-[#1b1917] cursor-pointer"
            >
              <option value="all">Όλα τα έτη</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() =>
              navigateSeriesParams({
                sort: initialSort === "asc" ? "desc" : "asc",
                page: 1,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-[#26221d] bg-[#fffdf8] hover:bg-[#f2eadb] px-3 py-1.5 text-xs font-bold text-[#1b1917] cursor-pointer"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            <span>
              {initialSort === "asc" ? "Αύξουσα (#1 →)" : "Φθίνουσα (← #1)"}
            </span>
          </button>
        </div>
      </div>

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

      {/* Issues Grid */}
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
                type="button"
                onClick={() => toggleDraftOwned(issue.id)}
                className={`rounded-lg p-3 transition-all flex flex-col gap-3 group cursor-pointer border-2 ${
                  isOwned
                    ? "bg-[#f0f9f4] border-[#2a6f4e] shadow-[3px_3px_0px_#2a6f4e]"
                    : "bg-[#fffdf8] border-[#d7cbb8] hover:border-[#26221d]"
                }`}
              >
                {cardInner}
              </button>
            );
          }

          return (
            <Link
              key={issue.id}
              href={`/issue/${issue.id}`}
              className="retro-panel rounded-lg p-3 hover:border-[#26221d] hover:shadow-[3px_3px_0px_#26221d] transition-all flex flex-col gap-3 group"
            >
              {cardInner}
            </Link>
          );
        })}
      </div>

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
