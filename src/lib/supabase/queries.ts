import { createClient } from "@/lib/supabase/server";
import {
  AdminChatReportRecord,
  AdminDisputeRecord,
  BadgeKey,
  CatalogSubmissionRecord,
  ChatChannelRecord,
  ChatMessageRecord,
  CollectionCondition,
  ComicRarity,
  CommunityVerifiedPhoto,
  DisputeStatus,
  IssueItem,
  LeaderboardCollectorRow,
  LeaderboardSeriesStat,
  ProfileCollectionItem,
  ProfileWishlistItem,
  PublicTradeItem,
  PublicVerifiedItem,
  SeriesItem,
  SeriesProgressItem,
  SubmissionStatus,
  SubmissionType,
  UserCollectionRecord,
  UserIssueStatusSummary,
  UserProfile,
  VerificationStatus,
} from "@/types/comics";

interface RawSeries {
  id: string;
  slug: string;
  title: string;
  publisher: string;
  description: string;
  start_year: number;
  end_year: number | null;
  cover_url: string | null;
  created_at: string;
}

interface RawIssue {
  id: string;
  series_id: string;
  issue_number: number;
  title: string;
  release_year: number;
  edition: string | null;
  rarity_weight: number;
  cover_url: string | null;
  created_at: string;
  series: RawSeries | RawSeries[] | null;
}

const COLLECTION_SELECT_FIELDS =
  "id, user_id, issue_id, condition, verification_status, photo_url, photo_hash, verification_code, verification_note, verified_at, notes, for_trade, created_at";

const SERIES_VISUALS: Record<
  string,
  {
    accentColor: string;
    badgeLabel: string;
    category: string;
    coverBg: string;
    coverAccent: string;
  }
> = {
  "miky-maous": {
    accentColor: "#C83E2B",
    badgeLabel: "ΚΛΑΣΙΚΟ DISNEY",
    category: "Disney",
    coverBg: "#F8E7B4",
    coverAccent: "#1E4E79",
  },
  mplek: {
    accentColor: "#1E4E79",
    badgeLabel: "ΠΕΡΙΠΕΤΕΙΑ",
    category: "Περιπέτεια",
    coverBg: "#F4E5C8",
    coverAccent: "#C83E2B",
  },
  zagkor: {
    accentColor: "#9E2A2B",
    badgeLabel: "BONELLI",
    category: "Bonelli",
    coverBg: "#F6DFB9",
    coverAccent: "#2A6F4E",
  },
};

function getSeriesVisual(slug: string) {
  return (
    SERIES_VISUALS[slug] ?? {
      accentColor: "#2A6F4E",
      badgeLabel: "ΕΛΛΗΝΙΚΟ ΚΟΜΙΚ",
      category: "Κλασικό",
      coverBg: "#EFE6D5",
      coverAccent: "#1E4E79",
    }
  );
}

export function rarityWeightToLabel(weight: number): ComicRarity {
  if (weight >= 5) return "Πολύ Σπάνιο";
  if (weight >= 4) return "Σπάνιο";
  if (weight >= 2) return "Ασυνήθιστο";
  return "Κοινό";
}

function mapSeries(raw: RawSeries, issueCount?: number): SeriesItem {
  const visual = getSeriesVisual(raw.slug);
  return {
    ...raw,
    issueCount,
    accentColor: visual.accentColor,
    badgeLabel: visual.badgeLabel,
    category: visual.category,
  };
}

