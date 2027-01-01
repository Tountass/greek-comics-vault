"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Award,
  CheckCircle2,
  Filter,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { LeaderboardCollectorRow, SeriesItem } from "@/types/comics";
import { BadgePill } from "@/components/BadgePill";

interface LeaderboardClientProps {
  collectors: LeaderboardCollectorRow[];
  seriesList: SeriesItem[];
}

export function LeaderboardClient({
  collectors,
  seriesList,
}: LeaderboardClientProps) {
  const [selectedSeriesSlug, setSelectedSeriesSlug] = useState<string>("all");
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(false);

  const selectedSeries = useMemo(
    () => seriesList.find((s) => s.slug === selectedSeriesSlug) ?? null,
    [seriesList, selectedSeriesSlug]
  );

  const rows = useMemo(() => {
    const mapped = collectors.map((c) => {
      if (selectedSeriesSlug === "all") {
        return {
          collector: c,
          displayPoints: c.points,
          displayVerified: c.totalVerified,
          displayTopSeries: c.topSeries,
        };
      }

      const st = c.seriesStats[selectedSeriesSlug];
      return {
        collector: c,
        displayPoints: st?.seriesPoints ?? 0,
        displayVerified: st?.verifiedCount ?? 0,
        displayTopSeries: st
          ? {
              slug: st.seriesSlug,
              title: st.seriesTitle,
              percent: st.completionPercent,
            }
          : null,
      };
    });

    const filtered = verifiedOnly
      ? mapped.filter((item) => item.displayVerified > 0)
      : mapped;

    return filtered.sort((a, b) => {
      if (b.displayPoints !== a.displayPoints) {
        return b.displayPoints - a.displayPoints;
      }
      if (b.displayVerified !== a.displayVerified) {
        return b.displayVerified - a.displayVerified;
      }
      return a.collector.username.localeCompare(b.collector.username, "el");
    });
  }, [collectors, selectedSeriesSlug, verifiedOnly]);

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="retro-card rounded-xl p-4 sm:p-5 bg-[#fffdf8] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5c554b] mr-1">
            <Filter className="h-3.5 w-3.5" />
            <span>Κατάταξη:</span>
          </span>

          <button
            type="button"
            onClick={() => setSelectedSeriesSlug("all")}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border-2 transition-colors cursor-pointer ${
              selectedSeriesSlug === "all"
                ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                : "bg-[#faf6ee] text-[#3a352e] border-[#d7cbb8] hover:border-[#26221d]"
            }`}
          >
            Συνολικό
          </button>

          {seriesList.map((series) => (
            <button
              key={series.id}
              type="button"
              onClick={() => setSelectedSeriesSlug(series.slug)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border-2 transition-colors cursor-pointer ${
                selectedSeriesSlug === series.slug
                  ? "bg-[#c83e2b] text-[#fffdf8] border-[#26221d]"
                  : "bg-[#faf6ee] text-[#3a352e] border-[#d7cbb8] hover:border-[#26221d]"
              }`}
            >
              {series.title}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2.5 text-xs font-bold text-[#1b1917] bg-[#faf6ee] border border-[#d7cbb8] rounded-lg px-3 py-2 cursor-pointer self-start lg:self-auto">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="h-4 w-4 accent-[#2a6f4e]"
          />
          <ShieldCheck className="h-4 w-4 text-[#2a6f4e]" />
          <span>Μόνο Επιβεβαιωμένοι</span>
        </label>
      </div>

      {/* Rankings Table or Empty State */}
      {rows.length === 0 ? (
        <div className="retro-card rounded-xl p-10 text-center space-y-4 bg-[#fffdf8]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#f7e7be] border-2 border-[#26221d]">
            <Award className="h-6 w-6 text-[#c83e2b]" />
          </div>
          <h2 className="font-display text-xl font-extrabold text-[#1b1917]">
            {verifiedOnly
              ? "Δεν υπάρχουν ακόμα επιβεβαιωμένοι συλλέκτες σε αυτό το φίλτρο"
              : "Γίνε ο πρώτος συλλέκτης στην κατάταξη!"}
          </h2>
          <p className="text-sm text-[#5c554b] max-w-md mx-auto">
            {verifiedOnly
              ? "Ανέβασε φωτογραφία σε ένα τεύχος της συλλογής σου για να επιβεβαιωθεί και να εμφανιστείς εδώ!"
              : "Δημιούργησε λογαριασμό και ξεκίνησε να επιβεβαιώνεις τα τεύχη σου."}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {verifiedOnly ? (
              <button
                type="button"
                onClick={() => setVerifiedOnly(false)}
                className="rounded-md bg-[#26221d] text-[#faf6ee] font-bold text-xs px-4 py-2.5 cursor-pointer"
              >
                Εμφάνιση όλων των συλλεκτών
              </button>
            ) : (
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-md bg-[#1e4e79] hover:bg-[#173d60] text-[#fffdf8] font-bold text-sm px-5 py-2.5 border-2 border-[#26221d] shadow-[3px_3px_0px_#26221d]"
              >
                <UserPlus className="h-4 w-4" />
                <span>Εγγραφή Συλλέκτη</span>
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="retro-card rounded-xl overflow-hidden bg-[#fffdf8]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-[#26221d] bg-[#f4ecdc] text-[11px] font-mono-retro uppercase tracking-wider text-[#4d463e]">
                  <th className="py-3.5 px-4">Θέση</th>
                  <th className="py-3.5 px-4">Συλλέκτης</th>
                  <th className="py-3.5 px-4">Badges</th>
                  <th className="py-3.5 px-4 text-right">Επιβεβαιωμένα</th>
                  <th className="py-3.5 px-4">
                    {selectedSeries
                      ? `Πληρότητα (${selectedSeries.title})`
                      : "Κορυφαία Σειρά"}
                  </th>
                  <th className="py-3.5 px-4 text-right">Πόντοι</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8decb] text-sm">
                {rows.map((item, idx) => {
                  const { collector } = item;
                  const rank = idx + 1;
                  const isTop3 = rank <= 3 && item.displayPoints > 0;
                  const badgeBg =
                    rank === 1 && item.displayPoints > 0
                      ? "bg-[#d99b26] text-[#1b1917]"
                      : rank === 2 && item.displayPoints > 0
                      ? "bg-[#d6d3cd] text-[#1b1917]"
                      : rank === 3 && item.displayPoints > 0
                      ? "bg-[#c87a4b] text-[#fffdf8]"
                      : "bg-[#faf6ee] text-[#5c554b]";

                  const initials = collector.username
                    .slice(0, 2)
                    .toUpperCase();

                  return (
                    <tr
                      key={collector.id}
                      className="hover:bg-[#faf6ee]/80 transition-colors"
                    >
                      <td className="py-4 px-4">
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-full font-mono-retro text-xs font-extrabold border ${
                            isTop3 ? "border-[#26221d]" : "border-[#d7cbb8]"
                          } ${badgeBg}`}
                        >
                          #{rank}
                        </span>
                      </td>

                      <td className="py-4 px-4">
                        <Link
                          href={`/collector/${encodeURIComponent(
                            collector.username
                          )}`}
                          className="inline-flex items-center gap-3 group"
                        >
                          {collector.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={collector.avatar_url}
                              alt={collector.username}
                              width={36}
                              height={36}
                              loading="lazy"
                              decoding="async"
                              className="h-9 w-9 rounded-full object-cover border-2 border-[#26221d] shrink-0"
                            />
                          ) : (
                            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#26221d] text-[#faf6ee] font-mono-retro text-xs font-extrabold shrink-0">
                              {initials}
                            </span>
                          )}
                          <div>
                            <span className="font-bold text-[#1b1917] group-hover:text-[#c83e2b] inline-flex items-center gap-1 transition-colors">
                              <span>{collector.username}</span>
                              <ArrowUpRight className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100" />
                            </span>
                            <p className="text-[11px] text-[#5c554b]">
                              {collector.totalOwned} τεύχη στη συλλογή
                            </p>
                          </div>
                        </Link>
                      </td>

                      <td className="py-4 px-4">
                        {collector.badges.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 max-w-[260px]">
                            {collector.badges.map((key) => (
                              <BadgePill key={key} badgeKey={key} compact />
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-[#8a8073]">—</span>
                        )}
                      </td>

                      <td className="py-4 px-4 text-right">
                        <span className="inline-flex items-center justify-end gap-1 font-mono-retro font-bold text-[#2a6f4e]">
                          {item.displayVerified > 0 ? (
                            <ShieldCheck className="h-4 w-4" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 text-[#b5aa98]" />
                          )}
                          <span>{item.displayVerified}</span>
                        </span>
                      </td>

                      <td className="py-4 px-4">
                        {item.displayTopSeries ? (
                          <div className="min-w-[130px] space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-[#1b1917] truncate max-w-[110px]">
                                {item.displayTopSeries.title}
                              </span>
                              <span className="font-mono-retro font-extrabold text-[#1e4e79]">
                                {item.displayTopSeries.percent}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[#e5dac6] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#c83e2b]"
                                style={{
                                  width: `${item.displayTopSeries.percent}%`,
                                }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-[#8a8073]">0%</span>
                        )}
                      </td>

                      <td className="py-4 px-4 text-right font-mono-retro font-extrabold text-base text-[#1e4e79]">
                        {item.displayPoints.toLocaleString("el-GR")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
