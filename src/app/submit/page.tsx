import { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BookPlus } from "lucide-react";
import {
  fetchAllSeriesWithCounts,
  fetchUserCatalogSubmissions,
  fetchUserRaritySuggestions,
  getCurrentUserProfile,
} from "@/lib/supabase/queries";
import { CatalogSubmissionForm } from "@/components/CatalogSubmissionForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Πρόταση Καταλόγου & Σπανιότητας — Greek Comics Vault",
  description:
    "Βοήθησε στον εμπλουτισμό του καταλόγου προτείνοντας νέα ελληνικά κόμικς, τεύχη ή διορθώσεις σπανιότητας προς έγκριση.",
};

interface SubmitCatalogPageProps {
  searchParams: Promise<{
    type?: string;
    series?: string;
    issue?: string;
  }>;
}

export default async function SubmitCatalogPage({
  searchParams,
}: SubmitCatalogPageProps) {
  const currentUser = await getCurrentUserProfile();
  if (!currentUser) {
    redirect("/login?next=/submit");
  }

  const [params, seriesList, initialSubmissions, initialRaritySuggestions] =
    await Promise.all([
      searchParams,
      fetchAllSeriesWithCounts(),
      fetchUserCatalogSubmissions(),
      fetchUserRaritySuggestions(),
    ]);

  const initialMode: "issue" | "series" | "rarity" =
    params.type === "rarity"
      ? "rarity"
      : params.type === "series"
      ? "series"
      : "issue";

  const preselectedSeries = params.series
    ? seriesList.find((s) => s.slug === params.series)?.id ??
      seriesList[0]?.id ??
      ""
    : seriesList[0]?.id ?? "";

  const preselectedIssueNumber =
    params.issue && /^\d+$/.test(params.issue) ? params.issue : "";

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
          <span>Προτάσεις Καταλόγου &amp; Σπανιότητας</span>
        </h1>
        <p className="text-sm sm:text-base text-[#5c554b] max-w-2xl">
          Πρότεινε νέο τεύχος, νέα σειρά ή διόρθωση σπανιότητας για υπάρχον
          τεύχος. Όλες οι προτάσεις ελέγχονται και εγκρίνονται από διαχειριστή.
        </p>
      </div>

      <CatalogSubmissionForm
        seriesList={seriesList}
        initialSubmissions={initialSubmissions}
        initialRaritySuggestions={initialRaritySuggestions}
        initialMode={initialMode}
        preselectedSeriesId={preselectedSeries}
        preselectedIssueNumber={preselectedIssueNumber}
        userId={currentUser.id}
      />
    </div>
  );
}