function mapIssue(raw: RawIssue): IssueItem {
  const relatedSeries = Array.isArray(raw.series) ? raw.series[0] : raw.series;
  const seriesSlug = relatedSeries?.slug ?? "unknown";
  const seriesTitle = relatedSeries?.title ?? "Σειρά Κόμικς";
  const publisher = relatedSeries?.publisher ?? "Ελληνική Έκδοση";
  const visual = getSeriesVisual(seriesSlug);

  const bgPalette = [visual.coverBg, "#E9F1F7", "#F6DEC2", "#E6EFEA", "#EFE4D6"];
  const pickedBg = bgPalette[raw.issue_number % bgPalette.length];

  return {
    id: raw.id,
    series_id: raw.series_id,
    issue_number: raw.issue_number,
    title: raw.title,
    release_year: raw.release_year,
    edition: raw.edition,
    rarity_weight: raw.rarity_weight,
    cover_url: raw.cover_url,
    created_at: raw.created_at,
    seriesSlug,
    seriesTitle,
    publisher,
    rarity: rarityWeightToLabel(raw.rarity_weight),
    coverTheme: {
      bg: pickedBg,
      banner: visual.accentColor,
      accent: visual.coverAccent,
      tagline:
        raw.issue_number === 1
          ? "ΠΡΩΤΟ ΙΣΤΟΡΙΚΟ ΤΕΥΧΟΣ"
          : raw.edition
          ? raw.edition.toUpperCase()
          : `ΕΚΔΟΣΗ ${raw.release_year}`,
    },
  };
}

export async function getCurrentUserProfile(): Promise<{
  id: string;
  email: string | null;
  profile: UserProfile | null;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, avatar_url, role, points, created_at")
    .eq("id", user.id)
    .maybeSingle();

  return {
    id: user.id,
    email: user.email ?? null,
    profile: (profile as UserProfile | null) ?? null,
  };
}

export async function fetchUserIssueStatuses(): Promise<UserIssueStatusSummary> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ownedIssueIds: [],
      wishlistIssueIds: [],
      verifiedIssueIds: [],
    };
  }

  const [{ data: collections }, { data: wishlists }] = await Promise.all([
    supabase
      .from("user_collections")
      .select("issue_id, verification_status")
      .eq("user_id", user.id),
    supabase.from("wishlists").select("issue_id").eq("user_id", user.id),
  ]);

  const ownedIssueIds = (collections ?? []).map((c) => c.issue_id);
  const verifiedIssueIds = (collections ?? [])
    .filter((c) => c.verification_status === "verified")
    .map((c) => c.issue_id);
  const wishlistIssueIds = (wishlists ?? []).map((w) => w.issue_id);

  return {
    ownedIssueIds,
    wishlistIssueIds,
    verifiedIssueIds,
  };
}

export async function fetchAllSeriesWithCounts(): Promise<SeriesItem[]> {
  const supabase = await createClient();

  const [{ data: seriesData }, { data: issuesData }] = await Promise.all([
    supabase
      .from("series")
      .select(
        "id, slug, title, publisher, description, start_year, end_year, cover_url, created_at"
      )
      .order("start_year", { ascending: true }),
    supabase.from("issues").select("series_id"),
  ]);

  const counts = new Map<string, number>();
  for (const row of issuesData ?? []) {
    counts.set(row.series_id, (counts.get(row.series_id) ?? 0) + 1);
  }

  return ((seriesData ?? []) as RawSeries[]).map((s) =>
    mapSeries(s, counts.get(s.id) ?? 0)
  );
}

export async function fetchAllIssues(): Promise<IssueItem[]> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("issues")
    .select(
      "id, series_id, issue_number, title, release_year, edition, rarity_weight, cover_url, created_at, series:series_id(id, slug, title, publisher, description, start_year, end_year, cover_url, created_at)"
    )
    .order("release_year", { ascending: true })
    .order("issue_number", { ascending: true });

  return ((data ?? []) as unknown as RawIssue[]).map(mapIssue);
}

export async function fetchRecentIssues(limit = 6): Promise<IssueItem[]> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("issues")
    .select(
      "id, series_id, issue_number, title, release_year, edition, rarity_weight, cover_url, created_at, series:series_id(id, slug, title, publisher, description, start_year, end_year, cover_url, created_at)"
    )
    .order("created_at", { ascending: false })
    .order("rarity_weight", { ascending: false })
    .limit(limit);

  return ((data ?? []) as unknown as RawIssue[]).map(mapIssue);
}

