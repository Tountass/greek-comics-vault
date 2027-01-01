import { Award, BookMarked, Crown, ShieldCheck } from "lucide-react";
import { BADGE_DEFINITIONS } from "@/lib/badges";
import { BadgeKey } from "@/types/comics";

interface BadgePillProps {
  badgeKey: BadgeKey;
  compact?: boolean;
}

const BADGE_ICONS: Record<BadgeKey, typeof Award> = {
  first_steps: BookMarked,
  archivist: ShieldCheck,
  series_master: Award,
  top_collector: Crown,
};

export function BadgePill({ badgeKey, compact = false }: BadgePillProps) {
  const def = BADGE_DEFINITIONS[badgeKey];
  const Icon = BADGE_ICONS[badgeKey];

  return (
    <span
      title={`${def.label} — ${def.requirement}`}
      className={`inline-flex items-center gap-1 rounded-full border font-bold ${def.bgClass} ${def.textClass} ${def.borderClass} ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      <Icon className={compact ? "h-3 w-3 shrink-0" : "h-3.5 w-3.5 shrink-0"} />
      <span>{def.label}</span>
    </span>
  );
}
