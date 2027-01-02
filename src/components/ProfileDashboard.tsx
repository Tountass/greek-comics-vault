"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpDown,
  Award,
  BookMarked,
  Camera,
  CheckCircle2,
  CheckSquare,
  Clock,
  ExternalLink,
  Filter,
  Heart,
  Library,
  Loader2,
  Repeat,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Trophy,
  User,
} from "lucide-react";
import {
  BadgeKey,
  CONDITION_OPTIONS,
  IssueItem,
  ProfileCollectionItem,
  ProfileWishlistItem,
  SeriesProgressItem,
  VERIFICATION_LABELS,
  VerificationStatus,
} from "@/types/comics";
import { ALL_BADGE_KEYS, BADGE_DEFINITIONS } from "@/lib/badges";
import { BadgePill } from "@/components/BadgePill";
import { ComicCoverPlaceholder } from "@/components/ComicCoverPlaceholder";
import { RarityBadge } from "@/components/RarityBadge";
import { createClient } from "@/lib/supabase/client";

export type ProfileTab = "collection" | "wishlist" | "trade";

export type ProfileSortOption =
  | "date_desc"
  | "date_asc"
  | "issue_asc"
  | "issue_desc"
  | "rarity_desc"
  | "rarity_asc";

interface ProfileDashboardProps {
  username: string;
  email: string | null;
  role: string;
  points: number;
  badges: BadgeKey[];
  memberSince: string;
  initialCollection: ProfileCollectionItem[];
  initialWishlist: ProfileWishlistItem[];
  seriesProgress: SeriesProgressItem[];
  totalCatalogIssues: number;
  initialTab?: ProfileTab;
  initialSeries?: string;
  initialSort?: ProfileSortOption;
  initialQuery?: string;
}

function getVerificationStyle(status: VerificationStatus): string {
  switch (status) {
    case "verified":
      return "bg-[#e3f2ea] text-[#1e5c3e] border-[#96cca9]";
    case "pending":
      return "bg-[#fbe9d0] text-[#9b4d08] border-[#dfa75d]";
    default:
      return "bg-[#e2edf6] text-[#1e4e79] border-[#9bb8d3]";
  }
}

/**
 * Deterministic comparator with safe null handling and tie-breakers.
 * Missing numeric values always sort cleanly at the end rather than causing NaN/flicker.
 */
function compareWithSort(
  a: { issue: IssueItem; addedAt: string | null },
  b: { issue: IssueItem; addedAt: string | null },
  sort: ProfileSortOption
): number {
  const safeNumAsc = (v: number | null | undefined) =>
    typeof v === "number" && Number.isFinite(v) ? v : Number.MAX_SAFE_INTEGER;
  const safeNumDesc = (v: number | null | undefined) =>
    typeof v === "number" && Number.isFinite(v) ? v : -1;
  const safeDateMs = (iso: string | null | undefined) => {
    if (!iso) return 0;
    const ms = Date.parse(iso);
    return Number.isFinite(ms) ? ms : 0;
  };

  const tieBreak = () => {
    const seriesCmp = (a.issue.seriesTitle ?? "").localeCompare(
      b.issue.seriesTitle ?? "",
      "el"
    );
    if (seriesCmp !== 0) return seriesCmp;
    const numCmp =
      safeNumAsc(a.issue.issue_number) - safeNumAsc(b.issue.issue_number);
    if (numCmp !== 0) return numCmp;
    const titleCmp = (a.issue.title ?? "").localeCompare(
      b.issue.title ?? "",
      "el"
    );
    if (titleCmp !== 0) return titleCmp;
    return a.issue.id.localeCompare(b.issue.id);
  };

  switch (sort) {
    case "issue_asc": {
      const diff =
        safeNumAsc(a.issue.issue_number) - safeNumAsc(b.issue.issue_number);
      return diff !== 0 ? diff : tieBreak();
    }
    case "issue_desc": {
      const diff =
        safeNumDesc(b.issue.issue_number) - safeNumDesc(a.issue.issue_number);
      return diff !== 0 ? diff : tieBreak();
    }
    case "rarity_desc": {
      const diff =
        safeNumDesc(b.issue.rarity_weight) - safeNumDesc(a.issue.rarity_weight);
      return diff !== 0 ? diff : tieBreak();
    }
    case "rarity_asc": {
      const diff =
        safeNumAsc(a.issue.rarity_weight) - safeNumAsc(b.issue.rarity_weight);
      return diff !== 0 ? diff : tieBreak();
    }
    case "date_asc": {
      const diff = safeDateMs(a.addedAt) - safeDateMs(b.addedAt);
      return diff !== 0 ? diff : tieBreak();
    }
    case "date_desc":
    default: {
      const diff = safeDateMs(b.addedAt) - safeDateMs(a.addedAt);
      return diff !== 0 ? diff : tieBreak();
    }
  }
}