export async function fetchSeriesBySlug(slug: string): Promise<{
  series: SeriesItem | null;
  issues: IssueItem[];
}> {
  const supabase = await createClient();

  const { data: seriesRaw } = await supabase
    .from("series")
    .select(
      "id, slug, title, publisher, description, start_year, end_year, cover_url, created_at"
    )
    .eq("slug", slug)
    .maybeSingle();

  if (!seriesRaw) {
    return { series: null, issues: [] };
  }

  const { data: issuesRaw } = await supabase
    .from("issues")
    .select(
      "id, series_id, issue_number, title, release_year, edition, rarity_weight, cover_url, created_at, series:series_id(id, slug, title, publisher, description, start_year, end_year, cover_url, created_at)"
    )
    .eq("series_id", seriesRaw.id)
    .order("issue_number", { ascending: true });

  const issues = ((issuesRaw ?? []) as unknown as RawIssue[]).map(mapIssue);
  const series = mapSeries(seriesRaw as RawSeries, issues.length);

  return { series, issues };
}

export async function fetchIssueDetail(id: string): Promise<{
  issue: IssueItem | null;
  series: SeriesItem | null;
  relatedIssues: IssueItem[];
  userCollection: UserCollectionRecord | null;
  inWishlist: boolean;
  isAuthenticated: boolean;
  currentUserId: string | null;
  currentUsername: string | null;
  communityPhotos: CommunityVerifiedPhoto[];
}> {
  const supabase = await createClient();

  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(id)) {
    return {
      issue: null,
      series: null,
      relatedIssues: [],
      userCollection: null,
      inWishlist: false,
      isAuthenticated: false,
      currentUserId: null,
      currentUsername: null,
      communityPhotos: [],
    };
  }

  const { data: rawIssue } = await supabase
    .from("issues")
    .select(
      "id, series_id, issue_number, title, release_year, edition, rarity_weight, cover_url, created_at, series:series_id(id, slug, title, publisher, description, start_year, end_year, cover_url, created_at)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!rawIssue) {
    return {
      issue: null,
      series: null,
      relatedIssues: [],
      userCollection: null,
      inWishlist: false,
      isAuthenticated: false,
      currentUserId: null,
      currentUsername: null,
      communityPhotos: [],
    };
  }

  const typedRaw = rawIssue as unknown as RawIssue;
  const issue = mapIssue(typedRaw);
  const rawSeries = Array.isArray(typedRaw.series)
    ? typedRaw.series[0]
    : typedRaw.series;
  const series = rawSeries ? mapSeries(rawSeries) : null;

  const [{ data: relatedRaw }, { data: authData }, { data: communityRaw }] =
    await Promise.all([
      supabase
        .from("issues")
        .select(
          "id, series_id, issue_number, title, release_year, edition, rarity_weight, cover_url, created_at, series:series_id(id, slug, title, publisher, description, start_year, end_year, cover_url, created_at)"
        )
        .eq("series_id", issue.series_id)
        .neq("id", issue.id)
        .order("issue_number", { ascending: true })
        .limit(4),
      supabase.auth.getUser(),
      supabase.rpc("get_issue_community_photos", { p_issue_id: issue.id }),
    ]);

  const relatedIssues = ((relatedRaw ?? []) as unknown as RawIssue[]).map(
    mapIssue
  );
  const communityPhotos = (communityRaw ?? []) as CommunityVerifiedPhoto[];

  const user = authData.user;
  let userCollection: UserCollectionRecord | null = null;
  let inWishlist = false;
  let currentUsername: string | null = null;

  if (user) {
    const [{ data: colData }, { data: wishData }, { data: profileData }] =
      await Promise.all([
        supabase
          .from("user_collections")
          .select(COLLECTION_SELECT_FIELDS)
          .eq("user_id", user.id)
          .eq("issue_id", issue.id)
          .maybeSingle(),
        supabase
          .from("wishlists")
          .select("id")
          .eq("user_id", user.id)
          .eq("issue_id", issue.id)
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("username")
          .eq("id", user.id)
          .maybeSingle(),
      ]);

    userCollection = (colData as UserCollectionRecord | null) ?? null;
    inWishlist = Boolean(wishData);
    currentUsername =
      profileData?.username ?? user.email?.split("@")[0] ?? "Συλλέκτης";
  }

  return {
    issue,
    series,
    relatedIssues,
    userCollection,
    inWishlist,
    isAuthenticated: Boolean(user),
    currentUserId: user?.id ?? null,
    currentUsername,
    communityPhotos,
  };
}

