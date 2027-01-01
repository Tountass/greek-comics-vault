import Link from "next/link";
import {
  ArrowRight,
  BookMarked,
  Calendar,
  Library,
  MessageSquare,
  Sparkles,
  Users,
} from "lucide-react";
import {
  fetchAllSeriesWithCounts,
  fetchRecentIssues,
} from "@/lib/supabase/queries";
import { ComicCoverPlaceholder } from "@/components/ComicCoverPlaceholder";
import { RarityBadge } from "@/components/RarityBadge";
import { AdSlot } from "@/components/AdSlot";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [seriesList, recentIssues] = await Promise.all([
    fetchAllSeriesWithCounts(),
    fetchRecentIssues(6),
  ]);

  const totalIssues = seriesList.reduce(
    (acc, s) => acc + (s.issueCount ?? 0),
    0
  );

  return (
    <div className="space-y-14">
      {/* Hero Section */}
      <section className="retro-card rounded-xl overflow-hidden bg-[#fffdf8]">
        <div className="relative p-6 sm:p-10 lg:p-12">
          <div className="absolute top-0 right-0 w-48 h-48 halftone-overlay opacity-35 pointer-events-none rounded-bl-full" />

          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#26221d] bg-[#f7e7be] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#1b1917] mb-5">
              <Sparkles className="h-3.5 w-3.5 text-[#c83e2b]" />
              <span>Ελληνική Κοινότητα &amp; Κατάλογος Κόμικς • Live Supabase</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#1b1917] leading-[1.15]">
              Το ψηφιακό αρχείο για τα{" "}
              <span className="text-[#c83e2b] underline decoration-[#d99b26] decoration-4 underline-offset-4">
                παλιά ελληνικά κόμικς
              </span>
              .
            </h1>

            <p className="mt-5 text-base sm:text-lg text-[#4d463e] leading-relaxed max-w-2xl">
              Ανακάλυψε, κατέγραψε και μοιράσου κλασικά τεύχη που σημάδεψαν τα
              ελληνικά περίπτερα — από το <strong>Μίκυ Μάους</strong> του
              Τερζόπουλου μέχρι τον <strong>Μπλεκ</strong> και τον{" "}
              <strong>Ζαγκόρ</strong> του Ανεμοδουρά.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/catalog"
                className="inline-flex items-center gap-2 rounded-md bg-[#c83e2b] hover:bg-[#b13322] text-[#fffdf8] font-bold text-sm sm:text-base px-5 py-3 border-2 border-[#26221d] shadow-[3px_3px_0px_#26221d] active:translate-y-0.5 active:shadow-none transition-all"
              >
                <Library className="h-4 w-4" />
                <span>Εξερεύνηση Καταλόγου</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/chat"
                className="inline-flex items-center gap-2 rounded-md bg-[#faf6ee] hover:bg-[#f0e6d2] text-[#1b1917] font-bold text-sm sm:text-base px-5 py-3 border-2 border-[#26221d] shadow-[3px_3px_0px_#26221d] active:translate-y-0.5 active:shadow-none transition-all"
              >
                <MessageSquare className="h-4 w-4 text-[#1e4e79]" />
                <span>Κανάλια Κοινότητας</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Stats Strip */}
        <div className="border-t-2 border-[#26221d] bg-[#f4ecdc] px-6 sm:px-10 py-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-[#fffdf8] border border-[#26221d]">
              <BookMarked className="h-4 w-4 text-[#c83e2b]" />
            </div>
            <div>
              <p className="font-mono-retro font-bold text-[#1b1917]">
                {seriesList.length} Θρυλικές Σειρές
              </p>
              <p className="text-xs text-[#5c554b]">
                {seriesList.map((s) => s.title).join(", ") || "Φόρτωση σειρών"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-[#fffdf8] border border-[#26221d]">
              <Calendar className="h-4 w-4 text-[#1e4e79]" />
            </div>
            <div>
              <p className="font-mono-retro font-bold text-[#1b1917]">
                {totalIssues} Καταχωρημένα Τεύχη
              </p>
              <p className="text-xs text-[#5c554b]">
                Ζωντανά από Supabase Postgres
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-[#fffdf8] border border-[#26221d]">
              <Users className="h-4 w-4 text-[#2a6f4e]" />
            </div>
            <div>
              <p className="font-mono-retro font-bold text-[#1b1917]">
                Συλλεκτική Κοινότητα
              </p>
              <p className="text-xs text-[#5c554b]">
                Λογαριασμοί, Συλλογή &amp; Wishlist
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Series Section */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-mono-retro uppercase tracking-widest text-[#c83e2b] font-bold">
              Κλασικά Περίπτερα
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1b1917]">
              Δημοφιλείς Σειρές Κόμικς
            </h2>
          </div>
          <Link
            href="/catalog"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1e4e79] hover:text-[#c83e2b] transition-colors"
          >
            <span>Όλος ο κατάλογος</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {seriesList.map((series) => (
            <Link
              key={series.id}
              href={`/series/${series.slug}`}
              className="retro-card retro-card-hover rounded-lg overflow-hidden flex flex-col group"
            >
              {/* Colored Masthead Header */}
              <div
                className="p-5 border-b-2 border-[#26221d] text-[#fffdf8] relative overflow-hidden"
                style={{ backgroundColor: series.accentColor }}
              >
                <div className="absolute inset-0 halftone-overlay opacity-25 pointer-events-none" />
                <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
                  <span className="font-mono-retro text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-xs bg-[#1b1917]/80 text-[#faf6ee]">
                    {series.badgeLabel}
                  </span>
                  <span className="font-mono-retro text-xs font-bold bg-[#fffdf8]/20 px-2 py-0.5 rounded-xs">
                    {series.start_year}–{series.end_year ?? "Σήμερα"}
                  </span>
                </div>
                <h3 className="relative z-10 font-display text-2xl font-extrabold tracking-tight">
                  {series.title}
                </h3>
                <p className="relative z-10 text-xs text-[#fffdf8]/90 mt-0.5">
                  {series.publisher}
                </p>
              </div>

              {/* Body */}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4 bg-[#fffdf8]">
                <p className="text-sm text-[#4d463e] leading-relaxed line-clamp-3">
                  {series.description}
                </p>

                <div className="pt-3 border-t border-[#e5dac6] flex items-center justify-between text-xs font-bold">
                  <span className="font-mono-retro text-[#5c554b]">
                    {series.issueCount ?? 0} τεύχη στον κατάλογο
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#c83e2b] group-hover:translate-x-0.5 transition-transform">
                    <span>Προβολή σειράς</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Discreet Ad Slot (outside forms/chat) */}
      <AdSlot slotId="home-mid-banner" />

      {/* Recent Additions Section */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-mono-retro uppercase tracking-widest text-[#1e4e79] font-bold">
              Νέες Καταχωρήσεις
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1b1917]">
              Πρόσφατες Προσθήκες
            </h2>
          </div>
          <Link
            href="/catalog"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1e4e79] hover:text-[#c83e2b] transition-colors"
          >
            <span>Αναζήτηση όλων των τευχών</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-5">
          {recentIssues.map((issue) => (
            <Link
              key={issue.id}
              href={`/issue/${issue.id}`}
              className="group flex flex-col gap-2.5 focus:outline-none"
            >
              <div className="transition-transform duration-150 group-hover:-translate-y-1">
                <ComicCoverPlaceholder issue={issue} size="sm" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#c83e2b] truncate">
                    {issue.seriesTitle}
                  </span>
                  <span className="font-mono-retro text-[11px] font-bold text-[#5c554b]">
                    {issue.release_year}
                  </span>
                </div>
                <p className="text-xs font-bold text-[#1b1917] leading-snug line-clamp-2 group-hover:text-[#1e4e79] transition-colors">
                  #{issue.issue_number} — {issue.title}
                </p>
                <div className="pt-0.5">
                  <RarityBadge rarity={issue.rarity} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