function matchesProfileSearch(issue: IssueItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const numClean = q.replace(/^#/, "");
  return (
    issue.title.toLowerCase().includes(q) ||
    issue.seriesTitle.toLowerCase().includes(q) ||
    String(issue.issue_number).includes(numClean) ||
    `#${issue.issue_number}`.includes(q) ||
    String(issue.release_year).includes(q)
  );
}

export function ProfileDashboard({
  username,
  email,
  role,
  points,
  badges,
  memberSince,
  initialCollection,
  initialWishlist,
  seriesProgress,
  totalCatalogIssues,
  initialTab = "collection",
  initialSeries = "all",
  initialSort = "date_desc",
  initialQuery = "",
}: ProfileDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);
  const [selectedSeries, setSelectedSeries] = useState<string>(initialSeries);
  const [sortBy, setSortBy] = useState<ProfileSortOption>(initialSort);
  const [searchQuery, setSearchQuery] = useState<string>(initialQuery);

  const [collectionItems, setCollectionItems] = useState(initialCollection);
  const [wishlistItems, setWishlistItems] = useState(initialWishlist);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Sync filter/sort/tab state cleanly to URL query without triggering server reload
  useEffect(() => {
    const sp = new URLSearchParams();
    if (activeTab !== "collection") sp.set("tab", activeTab);
    if (selectedSeries !== "all") sp.set("series", selectedSeries);
    if (sortBy !== "date_desc") sp.set("sort", sortBy);
    if (searchQuery.trim()) sp.set("q", searchQuery.trim());

    const qs = sp.toString();
    const nextUrl = qs ? `/profile?${qs}` : "/profile";
    window.history.replaceState(null, "", nextUrl);
  }, [activeTab, selectedSeries, sortBy, searchQuery]);

  const tradeItems = useMemo(
    () => collectionItems.filter((item) => item.record.for_trade),
    [collectionItems]
  );
  const verifiedCount = useMemo(
    () =>
      collectionItems.filter(
        (item) => item.record.verification_status === "verified"
      ).length,
    [collectionItems]
  );
  const pendingCount = useMemo(
    () =>
      collectionItems.filter(
        (item) => item.record.verification_status === "pending"
      ).length,
    [collectionItems]
  );

  const overallPercent =
    totalCatalogIssues > 0
      ? Math.round((collectionItems.length / totalCatalogIssues) * 100)
      : 0;

  // Compute series counts for the currently active tab
  const activeTabSeriesCounts = useMemo(() => {
    const map = new Map<string, number>();
    const list =
      activeTab === "collection"
        ? collectionItems.map((i) => i.issue.seriesSlug)
        : activeTab === "trade"
        ? tradeItems.map((i) => i.issue.seriesSlug)
        : wishlistItems.map((i) => i.issue.seriesSlug);

    for (const slug of list) {
      map.set(slug, (map.get(slug) ?? 0) + 1);
    }
    return map;
  }, [activeTab, collectionItems, tradeItems, wishlistItems]);

  const filteredCollection = useMemo(() => {
    const filtered = collectionItems.filter((item) => {
      if (selectedSeries !== "all" && item.issue.seriesSlug !== selectedSeries)
        return false;
      return matchesProfileSearch(item.issue, searchQuery);
    });
    return [...filtered].sort((a, b) =>
      compareWithSort(
        { issue: a.issue, addedAt: a.record.created_at },
        { issue: b.issue, addedAt: b.record.created_at },
        sortBy
      )
    );
  }, [collectionItems, selectedSeries, searchQuery, sortBy]);

  const filteredTrade = useMemo(() => {
    const filtered = tradeItems.filter((item) => {
      if (selectedSeries !== "all" && item.issue.seriesSlug !== selectedSeries)
        return false;
      return matchesProfileSearch(item.issue, searchQuery);
    });
    return [...filtered].sort((a, b) =>
      compareWithSort(
        { issue: a.issue, addedAt: a.record.created_at },
        { issue: b.issue, addedAt: b.record.created_at },
        sortBy
      )
    );
  }, [tradeItems, selectedSeries, searchQuery, sortBy]);

  const filteredWishlist = useMemo(() => {
    const filtered = wishlistItems.filter((entry) => {
      if (selectedSeries !== "all" && entry.issue.seriesSlug !== selectedSeries)
        return false;
      return matchesProfileSearch(entry.issue, searchQuery);
    });
    return [...filtered].sort((a, b) =>
      compareWithSort(
        { issue: a.issue, addedAt: a.created_at },
        { issue: b.issue, addedAt: b.created_at },
        sortBy
      )
    );
  }, [wishlistItems, selectedSeries, searchQuery, sortBy]);

  const hasListFilters =
    selectedSeries !== "all" ||
    searchQuery.trim() !== "" ||
    sortBy !== "date_desc";

  const resetListFilters = () => {
    setSelectedSeries("all");
    setSearchQuery("");
    setSortBy("date_desc");
  };

  const handleRemoveWishlist = async (wishlistId: string) => {
    setBusyId(wishlistId);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("wishlists")
        .delete()
        .eq("id", wishlistId);
      if (!error) {
        setWishlistItems((prev) => prev.filter((w) => w.id !== wishlistId));
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleTrade = async (item: ProfileCollectionItem) => {
    setBusyId(item.record.id);
    try {
      const supabase = createClient();
      const nextTrade = !item.record.for_trade;
      const { error } = await supabase
        .from("user_collections")
        .update({ for_trade: nextTrade })
        .eq("id", item.record.id);

      if (!error) {
        setCollectionItems((prev) =>
          prev.map((entry) =>
            entry.record.id === item.record.id
              ? {
                  ...entry,
                  record: { ...entry.record, for_trade: nextTrade },
                }
              : entry
          )
        );
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  const renderCollectionGrid = (
    items: ProfileCollectionItem[],
    totalUnfilteredCount: number,
    emptyTitle: string,
    emptyText: string
  ) => {
    if (items.length === 0) {
      const isFilteredEmpty = totalUnfilteredCount > 0 && hasListFilters;
      return (
        <div className="retro-panel rounded-xl p-10 text-center space-y-3 bg-[#fffdf8]">
          <p className="font-display text-lg font-extrabold text-[#1b1917]">
            {isFilteredEmpty ? "Δεν βρέθηκαν τεύχη με αυτά τα φίλτρα" : emptyTitle}
          </p>
          <p className="text-sm text-[#5c554b] max-w-md mx-auto">
            {isFilteredEmpty
              ? "Δοκίμασε διαφορετική σειρά ή καθάρισε την αναζήτηση."
              : emptyText}
          </p>
          <div className="pt-2">
            {isFilteredEmpty ? (
              <button
                type="button"
                onClick={resetListFilters}
                className="inline-flex items-center gap-2 rounded-md bg-[#26221d] text-[#faf6ee] font-bold text-xs px-4 py-2.5 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Καθαρισμός φίλτρων</span>
              </button>
            ) : (
              <Link
                href="/catalog"
                className="inline-flex items-center gap-2 rounded-md bg-[#c83e2b] hover:bg-[#b13322] text-[#fffdf8] font-bold text-xs px-4 py-2.5 border-2 border-[#26221d]"
              >
                <Library className="h-3.5 w-3.5" />
                <span>Εξερεύνηση Καταλόγου</span>
              </Link>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item) => {
          const condMeta = CONDITION_OPTIONS.find(
            (c) => c.value === item.record.condition
          );
          const status = item.record.verification_status;

          return (
            <div
              key={item.record.id}
              className="retro-panel rounded-xl p-4 bg-[#fffdf8] flex gap-4 hover:border-[#26221d] transition-colors"
            >
              <Link
                href={`/issue/${item.issue.id}`}
                className="w-24 shrink-0 block"
              >
                <ComicCoverPlaceholder issue={item.issue} size="sm" />
              </Link>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <Link
                      href={`/series/${item.issue.seriesSlug}`}
                      className="text-[11px] font-bold uppercase tracking-wider text-[#c83e2b] hover:underline"
                    >
                      {item.issue.seriesTitle}
                    </Link>
                    <span className="font-mono-retro text-xs font-bold text-[#5c554b]">
                      #{item.issue.issue_number} • {item.issue.release_year}
                    </span>
                  </div>

                  <Link
                    href={`/issue/${item.issue.id}`}
                    className="font-display text-base font-extrabold text-[#1b1917] hover:text-[#1e4e79] line-clamp-1 block"
                  >
                    {item.issue.title}
                  </Link>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <RarityBadge
                      rarity={item.issue.rarity}
                      confidence={item.issue.rarity_confidence}
                      note={item.issue.rarity_note}
                    />

                    <span className="inline-flex items-center rounded-full border border-[#26221d] bg-[#faf6ee] px-2.5 py-0.5 text-[11px] font-bold text-[#1b1917]">
                      {condMeta?.short ?? item.record.condition}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getVerificationStyle(
                        status
                      )}`}
                    >
                      {status === "pending" ? (
                        <Clock className="h-3 w-3" />
                      ) : (
                        <ShieldCheck className="h-3 w-3" />
                      )}
                      <span>{VERIFICATION_LABELS[status]}</span>
                    </span>

                    {item.record.for_trade && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#9bb8d3] bg-[#e2edf6] px-2.5 py-0.5 text-[11px] font-bold text-[#1e4e79]">
                        <Repeat className="h-3 w-3" />
                        <span>Προς ανταλλαγή</span>
                      </span>
                    )}
                  </div>

                  {item.record.notes && (
                    <p className="text-xs text-[#5c554b] italic line-clamp-2 pt-0.5">
                      «{item.record.notes}»
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-[#efe6d6] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {item.record.photo_url && (
                      <a
                        href={item.record.photo_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2a6f4e] hover:underline"
                      >
                        <Camera className="h-3 w-3" />
                        <span>Φωτογραφία</span>
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={busyId === item.record.id}
                      onClick={() => void handleToggleTrade(item)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5c554b] hover:text-[#1b1917] cursor-pointer disabled:opacity-50"
                    >
                      {busyId === item.record.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Repeat className="h-3 w-3" />
                      )}
                      <span>
                        {item.record.for_trade
                          ? "Απόσυρση ανταλλαγής"
                          : "Δήλωση προς ανταλλαγή"}
                      </span>
                    </button>
                  </div>

                  <Link
                    href={`/issue/${item.issue.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#1e4e79] hover:text-[#c83e2b]"
                  >
                    <span>Επεξεργασία</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* Profile Hero Header */}
      <section className="retro-card rounded-xl overflow-hidden bg-[#fffdf8]">
        <div className="bg-[#26221d] text-[#faf6ee] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-[#d99b26] text-[#1b1917] border-2 border-[#faf6ee] shrink-0">
              <User className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
                  {username}
                </h1>
                <span className="font-mono-retro text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#c83e2b] text-[#fffdf8]">
                  {role}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#d7cbb8] mt-0.5">
                {email ? `${email} • ` : ""}Μέλος από {memberSince}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/checklist"
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#2a6f4e] hover:bg-[#225b40] text-[#fffdf8] font-bold text-xs sm:text-sm px-3.5 py-2.5 border-2 border-[#faf6ee]/40"
            >
              <CheckSquare className="h-4 w-4" />
              <span>Μαζική Συμπλήρωση</span>
            </Link>
            <Link
              href={`/collector/${encodeURIComponent(username)}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#d99b26] hover:bg-[#c98d1d] text-[#1b1917] font-bold text-xs sm:text-sm px-3.5 py-2.5 border-2 border-[#26221d]"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Δημόσιο Προφίλ</span>
            </Link>
            <Link
              href="/catalog"
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#faf6ee] hover:bg-[#ede3d0] text-[#1b1917] font-bold text-xs sm:text-sm px-4 py-2.5 border-2 border-[#26221d]"
            >
              <Library className="h-4 w-4 text-[#c83e2b]" />
              <span>Κατάλογος</span>
            </Link>
          </div>
        </div>

        {/* Summary Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[#e5dac6] bg-[#fffdf8]">
          <div className="p-5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#5c554b] flex items-center gap-1.5">
              <BookMarked className="h-3.5 w-3.5 text-[#c83e2b]" />
              <span>Σύνολο Τευχών</span>
            </p>
            <p className="font-mono-retro text-2xl font-extrabold text-[#1b1917]">
              {collectionItems.length}
              <span className="text-sm font-bold text-[#7c7366]">
                {" "}
                / {totalCatalogIssues.toLocaleString("el-GR")}
              </span>
            </p>
            <p className="text-xs text-[#5c554b]">
              {overallPercent}% του καταλόγου
            </p>
          </div>

          <div className="p-5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#5c554b] flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2a6f4e]" />
              <span>Επιβεβαιωμένα</span>
            </p>
            <p className="font-mono-retro text-2xl font-extrabold text-[#2a6f4e]">
              {verifiedCount}
            </p>
            <p className="text-xs text-[#5c554b]">
              {pendingCount > 0
                ? `${pendingCount} σε έλεγχο φωτογραφίας`
                : "Ανέβασε φωτό από κάθε τεύχος"}
            </p>
          </div>

          <div className="p-5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#5c554b] flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5 text-[#c83e2b]" />
              <span>Wishlist &amp; Ανταλλαγές</span>
            </p>
            <p className="font-mono-retro text-2xl font-extrabold text-[#1b1917]">
              {wishlistItems.length}
              <span className="text-sm font-bold text-[#1e4e79]">
                {" "}
                • {tradeItems.length} trade
              </span>
            </p>
            <p className="text-xs text-[#5c554b]">
              Ενεργές λίστες συλλέκτη
            </p>
          </div>

          <div className="p-5 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#5c554b] flex items-center gap-1.5">
              <Trophy className="h-3.5 w-3.5 text-[#d99b26]" />
              <span>Πόντοι Συλλέκτη</span>
            </p>
            <p className="font-mono-retro text-2xl font-extrabold text-[#1e4e79]">
              {points.toLocaleString("el-GR")}
            </p>
            <Link
              href="/leaderboard"
              className="text-xs font-bold text-[#c83e2b] hover:underline inline-block"
            >
              Δες το Leaderboard →
            </Link>
          </div>
        </div>
      </section>

      {/* Badges Section */}
      <section className="retro-panel rounded-xl p-5 sm:p-6 bg-[#fffdf8] space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1b1917] flex items-center gap-2">
            <Award className="h-5 w-5 text-[#d99b26]" />
            <span>Τα Badges μου</span>
          </h2>
          <span className="font-mono-retro text-xs font-bold text-[#5c554b]">
            {badges.length} / {ALL_BADGE_KEYS.length} ξεκλειδωμένα
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ALL_BADGE_KEYS.map((key) => {
            const def = BADGE_DEFINITIONS[key];
            const unlocked = badges.includes(key);
            return (
              <div
                key={key}
                className={`rounded-lg border p-3.5 space-y-1.5 ${
                  unlocked
                    ? "bg-[#faf6ee] border-[#26221d]"
                    : "bg-[#faf6ee]/50 border-[#e5dac6] opacity-55"
                }`}
              >
                <BadgePill badgeKey={key} compact />
                <p className="text-[11px] font-semibold text-[#3a352e]">
                  {def.requirement}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Completion Progress Per Series */}
      <section className="retro-panel rounded-xl p-5 sm:p-6 bg-[#fffdf8] space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#1b1917]">
            Ποσοστό Ολοκλήρωσης ανά Σειρά
          </h2>
          <span className="font-mono-retro text-xs font-bold text-[#5c554b]">
            {seriesProgress.length} σειρές
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {seriesProgress.map((item) => (
            <Link
              key={item.series.id}
              href={`/series/${item.series.slug}`}
              className="rounded-lg border border-[#d7cbb8] bg-[#faf6ee] hover:border-[#26221d] p-4 space-y-2.5 transition-colors group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-extrabold text-base text-[#1b1917] group-hover:text-[#c83e2b] transition-colors">
                  {item.series.title}
                </span>
                <span className="font-mono-retro text-sm font-extrabold text-[#1b1917]">
                  {item.percent}%
                </span>
              </div>

              <div className="h-2.5 w-full rounded-full bg-[#e5dac6] overflow-hidden border border-[#26221d]/25">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${item.percent}%`,
                    backgroundColor: item.series.accentColor,
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-[#5c554b]">
                <span className="font-mono-retro font-bold">
                  {item.ownedCount} / {item.totalIssues.toLocaleString("el-GR")}{" "}
                  τεύχη
                </span>
                <span>{item.verifiedCount} επιβεβαιωμένα</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Tabs + Collection Filters & Sorting */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center gap-2 border-b-2 border-[#26221d] pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("collection")}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-bold border-2 transition-all cursor-pointer ${
              activeTab === "collection"
                ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                : "bg-[#fffdf8] text-[#3a352e] border-[#d7cbb8] hover:border-[#26221d]"
            }`}
          >
            <CheckCircle2 className="h-4 w-4 text-[#2a6f4e]" />
            <span>Η Συλλογή μου</span>
            <span className="font-mono-retro text-xs px-1.5 py-0.5 rounded bg-white/15">
              {collectionItems.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("wishlist")}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-bold border-2 transition-all cursor-pointer ${
              activeTab === "wishlist"
                ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                : "bg-[#fffdf8] text-[#3a352e] border-[#d7cbb8] hover:border-[#26221d]"
            }`}
          >
            <Heart className="h-4 w-4 text-[#c83e2b]" />
            <span>Wishlist</span>
            <span className="font-mono-retro text-xs px-1.5 py-0.5 rounded bg-white/15">
              {wishlistItems.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("trade")}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-bold border-2 transition-all cursor-pointer ${
              activeTab === "trade"
                ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                : "bg-[#fffdf8] text-[#3a352e] border-[#d7cbb8] hover:border-[#26221d]"
            }`}
          >
            <Repeat className="h-4 w-4 text-[#d99b26]" />
            <span>Προς Ανταλλαγή</span>
            <span className="font-mono-retro text-xs px-1.5 py-0.5 rounded bg-white/15">
              {tradeItems.length}
            </span>
          </button>
        </div>

        {/* Filter & Sort Bar for User's Collection / Wishlist / Trade */}
        <div className="retro-panel rounded-xl p-4 bg-[#fffdf8] space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            {/* Search inside list */}
            <div className="md:col-span-4 relative">
              <label htmlFor="profile-list-search" className="sr-only">
                Αναζήτηση στη λίστα
              </label>
              <Search className="h-4 w-4 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="profile-list-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Αναζήτηση (#αριθμός, τίτλος, έτος)..."
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-9 pr-3 py-2 text-xs sm:text-sm text-[#1b1917] placeholder:text-[#7c7366] focus:outline-none focus:ring-2 focus:ring-[#c83e2b]"
              />
            </div>

            {/* Series Filter Dropdown */}
            <div className="md:col-span-4 relative">
              <label htmlFor="profile-series-filter" className="sr-only">
                Φίλτρο ανά σειρά
              </label>
              <Filter className="h-3.5 w-3.5 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="profile-series-filter"
                value={selectedSeries}
                onChange={(e) => setSelectedSeries(e.target.value)}
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-8 pr-3 py-2 text-xs sm:text-sm font-semibold text-[#1b1917] cursor-pointer"
              >
                <option value="all">Όλες οι σειρές</option>
                {seriesProgress.map((sp) => {
                  const count = activeTabSeriesCounts.get(sp.series.slug) ?? 0;
                  return (
                    <option key={sp.series.id} value={sp.series.slug}>
                      {sp.series.title} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Sort Select */}
            <div className="md:col-span-4 relative">
              <label htmlFor="profile-sort" className="sr-only">
                Ταξινόμηση συλλογής
              </label>
              <ArrowUpDown className="h-3.5 w-3.5 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="profile-sort"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as ProfileSortOption)
                }
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-8 pr-3 py-2 text-xs sm:text-sm font-semibold text-[#1b1917] cursor-pointer"
              >
                <option value="date_desc">Πρόσφατη καταχώρηση (Νεότερα)</option>
                <option value="date_asc">Ημερομηνία καταχώρησης (Παλαιότερα)</option>
                <option value="issue_asc">Αριθμός τεύχους (# ↑)</option>
                <option value="issue_desc">Αριθμός τεύχους (# ↓)</option>
                <option value="rarity_desc">Σπανιότητα: Πιο Σπάνιο → Κοινό</option>
                <option value="rarity_asc">Σπανιότητα: Κοινό → Πιο Σπάνιο</option>
              </select>
            </div>
          </div>

          {/* Series Chips + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedSeries("all")}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                  selectedSeries === "all"
                    ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                    : "bg-[#faf6ee] text-[#3a352e] border-[#c4b7a3] hover:border-[#26221d]"
                }`}
              >
                Όλες
              </button>
              {seriesProgress.map((sp) => {
                const count = activeTabSeriesCounts.get(sp.series.slug) ?? 0;
                const active = selectedSeries === sp.series.slug;
                return (
                  <button
                    key={sp.series.id}
                    type="button"
                    onClick={() => setSelectedSeries(sp.series.slug)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                      active
                        ? "bg-[#c83e2b] text-[#fffdf8] border-[#26221d]"
                        : "bg-[#faf6ee] text-[#3a352e] border-[#c4b7a3] hover:border-[#26221d]"
                    }`}
                  >
                    {sp.series.title}{" "}
                    <span className="font-mono-retro opacity-80">({count})</span>
                  </button>
                );
              })}
            </div>

            {hasListFilters && (
              <button
                type="button"
                onClick={resetListFilters}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#c83e2b] hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Επαναφορά</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Panel Content */}
        {activeTab === "collection" &&
          renderCollectionGrid(
            filteredCollection,
            collectionItems.length,
            "Η συλλογή σου είναι ακόμα άδεια",
            "Περιηγήσου στον Κατάλογο, άνοιξε όποιο τεύχος διαθέτεις και πάτα «Το έχω στη συλλογή μου»."
          )}

        {activeTab === "trade" &&
          renderCollectionGrid(
            filteredTrade,
            tradeItems.length,
            "Δεν έχεις δηλώσει τεύχη προς ανταλλαγή",
            "Μπορείς να επιλέξεις «Διαθέσιμο προς ανταλλαγή» σε οποιοδήποτε τεύχος της συλλογής σου."
          )}

        {activeTab === "wishlist" &&
          (filteredWishlist.length === 0 ? (
            <div className="retro-panel rounded-xl p-10 text-center space-y-3 bg-[#fffdf8]">
              <p className="font-display text-lg font-extrabold text-[#1b1917]">
                {wishlistItems.length > 0 && hasListFilters
                  ? "Δεν βρέθηκαν τεύχη στο Wishlist με αυτά τα φίλτρα"
                  : "Το Wishlist σου είναι άδειο"}
              </p>
              <p className="text-sm text-[#5c554b] max-w-md mx-auto">
                {wishlistItems.length > 0 && hasListFilters
                  ? "Δοκίμασε διαφορετική σειρά ή καθάρισε τα φίλτρα."
                  : "Πρόσθεσε τα σπάνια τεύχη που αναζητάς ώστε να τα έχεις πάντα συγκεντρωμένα εδώ."}
              </p>
              <div className="pt-2">
                {wishlistItems.length > 0 && hasListFilters ? (
                  <button
                    type="button"
                    onClick={resetListFilters}
                    className="inline-flex items-center gap-2 rounded-md bg-[#26221d] text-[#faf6ee] font-bold text-xs px-4 py-2.5 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Καθαρισμός φίλτρων</span>
                  </button>
                ) : (
                  <Link
                    href="/catalog"
                    className="inline-flex items-center gap-2 rounded-md bg-[#c83e2b] hover:bg-[#b13322] text-[#fffdf8] font-bold text-xs px-4 py-2.5 border-2 border-[#26221d]"
                  >
                    <Library className="h-3.5 w-3.5" />
                    <span>Αναζήτηση στον Κατάλογο</span>
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
              {filteredWishlist.map((entry) => (
                <div
                  key={entry.id}
                  className="retro-panel rounded-lg p-3 bg-[#fffdf8] flex flex-col justify-between gap-3"
                >
                  <Link
                    href={`/issue/${entry.issue.id}`}
                    className="space-y-2.5 group block"
                  >
                    <ComicCoverPlaceholder issue={entry.issue} size="sm" />
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#c83e2b] truncate">
                          {entry.issue.seriesTitle}
                        </span>
                        <span className="font-mono-retro font-bold text-[#5c554b]">
                          {entry.issue.release_year}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#1b1917] line-clamp-2 group-hover:text-[#1e4e79]">
                        #{entry.issue.issue_number}: {entry.issue.title}
                      </p>
                      <div className="pt-0.5">
                        <RarityBadge
                          rarity={entry.issue.rarity}
                          confidence={entry.issue.rarity_confidence}
                          note={entry.issue.rarity_note}
                        />
                      </div>
                    </div>
                  </Link>

                  <div className="pt-2 border-t border-[#efe6d6] flex items-center justify-between gap-2">
                    <Link
                      href={`/issue/${entry.issue.id}`}
                      className="text-[11px] font-bold text-[#1e4e79] hover:underline"
                    >
                      Προβολή
                    </Link>
                    <button
                      type="button"
                      disabled={busyId === entry.id}
                      onClick={() => void handleRemoveWishlist(entry.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9e2216] hover:underline cursor-pointer disabled:opacity-50"
                    >
                      {busyId === entry.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                      <span>Αφαίρεση</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))}
      </section>
    </div>
  );
}
