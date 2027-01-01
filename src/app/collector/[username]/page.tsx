import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Camera,
  ExternalLink,
  MessageSquare,
  Repeat,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { fetchPublicCollectorProfile } from "@/lib/supabase/queries";
import { ALL_BADGE_KEYS, BADGE_DEFINITIONS } from "@/lib/badges";
import { CONDITION_OPTIONS, VERIFICATION_LABELS } from "@/types/comics";
import { BadgePill } from "@/components/BadgePill";
import { ComicCoverPlaceholder } from "@/components/ComicCoverPlaceholder";
import { DisputeButton } from "@/components/DisputeButton";

export const dynamic = "force-dynamic";

interface CollectorPageProps {
  params: Promise<{ username: string }>;
}

export default async function PublicCollectorPage({
  params,
}: CollectorPageProps) {
  const { username } = await params;
  const data = await fetchPublicCollectorProfile(username);

  if (!data) {
    notFound();
  }

  const {
    profile,
    badges,
    seriesStats,
    tradeItems,
    verifiedPhotos,
    currentUserId,
  } = data;

  const displayName = profile.username ?? "Συλλέκτης";
  const initials = displayName.slice(0, 2).toUpperCase();
  const memberSince = new Date(profile.created_at).toLocaleDateString("el-GR", {
    month: "long",
    year: "numeric",
  });
  const totalOwned = seriesStats.reduce((sum, s) => sum + s.ownedCount, 0);
  const totalVerified = seriesStats.reduce(
    (sum, s) => sum + s.verifiedCount,
    0
  );
  const earnedSet = new Set(badges);

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-semibold text-[#5c554b]">
        <Link
          href="/leaderboard"
          className="inline-flex items-center gap-1 hover:text-[#c83e2b] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Επιστροφή στο Leaderboard</span>
        </Link>
        <span>/</span>
        <span className="text-[#1b1917] font-bold">{displayName}</span>
      </nav>

      {/* Public Collector Header */}
      <section className="retro-card rounded-xl overflow-hidden bg-[#fffdf8]">
        <div className="bg-[#26221d] text-[#faf6ee] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatar_url}
                alt={displayName}
                width={64}
                height={64}
                loading="lazy"
                decoding="async"
                className="h-16 w-16 rounded-full object-cover border-2 border-[#faf6ee] shrink-0"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#d99b26] text-[#1b1917] font-mono-retro text-xl font-extrabold border-2 border-[#faf6ee] shrink-0">
                {initials}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
                  {displayName}
                </h1>
                <span className="font-mono-retro text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#c83e2b] text-[#fffdf8]">
                  {profile.role}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#d7cbb8] mt-0.5">
                Δημόσιο προφίλ συλλέκτη • Μέλος από {memberSince}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="rounded-lg bg-[#fffdf8]/10 border border-[#fffdf8]/20 px-4 py-2.5 text-center">
              <p className="text-[10px] uppercase tracking-wider text-[#d7cbb8] font-bold">
                Πόντοι
              </p>
              <p className="font-mono-retro text-xl font-extrabold text-[#d99b26] flex items-center justify-center gap-1">
                <Trophy className="h-4 w-4" />
                {profile.points.toLocaleString("el-GR")}
              </p>
            </div>
            <div className="rounded-lg bg-[#fffdf8]/10 border border-[#fffdf8]/20 px-4 py-2.5 text-center">
              <p className="text-[10px] uppercase tracking-wider text-[#d7cbb8] font-bold">
                Επιβεβαιωμένα
              </p>
              <p className="font-mono-retro text-xl font-extrabold text-[#8de0b2]">
                {totalVerified}
                <span className="text-xs font-normal text-[#d7cbb8]">
                  /{totalOwned}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Earned Badges Bar */}
        <div className="p-5 sm:p-6 bg-[#fffdf8] space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#5c554b] flex items-center gap-1.5">
            <Award className="h-4 w-4 text-[#d99b26]" />
            <span>Badges Συλλέκτη ({badges.length} / {ALL_BADGE_KEYS.length})</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {ALL_BADGE_KEYS.map((key) => {
              const def = BADGE_DEFINITIONS[key];
              const unlocked = earnedSet.has(key);
              return (
                <div
                  key={key}
                  className={`rounded-lg border p-3 space-y-1.5 ${
                    unlocked
                      ? "bg-[#faf6ee] border-[#26221d]"
                      : "bg-[#faf6ee]/50 border-[#e5dac6] opacity-55"
                  }`}
                >
                  <BadgePill badgeKey={key} compact />
                  <p className="text-[11px] text-[#4d463e]">{def.requirement}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Series Progress */}
      <section className="retro-panel rounded-xl p-5 sm:p-6 bg-[#fffdf8] space-y-4">
        <h2 className="font-display text-lg font-extrabold text-[#1b1917]">
          Πληρότητα Σειρών
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {seriesStats.map((st) => (
            <Link
              key={st.seriesId}
              href={`/series/${st.seriesSlug}`}
              className="rounded-lg border border-[#d7cbb8] bg-[#faf6ee] hover:border-[#26221d] p-4 space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between text-sm font-bold text-[#1b1917]">
                <span>{st.seriesTitle}</span>
                <span className="font-mono-retro text-[#1e4e79]">
                  {st.completionPercent}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#e5dac6] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#c83e2b]"
                  style={{ width: `${st.completionPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#5c554b] font-mono-retro">
                <span>
                  {st.ownedCount}/{st.totalSeriesIssues} τεύχη
                </span>
                <span>{st.seriesPoints} pt</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* For Trade Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl font-extrabold text-[#1b1917] flex items-center gap-2">
            <Repeat className="h-5 w-5 text-[#1e4e79]" />
            <span>Διαθέσιμα Προς Ανταλλαγή ({tradeItems.length})</span>
          </h2>
          {tradeItems.length > 0 && (
            <Link
              href="/chat"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1e4e79] hover:text-[#c83e2b]"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Συζήτηση στο #Ανταλλαγές →</span>
            </Link>
          )}
        </div>

        {tradeItems.length === 0 ? (
          <div className="retro-panel rounded-xl p-6 text-sm text-[#5c554b] bg-[#fffdf8]">
            Ο συλλέκτης δεν έχει δηλώσει ακόμα τεύχη προς ανταλλαγή.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tradeItems.map((item) => {
              const cond = CONDITION_OPTIONS.find(
                (c) => c.value === item.condition
              );
              return (
                <div
                  key={item.collection_id}
                  className="retro-panel rounded-xl p-4 bg-[#fffdf8] flex gap-4"
                >
                  <Link
                    href={`/issue/${item.issue.id}`}
                    className="w-20 shrink-0"
                  >
                    <ComicCoverPlaceholder issue={item.issue} size="sm" />
                  </Link>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="text-[11px] font-bold uppercase text-[#c83e2b]">
                      {item.issue.seriesTitle} #{item.issue.issue_number} (
                      {item.issue.release_year})
                    </p>
                    <Link
                      href={`/issue/${item.issue.id}`}
                      className="font-display text-base font-extrabold text-[#1b1917] hover:text-[#1e4e79] line-clamp-1 block"
                    >
                      {item.issue.title}
                    </Link>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <span className="rounded-full border border-[#26221d] bg-[#faf6ee] px-2.5 py-0.5 text-[11px] font-bold text-[#1b1917]">
                        {cond?.label ?? item.condition}
                      </span>
                      <span className="rounded-full border border-[#d7cbb8] bg-[#f2eadb] px-2.5 py-0.5 text-[11px] font-bold text-[#5c554b]">
                        {VERIFICATION_LABELS[item.verification_status]}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Verified Photos Showcase + Condition Disputes */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-extrabold text-[#1b1917] flex items-center gap-2">
          <Camera className="h-5 w-5 text-[#2a6f4e]" />
          <span>Επιβεβαιωμένα Τεύχη με Φωτογραφία ({verifiedPhotos.length})</span>
        </h2>

        {verifiedPhotos.length === 0 ? (
          <div className="retro-panel rounded-xl p-6 text-sm text-[#5c554b] bg-[#fffdf8]">
            Δεν υπάρχουν ακόμα επιβεβαιωμένες φωτογραφίες σε αυτό το προφίλ.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {verifiedPhotos.map((item) => {
              const cond = CONDITION_OPTIONS.find(
                (c) => c.value === item.condition
              );
              return (
                <div
                  key={item.collection_id}
                  className="retro-panel rounded-xl p-4 bg-[#fffdf8] space-y-3"
                >
                  <div className="flex gap-3">
                    <a
                      href={item.photo_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 relative group"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.photo_url}
                        alt={`${item.issue.seriesTitle} #${item.issue.issue_number}`}
                        width={80}
                        height={96}
                        loading="lazy"
                        decoding="async"
                        className="h-24 w-20 object-cover rounded border-2 border-[#26221d] bg-[#f2eadb]"
                      />
                      <span className="absolute bottom-1 right-1 rounded bg-black/70 p-0.5 text-white">
                        <ExternalLink className="h-3 w-3" />
                      </span>
                    </a>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <Link
                        href={`/issue/${item.issue.id}`}
                        className="font-display text-base font-extrabold text-[#1b1917] hover:text-[#1e4e79] line-clamp-1 block"
                      >
                        {item.issue.seriesTitle} #{item.issue.issue_number} —{" "}
                        {item.issue.title}
                      </Link>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#96cca9] bg-[#e3f2ea] px-2.5 py-0.5 text-[11px] font-bold text-[#1e5c3e]">
                          <ShieldCheck className="h-3 w-3" />
                          <span>Επιβεβαιωμένη</span>
                        </span>
                        <span className="rounded-full border border-[#26221d] bg-[#faf6ee] px-2.5 py-0.5 text-[11px] font-bold text-[#1b1917]">
                          {cond?.label ?? item.condition}
                        </span>
                      </div>
                    </div>
                  </div>

                  <DisputeButton
                    collectionItemId={item.collection_id}
                    ownerUserId={profile.id}
                    currentUserId={currentUserId}
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
