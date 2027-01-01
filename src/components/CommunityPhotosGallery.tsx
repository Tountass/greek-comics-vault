"use client";

import Link from "next/link";
import { ExternalLink, Repeat, ShieldCheck, Users } from "lucide-react";
import { CONDITION_OPTIONS, CommunityVerifiedPhoto } from "@/types/comics";
import { DisputeButton } from "@/components/DisputeButton";

interface CommunityPhotosGalleryProps {
  photos: CommunityVerifiedPhoto[];
  currentUserId: string | null;
}

export function CommunityPhotosGallery({
  photos,
  currentUserId,
}: CommunityPhotosGalleryProps) {
  if (photos.length === 0) return null;

  return (
    <section className="space-y-4 pt-4 border-t-2 border-[#dfd4c0]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-extrabold text-[#1b1917] flex items-center gap-2">
          <Users className="h-5 w-5 text-[#2a6f4e]" />
          <span>Επιβεβαιωμένα Αντίτυπα Κοινότητας ({photos.length})</span>
        </h2>
        <span className="text-xs text-[#5c554b]">
          Διαφάνεια κοινότητας — μπορείς να αμφισβητήσεις την κατάσταση αν
          εντοπίσεις ανακρίβεια
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {photos.map((item) => {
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
                  className="shrink-0 group relative"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.photo_url}
                    alt={`Αντίτυπο του ${item.username}`}
                    width={80}
                    height={96}
                    loading="lazy"
                    decoding="async"
                    className="h-24 w-20 object-cover rounded border-2 border-[#26221d] bg-[#f2eadb]"
                  />
                  <span className="absolute bottom-1 right-1 rounded bg-black/70 p-0.5 text-white opacity-80 group-hover:opacity-100">
                    <ExternalLink className="h-3 w-3" />
                  </span>
                </a>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <Link
                      href={`/collector/${encodeURIComponent(item.username)}`}
                      className="text-sm font-extrabold text-[#1b1917] hover:text-[#c83e2b] truncate transition-colors"
                    >
                      {item.username}
                    </Link>
                    <ShieldCheck className="h-4 w-4 text-[#2a6f4e] shrink-0" />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <span className="inline-block rounded-full border border-[#d7cbb8] bg-[#faf6ee] px-2 py-0.5 text-[10px] font-bold text-[#1b1917]">
                      {cond?.label ?? item.condition}
                    </span>
                    {item.for_trade && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#9bb8d3] bg-[#e2edf6] px-2 py-0.5 text-[10px] font-bold text-[#1e4e79]">
                        <Repeat className="h-2.5 w-2.5" />
                        <span>Ανταλλαγή</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <DisputeButton
                collectionItemId={item.collection_id}
                ownerUserId={item.user_id}
                currentUserId={currentUserId}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
