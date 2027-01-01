"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  BookMarked,
  Camera,
  CheckCircle2,
  CheckSquare,
  Clock,
  ExternalLink,
  Heart,
  Library,
  Loader2,
  Repeat,
  ShieldCheck,
  Trash2,
  Trophy,
  User,
} from "lucide-react";
import {
  BadgeKey,
  CONDITION_OPTIONS,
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

type ProfileTab = "collection" | "wishlist" | "trade";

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
}: ProfileDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ProfileTab>("collection");
  const [collectionItems, setCollectionItems] = useState(initialCollection);
  const [wishlistItems, setWishlistItems] = useState(initialWishlist);
  const [busyId, setBusyId] = useState<string | null>(null);

  const tradeItems = collectionItems.filter((item) => item.record.for_trade);
  const verifiedCount = collectionItems.filter(
    (item) => item.record.verification_status === "verified"
  ).length;
  const pendingCount = collectionItems.filter(
    (item) => item.record.verification_status === "pending"
  ).length;

  const overallPercent =
    totalCatalogIssues > 0
      ? Math.round((collectionItems.length / totalCatalogIssues) * 100)
      : 0;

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
    emptyTitle: string,
    emptyText: string
  ) => {
    if (items.length === 0) {
      return (
        <div className="retro-panel rounded-xl p-10 text-center space-y-3 bg-[#fffdf8]">
          <p className="font-display text-lg font-extrabold text-[#1b1917]">
            {emptyTitle}
          </p>
          <p className="text-sm text-[#5c554b] max-w-md mx-auto">{emptyText}</p>
          <div className="pt-2">
            <Link
              href="/catalog"
              className="inline-flex items-center gap-2 rounded-md bg-[#c83e2b] hover:bg-[#b13322] text-[#fffdf8] font-bold text-xs px-4 py-2.5 border-2 border-[#26221d]"
            >
              <Library className="h-3.5 w-3.5" />
              <span>Εξερεύνηση Καταλόγου</span>
            </Link>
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
                    <span className="inline-flex items-center rounded-full border border-[#26221d] bg-[#faf6ee] px-2.5 py-0.5 text-[11px] font-bold text-[#1b1917]">
                      {condMeta?.label ?? item.record.condition}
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
                / {totalCatalogIssues}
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
                  {item.ownedCount} / {item.totalIssues} τεύχη
                </span>
                <span>{item.verifiedCount} επιβεβαιωμένα</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Tabs Navigation */}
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

        {/* Tab Panel Content */}
        {activeTab === "collection" &&
          renderCollectionGrid(
            collectionItems,
            "Η συλλογή σου είναι ακόμα άδεια",
            "Περιηγήσου στον Κατάλογο, άνοιξε όποιο τεύχος διαθέτεις και πάτα «Το έχω στη συλλογή μου»."
          )}

        {activeTab === "trade" &&
          renderCollectionGrid(
            tradeItems,
            "Δεν έχεις δηλώσει τεύχη προς ανταλλαγή",
            "Μπορείς να επιλέξεις «Διαθέσιμο προς ανταλλαγή» σε οποιοδήποτε τεύχος της συλλογής σου."
          )}

        {activeTab === "wishlist" &&
          (wishlistItems.length === 0 ? (
            <div className="retro-panel rounded-xl p-10 text-center space-y-3 bg-[#fffdf8]">
              <p className="font-display text-lg font-extrabold text-[#1b1917]">
                Το Wishlist σου είναι άδειο
              </p>
              <p className="text-sm text-[#5c554b] max-w-md mx-auto">
                Πρόσθεσε τα σπάνια τεύχη που αναζητάς ώστε να τα έχεις πάντα
                συγκεντρωμένα εδώ.
              </p>
              <div className="pt-2">
                <Link
                  href="/catalog"
                  className="inline-flex items-center gap-2 rounded-md bg-[#c83e2b] hover:bg-[#b13322] text-[#fffdf8] font-bold text-xs px-4 py-2.5 border-2 border-[#26221d]"
                >
                  <Library className="h-3.5 w-3.5" />
                  <span>Αναζήτηση στον Κατάλογο</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
              {wishlistItems.map((entry) => (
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
                        <RarityBadge rarity={entry.issue.rarity} />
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