export async function fetchUserProfileDashboard(): Promise<{
  userId: string;
  email: string | null;
  profile: UserProfile | null;
  badges: BadgeKey[];
  collectionItems: ProfileCollectionItem[];
  wishlistItems: ProfileWishlistItem[];
  seriesProgress: SeriesProgressItem[];
  totalCatalogIssues: number;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [
    { data: profileData },
    { data: badgesData },
    { data: collectionRaw },
    { data: wishlistRaw },
    seriesWithCounts,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, avatar_url, role, points, created_at")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("user_badges")
      .select("badge_key")
      .eq("user_id", user.id)
      .eq("is_active", true),
    supabase
      .from("user_collections")
      .select(
        `${COLLECTION_SELECT_FIELDS}, issues:issue_id(id, series_id, issue_number, title, release_year, edition, rarity_weight, cover_url, created_at, series:series_id(id, slug, title, publisher, description, start_year, end_year, cover_url, created_at))`
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("wishlists")
      .select(
        "id, created_at, issues:issue_id(id, series_id, issue_number, title, release_year, edition, rarity_weight, cover_url, created_at, series:series_id(id, slug, title, publisher, description, start_year, end_year, cover_url, created_at))"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    fetchAllSeriesWithCounts(),
  ]);

  interface RawColJoin extends UserCollectionRecord {
    issues: RawIssue | RawIssue[] | null;
  }

  interface RawWishJoin {
    id: string;
    created_at: string;
    issues: RawIssue | RawIssue[] | null;
  }

  const collectionItems: ProfileCollectionItem[] = [];
  for (const row of (collectionRaw ?? []) as unknown as RawColJoin[]) {
    const rawIssue = Array.isArray(row.issues) ? row.issues[0] : row.issues;
    if (!rawIssue) continue;
    collectionItems.push({
      record: {
        id: row.id,
        user_id: row.user_id,
        issue_id: row.issue_id,
        condition: row.condition,
        verification_status: row.verification_status,
        photo_url: row.photo_url,
        photo_hash: row.photo_hash,
        verification_code: row.verification_code,
        verification_note: row.verification_note,
        verified_at: row.verified_at,
        notes: row.notes,
        for_trade: row.for_trade,
        created_at: row.created_at,
      },
      issue: mapIssue(rawIssue),
    });
  }

  const wishlistItems: ProfileWishlistItem[] = [];
  for (const row of (wishlistRaw ?? []) as unknown as RawWishJoin[]) {
    const rawIssue = Array.isArray(row.issues) ? row.issues[0] : row.issues;
    if (!rawIssue) continue;
    wishlistItems.push({
      id: row.id,
      created_at: row.created_at,
      issue: mapIssue(rawIssue),
    });
  }

  const seriesProgress: SeriesProgressItem[] = seriesWithCounts.map((series) => {
    const totalIssues = series.issueCount ?? 0;
    const ownedInSeries = collectionItems.filter(
      (item) => item.issue.series_id === series.id
    );
    const ownedCount = ownedInSeries.length;
    const verifiedCount = ownedInSeries.filter(
      (item) => item.record.verification_status === "verified"
    ).length;
    const percent =
      totalIssues > 0 ? Math.round((ownedCount / totalIssues) * 100) : 0;

    return {
      series,
      totalIssues,
      ownedCount,
      verifiedCount,
      percent,
    };
  });

  const totalCatalogIssues = seriesWithCounts.reduce(
    (sum, s) => sum + (s.issueCount ?? 0),
    0
  );

  const badges = (badgesData ?? []).map((b) => b.badge_key as BadgeKey);

  return {
    userId: user.id,
    email: user.email ?? null,
    profile: (profileData as UserProfile | null) ?? null,
    badges,
    collectionItems,
    wishlistItems,
    seriesProgress,
    totalCatalogIssues,
  };
}

export async function fetchLeaderboardData(): Promise<{
  collectors: LeaderboardCollectorRow[];
  seriesList: SeriesItem[];
}> {
  const supabase = await createClient();

  const [
    { data: profilesRaw },
    { data: badgesRaw },
    { data: statsRaw },
    seriesList,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, avatar_url, role, points, created_at")
      .order("points", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(100),
    supabase
      .from("user_badges")
      .select("user_id, badge_key")
      .eq("is_active", true),
    supabase
      .from("collector_series_stats")
      .select(
        "user_id, series_id, owned_count, verified_count, total_series_issues, completion_percent, verified_percent, series_points"
      ),
    fetchAllSeriesWithCounts(),
  ]);

  const seriesById = new Map<string, SeriesItem>();
  for (const s of seriesList) {
    seriesById.set(s.id, s);
  }

  const badgesByUser = new Map<string, BadgeKey[]>();
  for (const row of badgesRaw ?? []) {
    const list = badgesByUser.get(row.user_id) ?? [];
    list.push(row.badge_key as BadgeKey);
    badgesByUser.set(row.user_id, list);
  }

  const statsByUser = new Map<string, LeaderboardSeriesStat[]>();
  for (const row of statsRaw ?? []) {
    const s = seriesById.get(row.series_id);
    if (!s) continue;
    const list = statsByUser.get(row.user_id) ?? [];
    list.push({
      seriesId: row.series_id,
      seriesSlug: s.slug,
      seriesTitle: s.title,
      ownedCount: row.owned_count,
      verifiedCount: row.verified_count,
      totalSeriesIssues: row.total_series_issues,
      completionPercent: row.completion_percent,
      verifiedPercent: row.verified_percent,
      seriesPoints: row.series_points,
    });
    statsByUser.set(row.user_id, list);
  }

  const collectors: LeaderboardCollectorRow[] = (
    (profilesRaw ?? []) as UserProfile[]
  ).map((p) => {
    const userStats = statsByUser.get(p.id) ?? [];
    const totalOwned = userStats.reduce((sum, st) => sum + st.ownedCount, 0);
    const totalVerified = userStats.reduce(
      (sum, st) => sum + st.verifiedCount,
      0
    );

    const seriesStatsMap: Record<string, LeaderboardSeriesStat> = {};
    let topSeries: LeaderboardCollectorRow["topSeries"] = null;

    for (const st of userStats) {
      seriesStatsMap[st.seriesSlug] = st;
      if (
        st.ownedCount > 0 &&
        (!topSeries || st.completionPercent > topSeries.percent)
      ) {
        topSeries = {
          slug: st.seriesSlug,
          title: st.seriesTitle,
          percent: st.completionPercent,
        };
      }
    }

    return {
      id: p.id,
      username: p.username ?? "Συλλέκτης",
      avatar_url: p.avatar_url,
      role: p.role,
      points: p.points,
      totalOwned,
      totalVerified,
      topSeries,
      badges: badgesByUser.get(p.id) ?? [],
      seriesStats: seriesStatsMap,
    };
  });

  return { collectors, seriesList };
}

export async function fetchPublicCollectorProfile(usernameParam: string): Promise<{
  profile: UserProfile;
  badges: BadgeKey[];
  seriesStats: LeaderboardSeriesStat[];
  tradeItems: PublicTradeItem[];
  verifiedPhotos: PublicVerifiedItem[];
  currentUserId: string | null;
} | null> {
  const supabase = await createClient();
  const decodedUsername = decodeURIComponent(usernameParam).trim();
  if (!decodedUsername) return null;

  const { data: profileRaw } = await supabase
    .from("profiles")
    .select("id, username, avatar_url, role, points, created_at")
    .ilike("username", decodedUsername)
    .maybeSingle();

  if (!profileRaw) return null;
  const profile = profileRaw as UserProfile;

  const [
    { data: badgesRaw },
    { data: statsRaw },
    { data: tradesRaw },
    { data: verifiedRaw },
    seriesList,
    { data: authData },
  ] = await Promise.all([
    supabase
      .from("user_badges")
      .select("badge_key")
      .eq("user_id", profile.id)
      .eq("is_active", true),
    supabase
      .from("collector_series_stats")
      .select(
        "series_id, owned_count, verified_count, total_series_issues, completion_percent, verified_percent, series_points"
      )
      .eq("user_id", profile.id),
    supabase
      .from("public_trade_listings")
      .select(
        "collection_id, condition, verification_status, photo_url, issues:issue_id(id, series_id, issue_number, title, release_year, edition, rarity_weight, cover_url, created_at, series:series_id(id, slug, title, publisher, description, start_year, end_year, cover_url, created_at))"
      )
      .eq("user_id", profile.id)
      .eq("is_active", true)
      .order("updated_at", { ascending: false }),
    supabase
      .from("verified_issue_photos")
      .select(
        "collection_id, condition, photo_url, for_trade, verified_at, issues:issue_id(id, series_id, issue_number, title, release_year, edition, rarity_weight, cover_url, created_at, series:series_id(id, slug, title, publisher, description, start_year, end_year, cover_url, created_at))"
      )
      .eq("user_id", profile.id)
      .eq("is_active", true)
      .order("verified_at", { ascending: false }),
    fetchAllSeriesWithCounts(),
    supabase.auth.getUser(),
  ]);

  const seriesById = new Map(seriesList.map((s) => [s.id, s]));

  const seriesStats: LeaderboardSeriesStat[] = seriesList.map((s) => {
    const found = (statsRaw ?? []).find((r) => r.series_id === s.id);
    return {
      seriesId: s.id,
      seriesSlug: s.slug,
      seriesTitle: s.title,
      ownedCount: found?.owned_count ?? 0,
      verifiedCount: found?.verified_count ?? 0,
      totalSeriesIssues: found?.total_series_issues ?? s.issueCount ?? 0,
      completionPercent: found?.completion_percent ?? 0,
      verifiedPercent: found?.verified_percent ?? 0,
      seriesPoints: found?.series_points ?? 0,
    };
  });

  interface RawTradeJoin {
    collection_id: string;
    condition: CollectionCondition;
    verification_status: VerificationStatus;
    photo_url: string | null;
    issues: RawIssue | RawIssue[] | null;
  }

  const tradeItems: PublicTradeItem[] = [];
  for (const row of (tradesRaw ?? []) as unknown as RawTradeJoin[]) {
    const rawIssue = Array.isArray(row.issues) ? row.issues[0] : row.issues;
    if (!rawIssue) continue;
    tradeItems.push({
      collection_id: row.collection_id,
      condition: row.condition,
      verification_status: row.verification_status,
      photo_url: row.photo_url,
      issue: mapIssue(rawIssue),
    });
  }

  interface RawVerifiedJoin {
    collection_id: string;
    condition: CollectionCondition;
    photo_url: string;
    for_trade: boolean;
    verified_at: string;
    issues: RawIssue | RawIssue[] | null;
  }

  const verifiedPhotos: PublicVerifiedItem[] = [];
  for (const row of (verifiedRaw ?? []) as unknown as RawVerifiedJoin[]) {
    const rawIssue = Array.isArray(row.issues) ? row.issues[0] : row.issues;
    if (!rawIssue) continue;
    // keep seriesById referenced for lint cleanliness
    if (!seriesById.has(rawIssue.series_id)) continue;
    verifiedPhotos.push({
      collection_id: row.collection_id,
      condition: row.condition,
      photo_url: row.photo_url,
      for_trade: row.for_trade,
      verified_at: row.verified_at,
      issue: mapIssue(rawIssue),
    });
  }

  return {
    profile,
    badges: (badgesRaw ?? []).map((b) => b.badge_key as BadgeKey),
    seriesStats,
    tradeItems,
    verifiedPhotos,
    currentUserId: authData.user?.id ?? null,
  };
}

const BADGE_PRIORITY: BadgeKey[] = [
  "top_collector",
  "series_master",
  "archivist",
  "first_steps",
];

function pickTopBadge(keys: BadgeKey[] | undefined): BadgeKey | null {
  if (!keys || keys.length === 0) return null;
  for (const key of BADGE_PRIORITY) {
    if (keys.includes(key)) return key;
  }
  return keys[0];
}

export async function fetchChatData(): Promise<{
  channels: ChatChannelRecord[];
  messagesByChannel: Record<string, ChatMessageRecord[]>;
}> {
  const supabase = await createClient();

  const [{ data: channelsData }, { data: messagesData }, { data: badgesData }] =
    await Promise.all([
      supabase
        .from("chat_channels")
        .select("id, slug, name, description, created_at")
        .order("created_at", { ascending: true }),
      supabase
        .from("chat_messages")
        .select(
          "id, channel_id, user_id, content, created_at, profiles:user_id(username, role)"
        )
        .order("created_at", { ascending: true })
        .limit(200),
      supabase
        .from("user_badges")
        .select("user_id, badge_key")
        .eq("is_active", true),
    ]);

  const badgesByUser = new Map<string, BadgeKey[]>();
  for (const row of badgesData ?? []) {
    const list = badgesByUser.get(row.user_id) ?? [];
    list.push(row.badge_key as BadgeKey);
    badgesByUser.set(row.user_id, list);
  }

  const channels = (channelsData ?? []) as ChatChannelRecord[];
  const messagesByChannel: Record<string, ChatMessageRecord[]> = {};
  for (const ch of channels) {
    messagesByChannel[ch.id] = [];
  }

  interface RawMsg {
    id: string;
    channel_id: string;
    user_id: string;
    content: string;
    created_at: string;
    profiles:
      | { username: string | null; role: string }
      | { username: string | null; role: string }[]
      | null;
  }

  for (const raw of (messagesData ?? []) as unknown as RawMsg[]) {
    const prof = Array.isArray(raw.profiles) ? raw.profiles[0] : raw.profiles;
    const mapped: ChatMessageRecord = {
      id: raw.id,
      channel_id: raw.channel_id,
      user_id: raw.user_id,
      content: raw.content,
      created_at: raw.created_at,
      authorUsername: prof?.username ?? "Συλλέκτης",
      authorRole: prof?.role ?? "user",
      authorBadge: pickTopBadge(badgesByUser.get(raw.user_id)),
    };
    if (!messagesByChannel[raw.channel_id]) {
      messagesByChannel[raw.channel_id] = [];
    }
    messagesByChannel[raw.channel_id].push(mapped);
  }

  return { channels, messagesByChannel };
}

export async function fetchUserCatalogSubmissions(): Promise<
  CatalogSubmissionRecord[]
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("catalog_submissions")
    .select(
      "id, user_id, submission_type, series_id, series_title, publisher, issue_number, issue_title, release_year, edition, notes, status, review_note, created_at"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30);

  return (data ?? []) as CatalogSubmissionRecord[];
}

