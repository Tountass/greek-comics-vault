import { cache } from "react";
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
  RarityConfidence,
  RaritySuggestionRecord,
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

interface RawSeriesBrief {
  slug: string;
  title: string;
  publisher: string;
}

interface RawIssue {
  id: string;
  series_id: string;
  issue_number: number;
  title: string;
  release_year: number;
  edition: string | null;
  rarity_weight: number;
  rarity_confidence?: string | null;
  rarity_note?: string | null;
  cover_url: string | null;
  created_at: string;
  series: RawSeriesBrief | RawSeriesBrief[] | null;
}

interface RawIssueFullSeries extends Omit<RawIssue, "series"> {
  series: RawSeries | RawSeries[] | null;
}

const COLLECTION_SELECT_FIELDS =
  "id, user_id, issue_id, condition, verification_status, photo_url, photo_hash, verification_code, verification_note, verified_at, notes, for_trade, created_at";

const ISSUE_LIST_SELECT =
  "id, series_id, issue_number, title, release_year, edition, rarity_weight, rarity_confidence, rarity_note, cover_url, created_at, series:series_id(slug, title, publisher)";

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
  "megalos-miky": {
    accentColor: "#B8332A",
    badgeLabel: "ΜΗΝΙΑΙΟ DISNEY",
    category: "Disney",
    coverBg: "#FCE8B2",
    coverAccent: "#2A6F4E",
  },
  mplek: {
    accentColor: "#1E4E79",
    badgeLabel: "ΠΕΡΙΠΕΤΕΙΑ",
    category: "Περιπέτεια",
    coverBg: "#F4E5C8",
    coverAccent: "#C83E2B",
  },
  "megalos-mplek": {
    accentColor: "#163B5C",
    badgeLabel: "ΜΗΝΙΑΙΟ ΜΠΛΕΚ",
    category: "Περιπέτεια",
    coverBg: "#ECE0CA",
    coverAccent: "#D99B26",
  },
  zagkor: {
    accentColor: "#9E2A2B",
    badgeLabel: "BONELLI",
    category: "Bonelli",
    coverBg: "#F6DFB9",
    coverAccent: "#2A6F4E",
  },
  peripeteia: {
    accentColor: "#2A6F4E",
    badgeLabel: "ΕΒΔΟΜΑΔΙΑΙΑ ΔΡΑΣΗ",
    category: "Περιπέτεια",
    coverBg: "#E6EFEA",
    coverAccent: "#C83E2B",
  },
  omprax: {
    accentColor: "#8C4A1C",
    badgeLabel: "ΚΛΑΣΙΚΟ ΓΟΥΕΣΤΕΡΝ",
    category: "Bonelli",
    coverBg: "#F3E4CC",
    coverAccent: "#1E4E79",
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
    rarity_confidence: (raw.rarity_confidence as RarityConfidence) || "low",
    rarity_note: raw.rarity_note ?? null,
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

/**
 * Deduplicated per-request auth user lookup (eliminates redundant network RTTs
 * between layout.tsx and page.tsx Server Components).
 */
const getCachedAuthUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

export const getCurrentUserProfile = cache(async (): Promise<{
  id: string;
  email: string | null;
  profile: UserProfile | null;
} | null> => {
  const user = await getCachedAuthUser();
  if (!user) return null;

  const supabase = await createClient();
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
});

export const fetchUserIssueStatuses = cache(
  async (): Promise<UserIssueStatusSummary> => {
    const user = await getCachedAuthUser();
    if (!user) {
      return {
        ownedIssueIds: [],
        wishlistIssueIds: [],
        verifiedIssueIds: [],
      };
    }

    const supabase = await createClient();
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
);

export const fetchAllSeriesWithCounts = cache(
  async (): Promise<SeriesItem[]> => {
    const supabase = await createClient();

    const [{ data: seriesData }, { data: countsData }] = await Promise.all([
      supabase
        .from("series")
        .select(
          "id, slug, title, publisher, description, start_year, end_year, cover_url, created_at"
        )
        .order("start_year", { ascending: true }),
      supabase.rpc("get_series_issue_counts"),
    ]);

    const counts = new Map<string, number>();
    for (const row of (countsData ?? []) as {
      series_id: string;
      issue_count: number;
    }[]) {
      counts.set(row.series_id, Number(row.issue_count));
    }

    return ((seriesData ?? []) as RawSeries[]).map((s) =>
      mapSeries(s, counts.get(s.id) ?? 0)
    );
  }
);

export type CatalogSortOption =
  | "default"
  | "issue_asc"
  | "issue_desc"
  | "rarity_desc"
  | "rarity_asc"
  | "year_asc"
  | "year_desc";

export type RarityFilterOption =
  | "all"
  | "very_rare"
  | "rare"
  | "uncommon"
  | "common";

export interface PaginatedIssuesResult {
  issues: IssueItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface FetchIssuesPageParams {
  page?: number;
  pageSize?: number;
  seriesId?: string | null;
  year?: number | null;
  search?: string | null;
  matchingSeriesIds?: string[];
  rarity?: RarityFilterOption;
  minIssue?: number | null;
  maxIssue?: number | null;
  sort?: CatalogSortOption;
  sortOrder?: "asc" | "desc";
}

function sanitizePostgrestLike(input: string): string {
  return input
    .replace(/[%_,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const fetchDistinctIssueYears = cache(
  async (seriesId?: string | null): Promise<number[]> => {
    const supabase = await createClient();
    const { data } = await supabase.rpc("get_distinct_issue_years", {
      p_series_id: seriesId ?? null,
    });

    return ((data ?? []) as { release_year: number }[])
      .map((row) => Number(row.release_year))
      .filter((y) => Number.isFinite(y));
  }
);

export const fetchSeriesIssueBounds = cache(
  async (
    seriesId: string
  ): Promise<{ minNumber: number; maxNumber: number }> => {
    const supabase = await createClient();
    const [{ data: minRow }, { data: maxRow }] = await Promise.all([
      supabase
        .from("issues")
        .select("issue_number")
        .eq("series_id", seriesId)
        .order("issue_number", { ascending: true, nullsFirst: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("issues")
        .select("issue_number")
        .eq("series_id", seriesId)
        .order("issue_number", { ascending: false, nullsFirst: false })
        .limit(1)
        .maybeSingle(),
    ]);

    return {
      minNumber: minRow?.issue_number ?? 1,
      maxNumber: maxRow?.issue_number ?? 1,
    };
  }
);

export async function findIssuePageInSeries(
  seriesId: string,
  targetIssueNumber: number,
  pageSize = 24,
  sort: CatalogSortOption = "issue_asc"
): Promise<{ found: boolean; page: number }> {
  if (!Number.isInteger(targetIssueNumber) || targetIssueNumber <= 0) {
    return { found: false, page: 1 };
  }

  const supabase = await createClient();
  const { data: exact } = await supabase
    .from("issues")
    .select("id, issue_number")
    .eq("series_id", seriesId)
    .eq("issue_number", targetIssueNumber)
    .maybeSingle();

  if (!exact) {
    return { found: false, page: 1 };
  }

  // Count how many issues precede targetIssueNumber in issue_asc / issue_desc order
  const isDesc = sort === "issue_desc";
  const countQuery = supabase
    .from("issues")
    .select("id", { count: "exact", head: true })
    .eq("series_id", seriesId);

  const { count } = isDesc
    ? await countQuery.gt("issue_number", targetIssueNumber)
    : await countQuery.lt("issue_number", targetIssueNumber);

  const position = count ?? 0;
  return {
    found: true,
    page: Math.floor(position / pageSize) + 1,
  };
}

export async function fetchCatalogIssuesPage(
  params: FetchIssuesPageParams = {}
): Promise<PaginatedIssuesResult> {
  const pageSize = Math.max(1, Math.min(100, params.pageSize ?? 24));
  const requestedPage = Math.max(1, Math.floor(params.page ?? 1));

  const supabase = await createClient();
  let query = supabase
    .from("issues")
    .select(ISSUE_LIST_SELECT, { count: "exact" });

  if (params.seriesId) {
    query = query.eq("series_id", params.seriesId);
  }

  if (params.year && Number.isFinite(params.year)) {
    query = query.eq("release_year", params.year);
  }

  if (params.minIssue && Number.isFinite(params.minIssue)) {
    query = query.gte("issue_number", params.minIssue);
  }

  if (params.maxIssue && Number.isFinite(params.maxIssue)) {
    query = query.lte("issue_number", params.maxIssue);
  }

  if (params.rarity && params.rarity !== "all") {
    switch (params.rarity) {
      case "very_rare":
        query = query.gte("rarity_weight", 5);
        break;
      case "rare":
        query = query.eq("rarity_weight", 4);
        break;
      case "uncommon":
        query = query.in("rarity_weight", [2, 3]);
        break;
      case "common":
        query = query.lte("rarity_weight", 1);
        break;
    }
  }

  const rawSearch = params.search?.trim() ?? "";
  if (rawSearch) {
    const cleaned = sanitizePostgrestLike(rawSearch);
    const numericCandidate = rawSearch.replace(/^#/, "").trim();
    const parsedNum = /^\d+$/.test(numericCandidate)
      ? Number.parseInt(numericCandidate, 10)
      : null;

    const orFilters: string[] = [];
    if (cleaned) {
      orFilters.push(`title.ilike.%${cleaned}%`);
      orFilters.push(`edition.ilike.%${cleaned}%`);
    }
    if (parsedNum !== null && Number.isFinite(parsedNum)) {
      orFilters.push(`issue_number.eq.${parsedNum}`);
      if (parsedNum >= 1900 && parsedNum <= 2100) {
        orFilters.push(`release_year.eq.${parsedNum}`);
      }
    }
    if (
      !params.seriesId &&
      params.matchingSeriesIds &&
      params.matchingSeriesIds.length > 0
    ) {
      orFilters.push(`series_id.in.(${params.matchingSeriesIds.join(",")})`);
    }

    if (orFilters.length > 0) {
      query = query.or(orFilters.join(","));
    }
  }

  // Deterministic ordering with explicit tie-breakers & nullsFirst: false
  const effectiveSort: CatalogSortOption =
    params.sort && params.sort !== "default"
      ? params.sort
      : params.seriesId
      ? params.sortOrder === "desc"
        ? "issue_desc"
        : "issue_asc"
      : params.sortOrder === "desc"
      ? "year_desc"
      : "year_asc";

  switch (effectiveSort) {
    case "rarity_desc":
      query = query
        .order("rarity_weight", { ascending: false, nullsFirst: false })
        .order("issue_number", { ascending: true, nullsFirst: false })
        .order("title", { ascending: true, nullsFirst: false })
        .order("id", { ascending: true });
      break;
    case "rarity_asc":
      query = query
        .order("rarity_weight", { ascending: true, nullsFirst: false })
        .order("issue_number", { ascending: true, nullsFirst: false })
        .order("title", { ascending: true, nullsFirst: false })
        .order("id", { ascending: true });
      break;
    case "issue_desc":
      query = query
        .order("issue_number", { ascending: false, nullsFirst: false })
        .order("release_year", { ascending: false, nullsFirst: false })
        .order("id", { ascending: true });
      break;
    case "issue_asc":
      query = query
        .order("issue_number", { ascending: true, nullsFirst: false })
        .order("release_year", { ascending: true, nullsFirst: false })
        .order("id", { ascending: true });
      break;
    case "year_desc":
      query = query
        .order("release_year", { ascending: false, nullsFirst: false })
        .order("issue_number", { ascending: false, nullsFirst: false })
        .order("id", { ascending: true });
      break;
    case "year_asc":
    default:
      query = query
        .order("release_year", { ascending: true, nullsFirst: false })
        .order("issue_number", { ascending: true, nullsFirst: false })
        .order("id", { ascending: true });
      break;
  }

  const from = (requestedPage - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, count } = await query.range(from, to);

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(requestedPage, totalPages);

  // If requestedPage was beyond totalPages and results exist, re-fetch last valid page
  if (requestedPage > totalPages && totalCount > 0) {
    return fetchCatalogIssuesPage({ ...params, page: totalPages });
  }

  return {
    issues: ((data ?? []) as unknown as RawIssue[]).map(mapIssue),
    totalCount,
    page: safePage,
    pageSize,
    totalPages,
  };
}

export async function fetchAllIssues(): Promise<IssueItem[]> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("issues")
    .select(ISSUE_LIST_SELECT)
    .order("release_year", { ascending: true })
    .order("issue_number", { ascending: true });

  return ((data ?? []) as unknown as RawIssue[]).map(mapIssue);
}

export async function fetchRecentIssues(limit = 6): Promise<IssueItem[]> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("issues")
    .select(ISSUE_LIST_SELECT)
    .order("created_at", { ascending: false })
    .order("rarity_weight", { ascending: false })
    .limit(limit);

  return ((data ?? []) as unknown as RawIssue[]).map(mapIssue);
}

export const fetchSeriesHeaderBySlug = cache(
  async (slug: string): Promise<SeriesItem | null> => {
    const supabase = await createClient();

    const [{ data: seriesRaw }, { data: countsData }] = await Promise.all([
      supabase
        .from("series")
        .select(
          "id, slug, title, publisher, description, start_year, end_year, cover_url, created_at"
        )
        .eq("slug", slug)
        .maybeSingle(),
      supabase.rpc("get_series_issue_counts"),
    ]);

    if (!seriesRaw) return null;

    const match = (
      (countsData ?? []) as { series_id: string; issue_count: number }[]
    ).find((r) => r.series_id === seriesRaw.id);

    return mapSeries(seriesRaw as RawSeries, Number(match?.issue_count ?? 0));
  }
);

export const fetchSeriesBySlug = cache(
  async (
    slug: string
  ): Promise<{
    series: SeriesItem | null;
    issues: IssueItem[];
  }> => {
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
        "id, series_id, issue_number, title, release_year, edition, rarity_weight, rarity_confidence, rarity_note, cover_url, created_at"
      )
      .eq("series_id", seriesRaw.id)
      .order("issue_number", { ascending: true });

    const seriesBrief: RawSeriesBrief = {
      slug: seriesRaw.slug,
      title: seriesRaw.title,
      publisher: seriesRaw.publisher,
    };

    const issues = (issuesRaw ?? []).map((row) =>
      mapIssue({ ...row, series: seriesBrief })
    );
    const series = mapSeries(seriesRaw as RawSeries, issues.length);

    return { series, issues };
  }
);

export const fetchIssueDetail = cache(
  async (
    id: string
  ): Promise<{
    issue: IssueItem | null;
    series: SeriesItem | null;
    relatedIssues: IssueItem[];
    userCollection: UserCollectionRecord | null;
    inWishlist: boolean;
    isAuthenticated: boolean;
    currentUserId: string | null;
    currentUsername: string | null;
    communityPhotos: CommunityVerifiedPhoto[];
  }> => {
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

    const supabase = await createClient();
    const { data: rawIssue } = await supabase
      .from("issues")
      .select(
        "id, series_id, issue_number, title, release_year, edition, rarity_weight, rarity_confidence, rarity_note, cover_url, created_at, series:series_id(id, slug, title, publisher, description, start_year, end_year, cover_url, created_at)"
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

    const typedRaw = rawIssue as unknown as RawIssueFullSeries;
    const rawSeries = Array.isArray(typedRaw.series)
      ? typedRaw.series[0]
      : typedRaw.series;
    const series = rawSeries ? mapSeries(rawSeries) : null;
    const seriesBrief: RawSeriesBrief | null = rawSeries
      ? {
          slug: rawSeries.slug,
          title: rawSeries.title,
          publisher: rawSeries.publisher,
        }
      : null;

    const issue = mapIssue({ ...typedRaw, series: seriesBrief });

    const [{ data: relatedRaw }, authProfile, { data: communityRaw }] =
      await Promise.all([
        supabase
          .from("issues")
          .select(
            "id, series_id, issue_number, title, release_year, edition, rarity_weight, rarity_confidence, rarity_note, cover_url, created_at"
          )
          .eq("series_id", issue.series_id)
          .neq("id", issue.id)
          .order("issue_number", { ascending: true })
          .limit(4),
        getCurrentUserProfile(),
        supabase.rpc("get_issue_community_photos", { p_issue_id: issue.id }),
      ]);

    const relatedIssues = (relatedRaw ?? []).map((row) =>
      mapIssue({ ...row, series: seriesBrief })
    );
    const communityPhotos = (communityRaw ?? []) as CommunityVerifiedPhoto[];

    let userCollection: UserCollectionRecord | null = null;
    let inWishlist = false;
    let currentUsername: string | null = null;

    if (authProfile) {
      const [{ data: colData }, { data: wishData }] = await Promise.all([
        supabase
          .from("user_collections")
          .select(COLLECTION_SELECT_FIELDS)
          .eq("user_id", authProfile.id)
          .eq("issue_id", issue.id)
          .maybeSingle(),
        supabase
          .from("wishlists")
          .select("id")
          .eq("user_id", authProfile.id)
          .eq("issue_id", issue.id)
          .maybeSingle(),
      ]);

      userCollection = (colData as UserCollectionRecord | null) ?? null;
      inWishlist = Boolean(wishData);
      currentUsername =
        authProfile.profile?.username ??
        authProfile.email?.split("@")[0] ??
        "Συλλέκτης";
    }

    return {
      issue,
      series,
      relatedIssues,
      userCollection,
      inWishlist,
      isAuthenticated: Boolean(authProfile),
      currentUserId: authProfile?.id ?? null,
      currentUsername,
      communityPhotos,
    };
  }
);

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
  const authProfile = await getCurrentUserProfile();
  if (!authProfile) return null;

  const supabase = await createClient();

  const [
    { data: badgesData },
    { data: collectionRaw },
    { data: wishlistRaw },
    seriesWithCounts,
  ] = await Promise.all([
    supabase
      .from("user_badges")
      .select("badge_key")
      .eq("user_id", authProfile.id)
      .eq("is_active", true),
    supabase
      .from("user_collections")
      .select(`${COLLECTION_SELECT_FIELDS}, issues:issue_id(${ISSUE_LIST_SELECT})`)
      .eq("user_id", authProfile.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("wishlists")
      .select(`id, created_at, issues:issue_id(${ISSUE_LIST_SELECT})`)
      .eq("user_id", authProfile.id)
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
    userId: authProfile.id,
    email: authProfile.email,
    profile: authProfile.profile,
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
  }).filter((collector) => collector.totalVerified >= 1);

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
    currentUser,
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
        `collection_id, condition, verification_status, photo_url, issues:issue_id(${ISSUE_LIST_SELECT})`
      )
      .eq("user_id", profile.id)
      .eq("is_active", true)
      .order("updated_at", { ascending: false }),
    supabase
      .from("verified_issue_photos")
      .select(
        `collection_id, condition, photo_url, for_trade, verified_at, issues:issue_id(${ISSUE_LIST_SELECT})`
      )
      .eq("user_id", profile.id)
      .eq("is_active", true)
      .order("verified_at", { ascending: false }),
    fetchAllSeriesWithCounts(),
    getCachedAuthUser(),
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
    currentUserId: currentUser?.id ?? null,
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
        .eq("is_active", true)
        .neq("slug", "bonelli")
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
  const user = await getCachedAuthUser();
  if (!user) return [];

  const supabase = await createClient();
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

export async function fetchUserRaritySuggestions(): Promise<
  RaritySuggestionRecord[]
> {
  const user = await getCachedAuthUser();
  if (!user) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("rarity_suggestions")
    .select(
      "id, user_id, issue_id, proposed_rarity_weight, reason, status, review_note, created_at, issue:issue_id(issue_number, title, rarity_weight, rarity_confidence, series:series_id(title, slug))"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30);

  const pickOne = <T,>(v: T | T[] | null | undefined): T | null =>
    Array.isArray(v) ? v[0] ?? null : v ?? null;

  interface RawUserRarityRow {
    id: string;
    user_id: string;
    issue_id: string;
    proposed_rarity_weight: number;
    reason: string;
    status: SubmissionStatus;
    review_note: string | null;
    created_at: string;
    issue:
      | {
          issue_number: number;
          title: string;
          rarity_weight: number;
          rarity_confidence: string;
          series: { title: string; slug: string } | { title: string; slug: string }[] | null;
        }
      | {
          issue_number: number;
          title: string;
          rarity_weight: number;
          rarity_confidence: string;
          series: { title: string; slug: string } | { title: string; slug: string }[] | null;
        }[]
      | null;
  }

  return ((data ?? []) as unknown as RawUserRarityRow[]).map((row) => {
    const issue = pickOne(row.issue);
    const series = pickOne(issue?.series);
    return {
      id: row.id,
      user_id: row.user_id,
      issue_id: row.issue_id,
      proposed_rarity_weight: row.proposed_rarity_weight,
      reason: row.reason,
      status: row.status,
      review_note: row.review_note,
      created_at: row.created_at,
      seriesTitle: series?.title ?? "Σειρά",
      seriesSlug: series?.slug ?? "",
      issueNumber: issue?.issue_number ?? 0,
      issueTitle: issue?.title ?? "Τεύχος",
      currentRarityWeight: issue?.rarity_weight ?? 1,
      currentRarityConfidence:
        (issue?.rarity_confidence as RarityConfidence) || "low",
    };
  });
}

export async function fetchAdminDashboardData(): Promise<{
  submissions: CatalogSubmissionRecord[];
  disputes: AdminDisputeRecord[];
  chatReports: AdminChatReportRecord[];
  raritySuggestions: RaritySuggestionRecord[];
  seriesList: SeriesItem[];
}> {
  const supabase = await createClient();

  const [
    { data: submissionsRaw },
    { data: disputesRaw },
    { data: chatReportsRaw },
    { data: raritySuggestionsRaw },
    seriesList,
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
    supabase
      .from("rarity_suggestions")
      .select(
        "id, user_id, issue_id, proposed_rarity_weight, reason, status, review_note, created_at, profiles:user_id(username), issue:issue_id(issue_number, title, rarity_weight, rarity_confidence, series:series_id(title, slug))"
      )
      .order("created_at", { ascending: false })
      .limit(100),
    fetchAllSeriesWithCounts(),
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
    reporter:
      | { username: string | null }
      | { username: string | null }[]
      | null;
    collection: {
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
            series: { title: string } | { title: string }[] | null;
          }
        | {
            id: string;
            issue_number: number;
            title: string;
            series: { title: string } | { title: string }[] | null;
          }[]
        | null;
    } | null;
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
    reporter:
      | { username: string | null }
      | { username: string | null }[]
      | null;
    message: {
      content: string;
      author:
        | { username: string | null }
        | { username: string | null }[]
        | null;
      channel: { name: string } | { name: string }[] | null;
    } | null;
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

  interface RawRaritySuggestion {
    id: string;
    user_id: string;
    issue_id: string;
    proposed_rarity_weight: number;
    reason: string;
    status: SubmissionStatus;
    review_note: string | null;
    created_at: string;
    profiles:
      | { username: string | null }
      | { username: string | null }[]
      | null;
    issue:
      | {
          issue_number: number;
          title: string;
          rarity_weight: number;
          rarity_confidence: string;
          series:
            | { title: string; slug: string }
            | { title: string; slug: string }[]
            | null;
        }
      | {
          issue_number: number;
          title: string;
          rarity_weight: number;
          rarity_confidence: string;
          series:
            | { title: string; slug: string }
            | { title: string; slug: string }[]
            | null;
        }[]
      | null;
  }

  const raritySuggestions: RaritySuggestionRecord[] = (
    (raritySuggestionsRaw ?? []) as unknown as RawRaritySuggestion[]
  ).map((row) => {
    const prof = pickOne(row.profiles);
    const issue = pickOne(row.issue);
    const series = pickOne(issue?.series);
    return {
      id: row.id,
      user_id: row.user_id,
      issue_id: row.issue_id,
      proposed_rarity_weight: row.proposed_rarity_weight,
      reason: row.reason,
      status: row.status,
      review_note: row.review_note,
      created_at: row.created_at,
      submitterUsername: prof?.username ?? "Συλλέκτης",
      seriesTitle: series?.title ?? "Σειρά",
      seriesSlug: series?.slug ?? "",
      issueNumber: issue?.issue_number ?? 0,
      issueTitle: issue?.title ?? "Τεύχος",
      currentRarityWeight: issue?.rarity_weight ?? 1,
      currentRarityConfidence:
        (issue?.rarity_confidence as RarityConfidence) || "low",
    };
  });

  return { submissions, disputes, chatReports, raritySuggestions, seriesList };
}
