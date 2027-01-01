import { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CheckSquare } from "lucide-react";
import {
  fetchAllIssues,
  fetchAllSeriesWithCounts,
  fetchUserIssueStatuses,
  getCurrentUserProfile,
} from "@/lib/supabase/queries";
import { BulkChecklistWorkspace } from "@/components/BulkChecklistWorkspace";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Μαζική Συμπλήρωση Συλλογής — Greek Comics Vault",
  description:
    "Γρήγορη μαζική προσθήκη τευχών στη συλλογή και στο Wishlist σου με ένα κλικ.",
};

export default async function ChecklistPage() {
  const currentUser = await getCurrentUserProfile();
  if (!currentUser) {
    redirect("/login?next=/checklist");
  }

  const [seriesList, issuesList, initialStatuses] = await Promise.all([
    fetchAllSeriesWithCounts(),
    fetchAllIssues(),
    fetchUserIssueStatuses(),
  ]);

  return (
    <div className="space-y-8">
      <nav className="flex items-center gap-2 text-xs font-semibold text-[#5c554b]">
        <Link
          href="/profile"
          className="inline-flex items-center gap-1 hover:text-[#c83e2b] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Επιστροφή στο Προφίλ</span>
        </Link>
        <span>/</span>
        <span className="text-[#1b1917] font-bold">Μαζική Συμπλήρωση</span>
      </nav>

      <div className="space-y-2">
        <p className="text-xs font-mono-retro uppercase tracking-widest text-[#2a6f4e] font-bold">
          Γρήγορη Καταγραφή Συλλέκτη
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1b1917] flex items-center gap-3">
          <CheckSquare className="h-8 w-8 text-[#2a6f4e]" />
          <span>Μαζική Συμπλήρωση Συλλογής</span>
        </h1>
        <p className="text-sm sm:text-base text-[#5c554b] max-w-2xl">
          Τσέκαρε γρήγορα όσα τεύχη έχεις ή θέλεις στο Wishlist από όλες τις
          σειρές και πάτα <strong>Αποθήκευση</strong>. Για να πάρεις πόντους
          στο Leaderboard, μπορείς στη συνέχεια να ανεβάσεις φωτογραφία σε κάθε
          τεύχος.
        </p>
      </div>

      <BulkChecklistWorkspace
        seriesList={seriesList}
        issuesList={issuesList}
        initialStatuses={initialStatuses}
      />
    </div>
  );
}
