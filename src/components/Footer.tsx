import Link from "next/link";
import { BookOpen } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t-2 border-[#26221d] bg-[#f3ebdc] mt-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-[#26221d] text-[#faf6ee]">
            <BookOpen className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display font-bold text-sm text-[#1b1917]">
              Greek Comics Vault
            </p>
            <p className="text-xs text-[#5c554b]">
              Κατάλογος &amp; Κοινότητα Συλλεκτών Παλιών Ελληνικών Κόμικς
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#5c554b]">
          <Link
            href="/"
            className="hover:text-[#1b1917] underline-offset-4 hover:underline"
          >
            Αρχική
          </Link>
          <Link
            href="/catalog"
            className="hover:text-[#1b1917] underline-offset-4 hover:underline"
          >
            Κατάλογος
          </Link>
          <Link
            href="/submit"
            className="hover:text-[#1b1917] underline-offset-4 hover:underline"
          >
            Πρόταση Καταλόγου
          </Link>
          <Link
            href="/leaderboard"
            className="hover:text-[#1b1917] underline-offset-4 hover:underline"
          >
            Leaderboard
          </Link>
          <Link
            href="/chat"
            className="hover:text-[#1b1917] underline-offset-4 hover:underline"
          >
            Chat
          </Link>
          <Link
            href="/supporter"
            className="font-bold text-[#1e4e79] hover:text-[#c83e2b] underline-offset-4 hover:underline"
          >
            Supporter Pass
          </Link>
          <Link
            href="/copyright"
            className="hover:text-[#1b1917] underline-offset-4 hover:underline"
          >
            Copyright / DMCA
          </Link>
        </div>
      </div>

      <div className="border-t border-[#dfd4c0] bg-[#ece2d0]/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-[#5c554b]">
          <p className="leading-relaxed">
            Ανεξάρτητος κατάλογος αρχειοθέτησης συλλεκτών. Όλα τα εμπορικά
            σήματα &amp; εξώφυλλα ανήκουν στους νόμιμους δικαιούχους τους. Δεν
            φιλοξενούνται ολόκληρα τεύχη — μόνο μικρογραφίες χαμηλής ανάλυσης
            για ταυτοποίηση.
          </p>
          <Link
            href="/copyright"
            className="shrink-0 font-bold text-[#1e4e79] hover:text-[#c83e2b] underline underline-offset-2"
          >
            Notice &amp; Takedown →
          </Link>
        </div>
      </div>
    </footer>
  );
}
