import { IssueItem } from "@/types/comics";

interface ComicCoverPlaceholderProps {
  issue: IssueItem;
  size?: "sm" | "md" | "lg";
  priority?: boolean;
}

export function ComicCoverPlaceholder({
  issue,
  size = "md",
  priority = false,
}: ComicCoverPlaceholderProps) {
  const { coverTheme } = issue;
  const isLarge = size === "lg";
  const isSmall = size === "sm";

  if (issue.cover_url) {
    return (
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-sm border-2 border-[#26221d] bg-[#f2eadb]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={issue.cover_url}
          alt={`Εξώφυλλο ${issue.seriesTitle} #${issue.issue_number}`}
          width={420}
          height={630}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className="relative aspect-[2/3] w-full overflow-hidden rounded-sm border-2 border-[#26221d] select-none flex flex-col justify-between"
      style={{ backgroundColor: coverTheme.bg }}
      aria-label={`Εξώφυλλο ${issue.seriesTitle} #${issue.issue_number}`}
    >
      {/* Subtle halftone print dot pattern */}
      <div className="absolute inset-0 halftone-overlay opacity-45 pointer-events-none" />

      {/* Left vintage comic spine crease */}
      <div className="absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/20 via-black/5 to-transparent border-r border-black/15 pointer-events-none" />

      {/* Top Masthead */}
      <div className="relative z-10 pl-3.5 pr-2.5 pt-2.5">
        <div
          className="rounded-xs border border-[#26221d] px-2 py-1 text-center shadow-[1.5px_1.5px_0px_#26221d]"
          style={{ backgroundColor: coverTheme.banner }}
        >
          <span
            className={`font-display font-extrabold uppercase tracking-wide text-[#fffdf8] block truncate ${
              isLarge ? "text-xl sm:text-2xl" : isSmall ? "text-xs" : "text-sm"
            }`}
          >
            {issue.seriesTitle}
          </span>
        </div>

        {/* Issue # and Year / Edition strip */}
        <div className="mt-2 flex items-center justify-between gap-1">
          <span
            className={`font-mono-retro font-bold rounded-full border border-[#26221d] bg-[#fffdf8] text-[#1b1917] shadow-[1px_1px_0px_#26221d] ${
              isLarge
                ? "px-3 py-1 text-sm"
                : isSmall
                ? "px-1.5 py-0.5 text-[10px]"
                : "px-2 py-0.5 text-xs"
            }`}
          >
            #{issue.issue_number}
          </span>

          <span
            className={`font-mono-retro font-bold rounded-xs border border-[#26221d] text-[#fffdf8] ${
              isLarge
                ? "px-2.5 py-1 text-xs"
                : isSmall
                ? "px-1.5 py-0.5 text-[9px]"
                : "px-1.5 py-0.5 text-[10px]"
            }`}
            style={{ backgroundColor: coverTheme.accent }}
          >
            {issue.release_year}
          </span>
        </div>
      </div>

      {/* Central Retro Framed Illustration Placeholder */}
      <div className="relative z-10 mx-auto my-auto pl-3.5 pr-2.5 w-full">
        <div className="rounded-xs border-2 border-[#26221d] bg-[#fffdf8]/85 p-2.5 sm:p-3 text-center shadow-[2px_2px_0px_#26221d]">
          <p
            className={`font-mono-retro uppercase tracking-wider font-bold mb-1 truncate ${
              isLarge ? "text-xs" : "text-[9px]"
            }`}
            style={{ color: coverTheme.banner }}
          >
            {coverTheme.tagline}
          </p>
          <p
            className={`font-display font-bold text-[#1b1917] leading-snug line-clamp-3 ${
              isLarge ? "text-lg sm:text-xl" : isSmall ? "text-xs" : "text-sm"
            }`}
          >
            {issue.title}
          </p>
          {isLarge && (
            <p className="mt-2 text-xs text-[#5c554b]">
              Αναμένεται εξώφυλλο στο Supabase Storage
            </p>
          )}
        </div>
      </div>

      {/* Bottom Vintage Stamp Footer */}
      <div className="relative z-10 pl-3.5 pr-2.5 pb-2.5 flex items-center justify-between text-[#1b1917]/80">
        <span
          className={`font-semibold truncate max-w-[68%] ${
            isLarge ? "text-xs" : "text-[10px]"
          }`}
        >
          {issue.publisher.replace("Εκδόσεις ", "")}
        </span>
        <span
          className={`font-mono-retro font-bold ${
            isLarge ? "text-xs" : "text-[10px]"
          }`}
        >
          Βάρος {issue.rarity_weight}/5
        </span>
      </div>
    </div>
  );
}
