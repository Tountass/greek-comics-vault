import { Metadata } from "next";
import { redirect } from "next/navigation";
import { fetchUserProfileDashboard } from "@/lib/supabase/queries";
import { ProfileDashboard } from "@/components/ProfileDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Το Προφίλ & Η Συλλογή μου — Greek Comics Vault",
  description:
    "Στατιστικά συλλογής, ποσοστό ολοκλήρωσης ανά σειρά, Wishlist και τεύχη προς ανταλλαγή.",
};

export default async function ProfilePage() {
  const dashboard = await fetchUserProfileDashboard();

  if (!dashboard) {
    redirect("/login?next=/profile");
  }

  const username =
    dashboard.profile?.username ??
    dashboard.email?.split("@")[0] ??
    "Συλλέκτης";

  const memberSince = dashboard.profile?.created_at
    ? new Date(dashboard.profile.created_at).toLocaleDateString("el-GR", {
        month: "long",
        year: "numeric",
      })
    : "Πρόσφατα";

  return (
    <ProfileDashboard
      username={username}
      email={dashboard.email}
      role={dashboard.profile?.role ?? "user"}
      points={dashboard.profile?.points ?? 0}
      badges={dashboard.badges}
      memberSince={memberSince}
      initialCollection={dashboard.collectionItems}
      initialWishlist={dashboard.wishlistItems}
      seriesProgress={dashboard.seriesProgress}
      totalCatalogIssues={dashboard.totalCatalogIssues}
    />
  );
}
