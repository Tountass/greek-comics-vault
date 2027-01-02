import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Calendar,
  Info,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import { fetchIssueDetail } from "@/lib/supabase/queries";
import { RARITY_CONFIDENCE_LABELS } from "@/types/comics";
import { ComicCoverPlaceholder } from "@/components/ComicCoverPlaceholder";
import { RarityBadge } from "@/components/RarityBadge";
import { IssueCollectorActions } from "@/components/IssueCollectorActions";
import { CommunityPhotosGallery } from "@/components/CommunityPhotosGallery";

export const dynamic = "force-dynamic";

interface IssuePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: IssuePageProps): Promise<Metadata> {
  const { id } = await params;
  const { issue } = await fetchIssueDetail(id);
  if (!issue) {
    return { title: "Τεύχος δεν βρέθηκε" };
  }
  const title = `${issue.seriesTitle} #${issue.issue_number} (${issue.release_year}) — ${issue.title}`;
  const description = `Πληροφορίες συλλεκτικού τεύχους ${issue.seriesTitle} #${issue.issue_number} από ${issue.publisher} (${issue.release_year}).`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      locale: "el_GR",
    },
  };
}

export default async function IssuePage({ params }: IssuePageProps) {
  const { id } = await params;
  const {
    issue,
    series,
    relatedIssues,
    userCollection,
    inWishlist,
    isAuthenticated,
    currentUserId,
    currentUsername,
    communityPhotos,
  } = await fetchIssueDetail(id);

  if (!issue) {
    notFound();
  }

  return (
    <div className="space-y-12">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#5c554b]">
        <Link
          href="/catalog"
          className="inline-flex items-center gap-1 hover:text-[#c83e2b] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Κατάλογος</span>
        </Link>
        <span>/</span>
        <Link
          href={`/series/${issue.seriesSlug}`}
          className="hover:text-[#c83e2b] transition-colors"
        >
          {issue.seriesTitle}
        </Link>
        <span>/</span>
        <span className="text-[#1b1917] font-bold font-mono-retro">
          Τεύχος #{issue.issue_number}
        </span>
      </nav>

      {/* Main 2-Column Issue Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Cover & Quick Valuation */}
        <div className="lg:col-span-4 space-y-4">
          <div className="max-w-xs mx-auto lg:max-w-none shadow-[6px_6px_0px_#26221d] rounded-sm">
            <ComicCoverPlaceholder issue={issue} size="lg" priority />
          </div>

          <div className="retro-panel rounded-lg p-4 space-y-2.5 max-w-xs mx-auto lg:max-w-none">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#5c554b]">
                Σπανιότητα
              </span>
              <RarityBadge
                rarity={issue.rarity}
                confidence={issue.rarity_confidence}
                note={issue.rarity_note}
              />
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#ece2d0] pt-2.5">
              <span className="text-xs font-bold text-[#5c554b]">
                Εγκυρότητα
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                  RARITY_CONFIDENCE_LABELS[issue.rarity_confidence].style
                }`}
              >
                {issue.rarity_confidence === "verified" ? (
                  <ShieldCheck className="h-3 w-3 shrink-0" />
                ) : (
                  <Info className="h-3 w-3 shrink-0" />
                )}
                <span>
                  {RARITY_CONFIDENCE_LABELS[issue.rarity_confidence].label}
                </span>
              </span>
            </div>

            {issue.rarity_note && (
              <p className="text-[11px] text-[#4d463e] leading-relaxed bg-[#faf6ee] border border-[#e5dac6] rounded p-2">
                {issue.rarity_note}
              </p>
            )}

            <div className="flex items-center justify-between border-t border-[#ece2d0] pt-2.5">
              <span className="text-xs font-bold text-[#5c554b]">
                Πόντοι με Επιβεβαίωση
              </span>
              <span className="font-mono-retro text-xs font-extrabold text-[#1e4e79]">
                +{issue.rarity_weight * 10} έως +{issue.rarity_weight * 10 + 5} pt
              </span>
            </div>

            <div className="border-t border-[#ece2d0] pt-2.5 text-right">
              <Link
                href={`/submit?type=rarity&series=${encodeURIComponent(
                  issue.seriesSlug
                )}&issue=${issue.issue_number}`}
                className="text-[11px] font-bold text-[#1e4e79] hover:text-[#c83e2b] underline underline-offset-2"
              >
                Πρότεινε διόρθωση σπανιότητας →
              </Link>
            </div>
          </div>
        </div>

        {/* Right: Metadata + Collector Actions */}
        <div className="lg:col-span-8 space-y-6">
          {/* Header Info */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/series/${issue.seriesSlug}`}
                className="font-mono-retro text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-xs text-[#fffdf8] hover:opacity-90 transition-opacity"
                style={{
                  backgroundColor: series?.accentColor ?? "#c83e2b",
                }}
              >
                {issue.seriesTitle}
              </Link>
              <span className="font-mono-retro text-xs font-bold px-2.5 py-1 rounded-xs border border-[#26221d] bg-[#fffdf8] text-[#1b1917]">
                Τεύχος #{issue.issue_number}
              </span>
              <span className="font-mono-retro text-xs font-bold text-[#5c554b]">
                {issue.release_year}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1b1917] leading-tight">
              {issue.title}
            </h1>

            {series?.description && (
              <p className="text-sm sm:text-base text-[#3a352e] leading-relaxed">
                {series.description}
              </p>
            )}
          </div>

          {/* Interactive Collector Actions (Hybrid Verification + Live Supabase) */}
          <IssueCollectorActions
            issueId={issue.id}
            issueLabel={`${issue.seriesTitle} #${issue.issue_number}`}
            rarityWeight={issue.rarity_weight}
            isAuthenticated={isAuthenticated}
            username={currentUsername}
            initialCollection={userCollection}
            initialInWishlist={inWishlist}
          />

          {/* Metadata Specs Grid */}
          <div className="retro-panel rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-extrabold text-[#1b1917] flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-[#1e4e79]" />
              <span>Στοιχεία Έκδοσης</span>
            </h2>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-lg bg-[#faf6ee] border border-[#e5dac6] p-3">
                <dt className="text-[11px] font-bold uppercase text-[#5c554b] flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>Εκδότης</span>
                </dt>
                <dd className="mt-1 font-bold text-[#1b1917]">
                  {issue.publisher}
                </dd>
              </div>

              <div className="rounded-lg bg-[#faf6ee] border border-[#e5dac6] p-3">
                <dt className="text-[11px] font-bold uppercase text-[#5c554b] flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Έτος Κυκλοφορίας</span>
                </dt>
                <dd className="mt-1 font-mono-retro font-bold text-[#1b1917]">
                  {issue.release_year}
                </dd>
              </div>

              <div className="rounded-lg bg-[#faf6ee] border border-[#e5dac6] p-3">
                <dt className="text-[11px] font-bold uppercase text-[#5c554b] flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5" />
                  <span>Έκδοση / Στοιχεία</span>
                </dt>
                <dd className="mt-1 font-bold text-[#c83e2b]">
                  {issue.edition ?? "Κλασική Έκδοση"}
                </dd>
              </div>

              <div className="rounded-lg bg-[#faf6ee] border border-[#e5dac6] p-3">
                <dt className="text-[11px] font-bold uppercase text-[#5c554b] flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Βάρος Σπανιότητας</span>
                </dt>
                <dd className="mt-1 font-mono-retro font-bold text-[#1b1917]">
                  {issue.rarity} (Βάρος {issue.rarity_weight})
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Verified Community Photos Gallery + Report */}
      <CommunityPhotosGallery
        photos={communityPhotos}
        currentUserId={currentUserId}
      />

      {/* More Issues from Same Series */}
      {relatedIssues.length > 0 && (
        <section className="space-y-4 pt-4 border-t-2 border-[#dfd4c0]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold text-[#1b1917]">
              Άλλα τεύχη της σειράς {issue.seriesTitle}
            </h2>
            <Link
              href={`/series/${issue.seriesSlug}`}
              className="text-xs font-bold text-[#1e4e79] hover:text-[#c83e2b]"
            >
              Όλα τα τεύχη →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {relatedIssues.map((rel) => (
              <Link
                key={rel.id}
                href={`/issue/${rel.id}`}
                className="retro-panel rounded-lg p-3 hover:border-[#26221d] hover:shadow-[3px_3px_0px_#26221d] transition-all flex items-center gap-3 group"
              >
                <div className="w-16 shrink-0">
                  <ComicCoverPlaceholder issue={rel} size="sm" />
                </div>
                <div className="min-w-0">
                  <p className="font-mono-retro text-xs font-extrabold text-[#c83e2b]">
                    #{rel.issue_number} • {rel.release_year}
                  </p>
                  <p className="text-xs font-bold text-[#1b1917] line-clamp-2 group-hover:text-[#1e4e79] mt-0.5">
                    {rel.title}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
