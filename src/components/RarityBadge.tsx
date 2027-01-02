import { ShieldCheck } from "lucide-react";
import {
  ComicRarity,
  RARITY_CONFIDENCE_LABELS,
  RarityConfidence,
} from "@/types/comics";

interface RarityBadgeProps {
  rarity: ComicRarity;
  confidence?: RarityConfidence;
  note?: string | null;
}

const RARITY_STYLES: Record<ComicRarity, string> = {
  Κοινό: "bg-[#ebe5d9] text-[#3a352e] border-[#c4b7a3]",
  Ασυνήθιστο: "bg-[#e2edf6] text-[#1e4e79] border-[#9bb8d3]",
  Σπάνιο: "bg-[#fbe9d0] text-[#9b4d08] border-[#dfa75d]",
  "Πολύ Σπάνιο": "bg-[#f8deda] text-[#9e2216] border-[#db8d84]",
};

export function RarityBadge({ rarity, confidence, note }: RarityBadgeProps) {
  const confLabel = confidence
    ? RARITY_CONFIDENCE_LABELS[confidence].label
    : null;
  const tooltip = [
    confLabel ? `${rarity} (${confLabel})` : rarity,
    note ? note : null,
  ]
    .filter(Boolean)
    .join(" — ");

  return (
    <span
      title={tooltip}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${RARITY_STYLES[rarity]}`}
    >
      {confidence === "verified" && (
        <ShieldCheck className="h-3 w-3 shrink-0" aria-label="Επιβεβαιωμένη" />
      )}
      <span>{rarity}</span>
    </span>
  );
}
