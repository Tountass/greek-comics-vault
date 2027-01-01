import { Metadata } from "next";
import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  Download,
  HeartHandshake,
  Images,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Supporter Pass — Greek Comics Vault",
  description:
    "Τι παραμένει πάντα δωρεάν στο Greek Comics Vault και τι θα περιλαμβάνει το μελλοντικό Supporter Pass για συλλέκτες.",
};

const ALWAYS_FREE = [
  "Πλήρης πρόσβαση στον κατάλογο σειρών & τευχών",
  "Απεριόριστη καταγραφή συλλογής, κατάστασης & Wishlist",
  "Μαζική συμπλήρωση συλλογής (Checklist)",
  "Επιβεβαίωση τευχών με φωτογραφία & αυτόματοι πόντοι",
  "Συμμετοχή στο Leaderboard, Badges & Real-Time Chat κοινότητας",
  "Προτάσεις νέων σειρών & τευχών στον κατάλογο",
];

const FUTURE_SUPPORTER = [
  {
    icon: Download,
    title: "Εξαγωγή Συλλογής σε CSV / PDF",
    description:
      "Κατέβασε πλήρες αντίγραφο ασφαλείας της συλλογής, των καταστάσεων και των σημειώσεών σου σε Excel/CSV ή εκτυπώσιμο PDF.",
  },
  {
    icon: Bell,
    title: "Έξυπνες Ειδοποιήσεις Wishlist",
    description:
      "Άμεση ειδοποίηση μόλις κάποιος συλλέκτης δηλώσει «Προς Ανταλλαγή» ένα τεύχος που έχεις στο Wishlist σου.",
  },
  {
    icon: Images,
    title: "Έξτρα Χώρος Φωτογραφιών",
    description:
      "Ανέβασμα πολλαπλών φωτογραφιών ανά τεύχος (εξώφυλλο, οπισθόφυλλο, ράχη, εσωτερικές σελίδες) για πλήρη τεκμηρίωση.",
  },
  {
    icon: Sparkles,
    title: "Περιήγηση Χωρίς Διαφημίσεις & Badge",
    description:
      "Καθαρή εμπειρία χωρίς διακριτικά banners και ειδικό διακριτικό Supporter στο προφίλ και στο Chat.",
  },
];

export default function SupporterPage() {
  return (
    <div className="space-y-10 max-w-4xl mx-auto">
      {/* Hero */}
      <section className="retro-card rounded-xl overflow-hidden bg-[#fffdf8]">
        <div className="bg-[#1e4e79] text-[#fffdf8] p-6 sm:p-10 border-b-2 border-[#26221d] space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d99b26] text-[#1b1917] px-3 py-1 text-xs font-extrabold uppercase tracking-wider">
            <HeartHandshake className="h-3.5 w-3.5" />
            <span>Στήριξη Κοινότητας • Προεπισκόπηση</span>
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
            Supporter Pass — Κρατάμε το αρχείο ζωντανό
          </h1>
          <p className="text-sm sm:text-base text-[#e2edf6] max-w-2xl leading-relaxed">
            Το <strong>Greek Comics Vault</strong> φτιάχτηκε από αγάπη για τα
            παλιά ελληνικά κόμικς. Όλες οι βασικές λειτουργίες συλλογής και
            κοινότητας θα παραμείνουν <strong>πάντα δωρεάν</strong>.
          </p>
        </div>

        <div className="p-6 sm:p-8 bg-[#faf6ee] text-xs sm:text-sm text-[#3a352e] flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-[#2a6f4e] shrink-0 mt-0.5" />
          <p>
            <strong>Χωρίς ενεργή χρέωση ακόμα:</strong> Το Supporter Pass
            βρίσκεται σε φάση σχεδιασμού και δεν υπάρχουν πληρωμές ή συνδρομές
            στην παρούσα έκδοση. Στόχος του θα είναι μόνο η κάλυψη των εξόδων
            hosting/storage με μια μικρή προαιρετική συνδρομή.
          </p>
        </div>
      </section>

      {/* Two Columns Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Always Free */}
        <section className="retro-panel rounded-xl p-6 bg-[#fffdf8] space-y-4">
          <div>
            <p className="font-mono-retro text-xs font-bold uppercase tracking-wider text-[#2a6f4e]">
              Βασικός Λογαριασμός
            </p>
            <h2 className="font-display text-2xl font-extrabold text-[#1b1917] mt-1">
              Πάντα Δωρεάν (0€)
            </h2>
          </div>

          <ul className="space-y-2.5 text-sm text-[#3a352e]">
            {ALWAYS_FREE.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#2a6f4e] shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="pt-3">
            <Link
              href="/register"
              className="inline-flex items-center justify-center w-full rounded-md bg-[#26221d] hover:bg-[#3a342d] text-[#faf6ee] font-bold text-sm px-4 py-2.5"
            >
              Δωρεάν Εγγραφή Συλλέκτη
            </Link>
          </div>
        </section>

        {/* Future Supporter Pass */}
        <section className="retro-card rounded-xl p-6 bg-[#fffdf8] space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono-retro text-xs font-bold uppercase tracking-wider text-[#c83e2b]">
                Προσεχώς
              </p>
              <h2 className="font-display text-2xl font-extrabold text-[#1b1917] mt-1">
                Supporter Pass
              </h2>
            </div>
            <span className="font-mono-retro text-xs font-extrabold rounded bg-[#f7e7be] border border-[#26221d] px-2.5 py-1 text-[#1b1917]">
              Σύντομα
            </span>
          </div>

          <div className="space-y-3.5">
            {FUTURE_SUPPORTER.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="flex items-start gap-3">
                  <div className="p-2 rounded-md bg-[#faf6ee] border border-[#d7cbb8] shrink-0">
                    <Icon className="h-4 w-4 text-[#1e4e79]" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#1b1917]">
                      {feat.title}
                    </p>
                    <p className="text-xs text-[#5c554b] leading-relaxed mt-0.5">
                      {feat.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled
            className="w-full rounded-md bg-[#f2eadb] text-[#7c7366] font-bold text-sm px-4 py-2.5 border border-[#d7cbb8] cursor-not-allowed"
          >
            Δεν είναι ακόμα ενεργό — Μείνετε συντονισμένοι
          </button>
        </section>
      </div>
    </div>
  );
}
