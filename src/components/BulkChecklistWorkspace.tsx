"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  Heart,
  Loader2,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Square,
} from "lucide-react";
import {
  CONDITION_OPTIONS,
  CollectionCondition,
  IssueItem,
  SeriesItem,
  UserIssueStatusSummary,
} from "@/types/comics";
import { RarityBadge } from "@/components/RarityBadge";
import { createClient } from "@/lib/supabase/client";

interface BulkChecklistWorkspaceProps {
  seriesList: SeriesItem[];
  issuesList: IssueItem[];
  initialStatuses: UserIssueStatusSummary;
}

export function BulkChecklistWorkspace({
  seriesList,
  issuesList,
  initialStatuses,
}: BulkChecklistWorkspaceProps) {
  const router = useRouter();
  const [selectedSeries, setSelectedSeries] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [defaultCondition, setDefaultCondition] =
    useState<CollectionCondition>("very_fine");

  const [draftOwned, setDraftOwned] = useState<Set<string>>(
    () => new Set(initialStatuses.ownedIssueIds)
  );
  const [draftWishlist, setDraftWishlist] = useState<Set<string>>(
    () => new Set(initialStatuses.wishlistIssueIds)
  );

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const initialOwnedSet = useMemo(
    () => new Set(initialStatuses.ownedIssueIds),
    [initialStatuses.ownedIssueIds]
  );
  const initialWishlistSet = useMemo(
    () => new Set(initialStatuses.wishlistIssueIds),
    [initialStatuses.wishlistIssueIds]
  );
  const verifiedSet = useMemo(
    () => new Set(initialStatuses.verifiedIssueIds),
    [initialStatuses.verifiedIssueIds]
  );

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return issuesList.filter((issue) => {
      if (selectedSeries !== "all" && issue.seriesSlug !== selectedSeries) {
        return false;
      }
      if (!q) return true;
      return (
        issue.title.toLowerCase().includes(q) ||
        issue.seriesTitle.toLowerCase().includes(q) ||
        String(issue.issue_number).includes(q) ||
        `#${issue.issue_number}`.includes(q) ||
        String(issue.release_year).includes(q)
      );
    });
  }, [issuesList, selectedSeries, searchQuery]);

  const ownedToAdd = useMemo(
    () => Array.from(draftOwned).filter((id) => !initialOwnedSet.has(id)),
    [draftOwned, initialOwnedSet]
  );
  const ownedToRemove = useMemo(
    () => Array.from(initialOwnedSet).filter((id) => !draftOwned.has(id)),
    [draftOwned, initialOwnedSet]
  );
  const wishlistToAdd = useMemo(
    () => Array.from(draftWishlist).filter((id) => !initialWishlistSet.has(id)),
    [draftWishlist, initialWishlistSet]
  );
  const wishlistToRemove = useMemo(
    () => Array.from(initialWishlistSet).filter((id) => !draftWishlist.has(id)),
    [draftWishlist, initialWishlistSet]
  );

  const totalChanges =
    ownedToAdd.length +
    ownedToRemove.length +
    wishlistToAdd.length +
    wishlistToRemove.length;

  const toggleOwned = (issueId: string) => {
    setDraftOwned((prev) => {
      const next = new Set(prev);
      if (next.has(issueId)) next.delete(issueId);
      else next.add(issueId);
      return next;
    });
  };

  const toggleWishlist = (issueId: string) => {
    setDraftWishlist((prev) => {
      const next = new Set(prev);
      if (next.has(issueId)) next.delete(issueId);
      else next.add(issueId);
      return next;
    });
  };

  const selectAllFilteredOwned = () => {
    setDraftOwned((prev) => {
      const next = new Set(prev);
      for (const issue of filteredIssues) {
        next.add(issue.id);
      }
      return next;
    });
  };

  const resetDraft = () => {
    setDraftOwned(new Set(initialStatuses.ownedIssueIds));
    setDraftWishlist(new Set(initialStatuses.wishlistIssueIds));
    setErrorMsg(null);
    setFeedback(null);
  };

  const handleSave = async () => {
    if (totalChanges === 0) return;

    setSaving(true);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login?next=/checklist");
        return;
      }

      if (ownedToAdd.length > 0) {
        const { error } = await supabase.from("user_collections").upsert(
          ownedToAdd.map((issueId) => ({
            user_id: user.id,
            issue_id: issueId,
            condition: defaultCondition,
            verification_status: "declared",
          })),
          { onConflict: "user_id,issue_id" }
        );
        if (error) throw error;
      }

      if (ownedToRemove.length > 0) {
        const { error } = await supabase
          .from("user_collections")
          .delete()
          .eq("user_id", user.id)
          .in("issue_id", ownedToRemove);
        if (error) throw error;
      }

      if (wishlistToAdd.length > 0) {
        const { error } = await supabase.from("wishlists").upsert(
          wishlistToAdd.map((issueId) => ({
            user_id: user.id,
            issue_id: issueId,
          })),
          { onConflict: "user_id,issue_id" }
        );
        if (error) throw error;
      }

      if (wishlistToRemove.length > 0) {
        const { error } = await supabase
          .from("wishlists")
          .delete()
          .eq("user_id", user.id)
          .in("issue_id", wishlistToRemove);
        if (error) throw error;
      }

      setFeedback(
        `Αποθηκεύτηκαν επιτυχώς ${totalChanges} αλλαγές στη συλλογή και στο Wishlist σου!`
      );
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Αποτυχία αποθήκευσης των αλλαγών."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sticky Filter & Save Bar */}
      <div className="retro-card rounded-xl p-5 bg-[#fffdf8] space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Γρήγορη αναζήτηση (#1, τίτλος, έτος)..."
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-9 pr-3 py-2 text-sm text-[#1b1917]"
            />
          </div>

          <div className="md:col-span-4">
            <select
              aria-label="Προεπιλεγμένη κατάσταση"
              value={defaultCondition}
              onChange={(e) =>
                setDefaultCondition(e.target.value as CollectionCondition)
              }
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2 text-sm font-semibold text-[#1b1917] cursor-pointer"
            >
              {CONDITION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Κατάσταση νέων: {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-center justify-end gap-2">
            {totalChanges > 0 && (
              <button
                type="button"
                onClick={resetDraft}
                title="Αναίρεση αλλαγών"
                className="p-2 rounded-md border border-[#26221d] bg-[#faf6ee] hover:bg-[#ede3d0] text-[#1b1917] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              disabled={saving || totalChanges === 0}
              onClick={() => void handleSave()}
              className="flex-1 md:flex-none inline-flex items-center justify-center gap-1.5 rounded-md bg-[#c83e2b] hover:bg-[#b13322] disabled:opacity-50 text-[#fffdf8] font-bold text-sm px-4 py-2 border-2 border-[#26221d] shadow-[2px_2px_0px_#26221d] cursor-pointer disabled:cursor-not-allowed"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>
                Αποθήκευση{totalChanges > 0 ? ` (${totalChanges})` : ""}
              </span>
            </button>
          </div>
        </div>

        {/* Series Filter Tabs + Select All */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedSeries("all")}
              className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                selectedSeries === "all"
                  ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                  : "bg-[#faf6ee] text-[#3a352e] border-[#c4b7a3] hover:border-[#26221d]"
              }`}
            >
              Όλες ({issuesList.length})
            </button>
            {seriesList.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSeries(s.slug)}
                className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                  selectedSeries === s.slug
                    ? "bg-[#c83e2b] text-[#fffdf8] border-[#26221d]"
                    : "bg-[#faf6ee] text-[#3a352e] border-[#c4b7a3] hover:border-[#26221d]"
                }`}
              >
                {s.title} ({s.issueCount ?? 0})
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={selectAllFilteredOwned}
            className="text-xs font-bold text-[#2a6f4e] hover:underline cursor-pointer"
          >
            + Επιλογή όλων των εμφανιζόμενων στη συλλογή ({filteredIssues.length})
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-[#96cca9] bg-[#e3f2ea] p-3 text-xs sm:text-sm font-bold text-[#1e5c3e] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback}</span>
          </span>
          <Link
            href="/profile"
            className="underline text-[#1e4e79] hover:text-[#c83e2b] shrink-0"
          >
            Προβολή στο Προφίλ →
          </Link>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-[#db8d84] bg-[#f8deda] p-3 text-xs text-[#9e2216] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Fast Checklist Table */}
      <div className="retro-card rounded-xl overflow-hidden bg-[#fffdf8]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b-2 border-[#26221d] bg-[#f4ecdc] text-[11px] font-mono-retro uppercase tracking-wider text-[#4d463e]">
                <th className="py-3 px-4">Συλλογή</th>
                <th className="py-3 px-4">Wishlist</th>
                <th className="py-3 px-4">Σειρά &amp; Τεύχος</th>
                <th className="py-3 px-4">Έτος</th>
                <th className="py-3 px-4">Σπανιότητα</th>
                <th className="py-3 px-4 text-right">Λεπτομέρειες</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e8decb] text-sm">
              {filteredIssues.map((issue) => {
                const isOwned = draftOwned.has(issue.id);
                const isWish = draftWishlist.has(issue.id);
                const isVerified = verifiedSet.has(issue.id);

                return (
                  <tr
                    key={issue.id}
                    className={`transition-colors ${
                      isOwned
                        ? "bg-[#f4faf6]"
                        : "hover:bg-[#faf6ee]/80"
                    }`}
                  >
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleOwned(issue.id)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                          isOwned
                            ? "bg-[#2a6f4e] text-[#fffdf8] border-[#26221d]"
                            : "bg-[#fffdf8] text-[#3a352e] border-[#c4b7a3] hover:border-[#26221d]"
                        }`}
                      >
                        {isOwned ? (
                          <CheckSquare className="h-3.5 w-3.5" />
                        ) : (
                          <Square className="h-3.5 w-3.5" />
                        )}
                        <span>{isOwned ? "Το έχω" : "Προσθήκη"}</span>
                      </button>
                    </td>

                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleWishlist(issue.id)}
                        aria-label={`Wishlist ${issue.seriesTitle} #${issue.issue_number}`}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                          isWish
                            ? "bg-[#c83e2b] text-[#fffdf8] border-[#26221d]"
                            : "bg-[#fffdf8] text-[#5c554b] border-[#d7cbb8] hover:border-[#c83e2b]"
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${
                            isWish ? "fill-current" : ""
                          }`}
                        />
                        <span className="hidden sm:inline">
                          {isWish ? "Ναι" : "Όχι"}
                        </span>
                      </button>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-retro text-xs font-extrabold text-[#c83e2b]">
                          {issue.seriesTitle} #{issue.issue_number}
                        </span>
                        {isVerified && (
                          <span
                            title="Επιβεβαιωμένο με φωτογραφία"
                            className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#2a6f4e]"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-[#1b1917] line-clamp-1">
                        {issue.title}
                      </p>
                    </td>

                    <td className="py-3 px-4 font-mono-retro text-xs font-bold text-[#5c554b]">
                      {issue.release_year}
                    </td>

                    <td className="py-3 px-4">
                      <RarityBadge rarity={issue.rarity} />
                    </td>

                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/issue/${issue.id}`}
                        className="text-xs font-bold text-[#1e4e79] hover:text-[#c83e2b] underline underline-offset-2"
                      >
                        Άνοιγμα
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
