import { Metadata } from "next";
import { Award, ShieldAlert, ShieldCheck, Sparkles, Trophy } from "lucide-react";
import { fetchLeaderboardData } from "@/lib/supabase/queries";
import { LeaderboardClient } from "@/components/LeaderboardClient";
import { AdSlot } from "@/components/AdSlot";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Leaderboard Συλλεκτών — Greek Comics Vault",
  description:
    "Κατάταξη συλλεκτών παλιών ελληνικών κόμικς με φίλτρα ανά σειρά, badges και anti-cheat επιβεβαίωση.",
};

export default async function LeaderboardPage() {
  const { collectors, seriesList } = await fetchLeaderboardData();

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-mono-retro uppercase tracking-widest text-[#d99b26] font-bold">
          Κοινότητα Συλλεκτών • Live Supabase
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1b1917] flex items-center gap-3">
          <Trophy className="h-8 w-8 text-[#d99b26]" />
          <span>Leaderboard Συλλεκτών</span>
        </h1>
        <p className="text-sm sm:text-base text-[#5c554b] max-w-2xl">
          Αυτόματη κατάταξη με βάση τα επιβεβαιωμένα τεύχη, την κατάσταση, το
          μπόνους ολοκλήρωσης σειράς και τα συλλεκτικά badges. Πάτησε σε
          οποιονδήποτε συλλέκτη για να δεις το δημόσιο προφίλ και τα τεύχη του
          προς ανταλλαγή.
        </p>
      </div>

      {/* Transparent Scoring & Anti-Cheat Rules */}
      <div className="retro-panel rounded-xl p-4 sm:p-5 bg-[#fffdf8] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 text-[#2a6f4e] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-[#1b1917]">
              Βάση &amp; Κατάσταση (μόνο με φωτό)
            </p>
            <p className="text-[#5c554b] mt-0.5">
              <strong>Σπανιότητα × 10</strong> + μπόνους κατάστασης (
              <span className="font-mono-retro">
                Mint +5, VF +3, Good +1, Worn +0
              </span>
              ). Δηλωμένα/σε έλεγχο: <strong>0 pt</strong>.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <Award className="h-4 w-4 text-[#d99b26] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-[#1b1917]">
              Μπόνους Ολοκλήρωσης Σειράς
            </p>
            <p className="text-[#5c554b] mt-0.5">
              <strong>+15%</strong> στους πόντους της σειράς αν επιβεβαιώσεις{" "}
              <strong>≥50%</strong> και <strong>+35%</strong> στο{" "}
              <strong>100%</strong>!
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 text-[#c83e2b] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-[#1b1917]">
              Anti-Cheat &amp; Αμφισβητήσεις
            </p>
            <p className="text-[#5c554b] mt-0.5">
              Οι πόντοι υπολογίζονται μόνο server-side. Στις{" "}
              <strong>≥3 αμφισβητήσεις</strong>, το μπόνους παγώνει προσωρινά
              για έλεγχο.
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Filterable Leaderboard */}
      <LeaderboardClient collectors={collectors} seriesList={seriesList} />

      {/* Badges Legend Footer */}
      <div className="retro-panel rounded-xl p-5 bg-[#faf6ee] space-y-2">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#1b1917] flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#c83e2b]" />
          <span>Αυτόματα Badges Κοινότητας</span>
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-[#4d463e]">
          <div>
            <strong>Πρώτα Βήματα:</strong> ≥ 10 τεύχη στη συλλογή
          </div>
          <div>
            <strong>Αρχειοθέτης:</strong> ≥ 5 επιβεβαιωμένα με φωτό
          </div>
          <div>
            <strong>Άρχοντας της Σειράς:</strong> ≥ 50% σε οποιαδήποτε σειρά
          </div>
          <div>
            <strong>Κορυφαίος Συλλέκτης:</strong> Top 3 στο Leaderboard
          </div>
        </div>
      </div>
      {/* Discreet Ad Slot */}
      <AdSlot slotId="leaderboard-bottom-banner" />
    </div>
  );
}
