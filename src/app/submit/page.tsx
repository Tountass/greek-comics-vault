import { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BookPlus } from "lucide-react";
import {
  fetchAllSeriesWithCounts,
  fetchUserCatalogSubmissions,
  getCurrentUserProfile,
} from "@/lib/supabase/queries";
import { CatalogSubmissionForm } from "@/components/CatalogSubmissionForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Πρόταση Νέου Τεύχους ή Σειράς — Greek Comics Vault",
  description:
    "Βοήθησε στον εμπλουτισμό του καταλόγου προτείνοντας νέα ελληνικά κόμικς και τεύχη προς έγκριση.",
};

export default async function SubmitCatalogPage() {
  const currentUser = await getCurrentUserProfile();
  if (!currentUser) {
    redirect("/login?next=/submit");
  }

  const [seriesList, initialSubmissions] = await Promise.all([
    fetchAllSeriesWithCounts(),
    fetchUserCatalogSubmissions(),
  ]);

  return (
    <div className="space-y-8">
      <nav className="flex items-center gap-2 text-xs font-semibold text-[#5c554b]">
        <Link
          href="/catalog"
          className="inline-flex items-center gap-1 hover:text-[#c83e2b] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Επιστροφή στον Κατάλογο</span>
        </Link>
        <span>/</span>
        <span className="text-[#1b1917] font-bold">Πρόταση Καταλόγου</span>
      </nav>

      <div className="space-y-2">
        <p className="text-xs font-mono-retro uppercase tracking-widest text-[#c83e2b] font-bold">
          Κοινοτική Αρχειοθέτηση (Crowdsourcing)
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1b1917] flex items-center gap-3">
          <BookPlus className="h-8 w-8 text-[#c83e2b]" />
          <span>Πρότεινε Νέο Τεύχος ή Σειρά</span>
        </h1>
        <p className="text-sm sm:text-base text-[#5c554b] max-w-2xl">
          Λείπει κάποιο αγαπημένο τεύχος ή σειρά από τον κατάλογο; Υπέβαλέ το
          εδώ και μόλις εγκριθεί από διαχειριστή θα προστεθεί άμεσα για όλους.
        </p>
      </div>

      <CatalogSubmissionForm
        seriesList={seriesList}
        initialSubmissions={initialSubmissions}
        userId={currentUser.id}
      />
    </div>
  );
}