export async function fetchAdminDashboardData(): Promise<{
  submissions: CatalogSubmissionRecord[];
  disputes: AdminDisputeRecord[];
  chatReports: AdminChatReportRecord[];
}> {
  const supabase = await createClient();

  const [
    { data: submissionsRaw },
    { data: disputesRaw },
    { data: chatReportsRaw },
  ] = await Promise.all([
    supabase
      .from("catalog_submissions")
      .select(
        "id, user_id, submission_type, series_id, series_title, publisher, issue_number, issue_title, release_year, edition, notes, status, review_note, created_at, profiles:user_id(username)"
      )
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("condition_disputes")
      .select(
        "id, collection_item_id, reporter_id, reason, status, created_at, reporter:reporter_id(username), collection:collection_item_id(id, condition, verification_status, photo_url, owner:user_id(username), issue:issue_id(id, issue_number, title, series:series_id(title)))"
      )
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("chat_message_reports")
      .select(
        "id, message_id, reason, status, created_at, reporter:reporter_id(username), message:message_id(content, author:user_id(username), channel:channel_id(name))"
      )
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  interface RawSubmission {
    id: string;
    user_id: string;
    submission_type: SubmissionType;
    series_id: string | null;
    series_title: string;
    publisher: string | null;
    issue_number: number | null;
    issue_title: string | null;
    release_year: number | null;
    edition: string | null;
    notes: string | null;
    status: SubmissionStatus;
    review_note: string | null;
    created_at: string;
    profiles:
      | { username: string | null }
      | { username: string | null }[]
      | null;
  }

  const submissions: CatalogSubmissionRecord[] = (
    (submissionsRaw ?? []) as unknown as RawSubmission[]
  ).map((row) => {
    const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      user_id: row.user_id,
      submission_type: row.submission_type,
      series_id: row.series_id,
      series_title: row.series_title,
      publisher: row.publisher,
      issue_number: row.issue_number,
      issue_title: row.issue_title,
      release_year: row.release_year,
      edition: row.edition,
      notes: row.notes,
      status: row.status,
      review_note: row.review_note,
      created_at: row.created_at,
      submitterUsername: prof?.username ?? "Συλλέκτης",
    };
  });

  const pickOne = <T,>(v: T | T[] | null | undefined): T | null =>
    Array.isArray(v) ? v[0] ?? null : v ?? null;

  interface RawDispute {
    id: string;
    collection_item_id: string;
    reporter_id: string;
    reason: string;
    status: DisputeStatus;
    created_at: string;
    reporter: { username: string | null } | { username: string | null }[] | null;
    collection:
      | {
          id: string;
          condition: CollectionCondition;
          verification_status: VerificationStatus;
          photo_url: string | null;
          owner:
            | { username: string | null }
            | { username: string | null }[]
            | null;
          issue:
            | {
                id: string;
                issue_number: number;
                title: string;
                series:
                  | { title: string }
                  | { title: string }[]
                  | null;
              }
            | {
                id: string;
                issue_number: number;
                title: string;
                series:
                  | { title: string }
                  | { title: string }[]
                  | null;
              }[]
            | null;
        }
      | null;
  }

  const disputes: AdminDisputeRecord[] = [];
  for (const row of (disputesRaw ?? []) as unknown as RawDispute[]) {
    const col = pickOne(row.collection);
    const issue = pickOne(col?.issue);
    const series = pickOne(issue?.series);
    const reporter = pickOne(row.reporter);
    const owner = pickOne(col?.owner);

    disputes.push({
      id: row.id,
      collection_item_id: row.collection_item_id,
      reporter_id: row.reporter_id,
      reporterUsername: reporter?.username ?? "Συλλέκτης",
      ownerUsername: owner?.username ?? "Συλλέκτης",
      reason: row.reason,
      status: row.status,
      created_at: row.created_at,
      issueId: issue?.id ?? "",
      issueLabel: issue
        ? `${series?.title ?? "Σειρά"} #${issue.issue_number} — ${issue.title}`
        : "Τεύχος",
      declaredCondition: col?.condition ?? "very_fine",
      verificationStatus: col?.verification_status ?? "pending",
      photoUrl: col?.photo_url ?? null,
    });
  }

  interface RawChatReport {
    id: string;
    message_id: string;
    reason: string;
    status: "open" | "reviewed" | "dismissed";
    created_at: string;
    reporter: { username: string | null } | { username: string | null }[] | null;
    message:
      | {
          content: string;
          author:
            | { username: string | null }
            | { username: string | null }[]
            | null;
          channel: { name: string } | { name: string }[] | null;
        }
      | null;
  }

  const chatReports: AdminChatReportRecord[] = [];
  for (const row of (chatReportsRaw ?? []) as unknown as RawChatReport[]) {
    const reporter = pickOne(row.reporter);
    const msg = pickOne(row.message);
    const author = pickOne(msg?.author);
    const channel = pickOne(msg?.channel);

    chatReports.push({
      id: row.id,
      message_id: row.message_id,
      reporterUsername: reporter?.username ?? "Συλλέκτης",
      authorUsername: author?.username ?? "Συλλέκτης",
      channelName: channel?.name ?? "Κανάλι",
      messageContent: msg?.content ?? "(Διαγραμμένο μήνυμα)",
      reason: row.reason,
      status: row.status,
      created_at: row.created_at,
    });
  }

  return { submissions, disputes, chatReports };
}
