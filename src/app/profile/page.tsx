import { Metadata } from "next";
import { redirect } from "next/navigation";
import { fetchUserProfileDashboard } from "@/lib/supabase/queries";
import {
  ProfileDashboard,
  ProfileSortOption,
  ProfileTab,
} from "@/components/ProfileDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Το Προφίλ & Η Συλλογή μου — Greek Comics Vault",
  description:
    "Στατιστικά συλλογής, ποσοστό ολοκλήρωσης ανά σειρά, Wishlist και τεύχη προς ανταλλαγή.",
};

interface ProfilePageProps {
  searchParams: Promise<{
    tab?: string;
    series?: string;
    sort?: string;
    q?: string;
  }>;
}

const VALID_TABS = new Set<ProfileTab>(["collection", "wishlist", "trade"]);
const VALID_SORTS = new Set<ProfileSortOption>([
  "date_desc",
  "date_asc",
  "issue_asc",
  "issue_desc",
  "rarity_desc",
  "rarity_asc",
]);

export default async function ProfilePage({ searchParams }: ProfilePageProps) {
  const [dashboard, params] = await Promise.all([
    fetchUserProfileDashboard(),
    searchParams,
  ]);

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

  const initialTab: ProfileTab =
    params.tab && VALID_TABS.has(params.tab as ProfileTab)
      ? (params.tab as ProfileTab)
      : "collection";

  const initialSort: ProfileSortOption =
    params.sort && VALID_SORTS.has(params.sort as ProfileSortOption)
      ? (params.sort as ProfileSortOption)
      : "date_desc";

  const initialSeries = (params.series ?? "all").trim() || "all";
  const initialQuery = (params.q ?? "").trim();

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
      initialTab={initialTab}
      initialSeries={initialSeries}
      initialSort={initialSort}
      initialQuery={initialQuery}
    />
  );
}
