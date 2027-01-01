import Link from "next/link";
import { Sparkles } from "lucide-react";

interface AdSlotProps {
  slotId: string;
  label?: string;
}

/**
 * Non-intrusive, CLS-safe ad slot component.
 * Renders a subtle archival fallback placeholder when NEXT_PUBLIC_ADSENSE_CLIENT_ID
 * is not configured (or during local development) so layout never shifts or breaks.
 */
export function AdSlot({ slotId, label = "Υποστηριζόμενη Θέση" }: AdSlotProps) {
  const adsenseClientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
  const isProdConfigured =
    process.env.NODE_ENV === "production" && Boolean(adsenseClientId);

  if (isProdConfigured) {
    return (
      <aside
        aria-label={label}
        className="w-full min-h-[100px] rounded-lg border border-[#dfd4c0] bg-[#fffdf8]/70 p-2 flex items-center justify-center overflow-hidden"
      >
        <ins
          className="adsbygoogle block w-full"
          style={{ display: "block", minHeight: "90px" }}
          data-ad-client={adsenseClientId}
          data-ad-slot={slotId}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </aside>
    );
  }

  return (
    <aside
      aria-label={label}
      className="w-full min-h-[96px] rounded-xl border border-dashed border-[#c8bba4] bg-[#f6efe2]/80 px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
    >
      <div className="space-y-0.5">
        <p className="font-mono-retro text-[10px] font-bold uppercase tracking-widest text-[#7c7366]">
          {label} • Slot {slotId}
        </p>
        <p className="text-xs sm:text-sm text-[#4d463e]">
          Διακριτική θέση υποστήριξης — κρατάει το{" "}
          <strong>Greek Comics Vault</strong> δωρεάν για όλους τους συλλέκτες.
        </p>
      </div>
      <Link
        href="/supporter"
        className="inline-flex items-center gap-1.5 shrink-0 rounded-md border border-[#26221d] bg-[#fffdf8] hover:bg-[#ede3d0] px-3 py-1.5 text-xs font-bold text-[#1b1917] transition-colors"
      >
        <Sparkles className="h-3.5 w-3.5 text-[#d99b26]" />
        <span>Χωρίς διαφημίσεις (Supporter)</span>
      </Link>
    </aside>
  );
}
