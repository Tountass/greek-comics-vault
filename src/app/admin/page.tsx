import { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import {
  fetchAdminDashboardData,
  getCurrentUserProfile,
} from "@/lib/supabase/queries";
import { AdminDashboard } from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Πίνακας Διαχείρισης — Greek Comics Vault",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const currentUser = await getCurrentUserProfile();

  if (!currentUser) {
    redirect("/login?next=/admin");
  }

  if (currentUser.profile?.role !== "admin") {
    return (
      <div className="retro-card rounded-xl p-10 text-center max-w-lg mx-auto my-12 space-y-4 bg-[#fffdf8]">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#f8deda] border-2 border-[#26221d] text-[#c83e2b]">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-extrabold text-[#1b1917]">
          Πρόσβαση μόνο για Διαχειριστές
        </h1>
        <p className="text-sm text-[#5c554b]">
          Ο λογαριασμός σου έχει ρόλο{" "}
          <code className="font-mono-retro font-bold text-[#1b1917]">
            {currentUser.profile?.role ?? "user"}
          </code>
          . Για πρόσβαση στον πίνακα διαχείρισης απαιτείται{" "}
          <code className="font-mono-retro font-bold text-[#1b1917]">
            profiles.role = &apos;admin&apos;
          </code>
          .
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center rounded-md bg-[#26221d] text-[#faf6ee] font-bold text-sm px-5 py-2.5"
          >
            Επιστροφή στην Αρχική
          </Link>
        </div>
      </div>
    );
  }

  const { submissions, disputes, chatReports, raritySuggestions, seriesList } =
    await fetchAdminDashboardData();

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-mono-retro uppercase tracking-widest text-[#c83e2b] font-bold">
          Διαχείριση Κοινότητας • Admin Only
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1b1917] flex items-center gap-3">
          <ShieldCheck className="h-8 w-8 text-[#c83e2b]" />
          <span>Πίνακας Διαχείρισης (Admin)</span>
        </h1>
        <p className="text-sm sm:text-base text-[#5c554b]">
          Επεξεργασία σπανιότητας τευχών, έγκριση προτάσεων νέων σειρών/τευχών,
          επίλυση αμφισβητήσεων κατάστασης και αναφορών Chat.
        </p>
      </div>

      <AdminDashboard
        adminUserId={currentUser.id}
        seriesList={seriesList}
        initialSubmissions={submissions}
        initialDisputes={disputes}
        initialChatReports={chatReports}
        initialRaritySuggestions={raritySuggestions}
      />
    </div>
  );
}
