export type ComicRarity =
  | "Κοινό"
  | "Ασυνήθιστο"
  | "Σπάνιο"
  | "Πολύ Σπάνιο";

export type RarityConfidence = "low" | "medium" | "high" | "verified";

export type CollectionCondition = "mint" | "very_fine" | "good" | "worn";

export type VerificationStatus = "declared" | "pending" | "verified";

export type BadgeKey =
  | "first_steps"
  | "archivist"
  | "series_master"
  | "top_collector";

export interface SeriesItem {
  id: string;
  slug: string;
  title: string;
  publisher: string;
  description: string;
  start_year: number;
  end_year: number | null;
  cover_url: string | null;
  created_at: string;
  issueCount?: number;
  accentColor: string;
  badgeLabel: string;
  category: string;
}

export interface IssueItem {
  id: string;
  series_id: string;
  issue_number: number;
  title: string;
  release_year: number;
  edition: string | null;
  rarity_weight: number;
  rarity_confidence: RarityConfidence;
  rarity_note: string | null;
  cover_url: string | null;
  created_at: string;
  seriesSlug: string;
  seriesTitle: string;
  publisher: string;
  rarity: ComicRarity;
  coverTheme: {
    bg: string;
    banner: string;
    accent: string;
    tagline: string;
  };
}

export interface UserProfile {
  id: string;
  username: string | null;
  avatar_url: string | null;
  role: "user" | "moderator" | "admin";
  points: number;
  created_at: string;
}

export interface UserCollectionRecord {
  id: string;
  user_id: string;
  issue_id: string;
  condition: CollectionCondition;
  verification_status: VerificationStatus;
  photo_url: string | null;
  photo_hash: string | null;
  verification_code: string | null;
  verification_note: string | null;
  verified_at: string | null;
  notes: string | null;
  for_trade: boolean;
  created_at: string;
}

export interface CommunityVerifiedPhoto {
  collection_id: string;
  user_id: string;
  username: string;
  condition: CollectionCondition;
  photo_url: string;
  verified_at: string | null;
  for_trade: boolean;
  reports_count: number;
}

export interface LeaderboardSeriesStat {
  seriesId: string;
  seriesSlug: string;
  seriesTitle: string;
  ownedCount: number;
  verifiedCount: number;
  totalSeriesIssues: number;
  completionPercent: number;
  verifiedPercent: number;
  seriesPoints: number;
}

export interface LeaderboardCollectorRow {
  id: string;
  username: string;
  avatar_url: string | null;
  role: "user" | "moderator" | "admin";
  points: number;
  totalOwned: number;
  totalVerified: number;
  topSeries: {
    slug: string;
    title: string;
    percent: number;
  } | null;
  badges: BadgeKey[];
  seriesStats: Record<string, LeaderboardSeriesStat>;
}

export interface PublicTradeItem {
  collection_id: string;
  condition: CollectionCondition;
  verification_status: VerificationStatus;
  photo_url: string | null;
  issue: IssueItem;
}

export interface PublicVerifiedItem {
  collection_id: string;
  condition: CollectionCondition;
  photo_url: string;
  for_trade: boolean;
  verified_at: string;
  issue: IssueItem;
}

export interface WishlistRecord {
  id: string;
  user_id: string;
  issue_id: string;
  created_at: string;
}

export interface UserIssueStatusSummary {
  ownedIssueIds: string[];
  wishlistIssueIds: string[];
  verifiedIssueIds: string[];
}

export interface ProfileCollectionItem {
  record: UserCollectionRecord;
  issue: IssueItem;
}

export interface ProfileWishlistItem {
  id: string;
  created_at: string;
  issue: IssueItem;
}

export interface SeriesProgressItem {
  series: SeriesItem;
  totalIssues: number;
  ownedCount: number;
  verifiedCount: number;
  percent: number;
}

export interface ChatChannelRecord {
  id: string;
  slug: string;
  name: string;
  description: string;
  created_at: string;
}

export interface ChatMessageRecord {
  id: string;
  channel_id: string;
  user_id: string;
  content: string;
  created_at: string;
  authorUsername: string;
  authorRole: string;
  authorBadge: BadgeKey | null;
}

export type SubmissionType = "series" | "issue";
export type SubmissionStatus = "pending" | "approved" | "rejected";

export interface CatalogSubmissionRecord {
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
  submitterUsername?: string;
}

export type DisputeStatus = "open" | "resolved_valid" | "resolved_invalid";

export interface AdminDisputeRecord {
  id: string;
  collection_item_id: string;
  reporter_id: string;
  reporterUsername: string;
  ownerUsername: string;
  reason: string;
  status: DisputeStatus;
  created_at: string;
  issueId: string;
  issueLabel: string;
  declaredCondition: CollectionCondition;
  verificationStatus: VerificationStatus;
  photoUrl: string | null;
}

export interface AdminChatReportRecord {
  id: string;
  message_id: string;
  reporterUsername: string;
  authorUsername: string;
  channelName: string;
  messageContent: string;
  reason: string;
  status: "open" | "reviewed" | "dismissed";
  created_at: string;
}

export interface RaritySuggestionRecord {
  id: string;
  user_id: string;
  issue_id: string;
  proposed_rarity_weight: number;
  reason: string;
  status: SubmissionStatus;
  review_note: string | null;
  created_at: string;
  submitterUsername?: string;
  seriesTitle: string;
  seriesSlug: string;
  issueNumber: number;
  issueTitle: string;
  currentRarityWeight: number;
  currentRarityConfidence: RarityConfidence;
}

export const RARITY_WEIGHT_OPTIONS: {
  weight: number;
  label: ComicRarity;
  short: string;
  points: number;
}[] = [
  { weight: 1, label: "Κοινό", short: "1 • Κοινό", points: 10 },
  { weight: 2, label: "Ασυνήθιστο", short: "2 • Ασυνήθιστο", points: 20 },
  { weight: 3, label: "Ασυνήθιστο", short: "3 • Ασυνήθιστο+", points: 30 },
  { weight: 4, label: "Σπάνιο", short: "4 • Σπάνιο", points: 40 },
  { weight: 5, label: "Πολύ Σπάνιο", short: "5 • Πολύ Σπάνιο", points: 50 },
];

export const RARITY_CONFIDENCE_LABELS: Record<
  RarityConfidence,
  { label: string; short: string; style: string }
> = {
  low: {
    label: "Αρχική εκτίμηση",
    short: "Εκτίμηση",
    style: "bg-[#ebe5d9] text-[#5c554b] border-[#c4b7a3]",
  },
  medium: {
    label: "Μέτρια εκτίμηση",
    short: "Εκτίμηση",
    style: "bg-[#e2edf6] text-[#1e4e79] border-[#9bb8d3]",
  },
  high: {
    label: "Υψηλή εκτίμηση",
    short: "Υψηλή εκτίμηση",
    style: "bg-[#fbe9d0] text-[#9b4d08] border-[#dfa75d]",
  },
  verified: {
    label: "Επιβεβαιωμένη σπανιότητα",
    short: "Επιβεβαιωμένη",
    style: "bg-[#e3f2ea] text-[#1e5c3e] border-[#96cca9]",
  },
};

export const CONDITION_OPTIONS: {
  value: CollectionCondition;
  label: string;
  short: string;
  bonus: number;
  hint: string;
}[] = [
  {
    value: "mint",
    label: "Άριστη (Mint)",
    short: "Mint",
    bonus: 5,
    hint: "Σαν καινούργιο, χωρίς τσακίσεις ή φθορές στη ράχη (+5 pt μπόνους με φωτό).",
  },
  {
    value: "very_fine",
    label: "Πολύ Καλή (Very Fine)",
    short: "VF",
    bonus: 3,
    hint: "Ελάχιστα σημάδια χρόνου, καθαρές σελίδες (+3 pt μπόνους με φωτό).",
  },
  {
    value: "good",
    label: "Καλή (Good)",
    short: "Good",
    bonus: 1,
    hint: "Ελαφριά φθορά στις γωνίες ή τη ράχη (+1 pt μπόνους με φωτό).",
  },
  {
    value: "worn",
    label: "Φθαρμένο / Διαβασμένο (Worn)",
    short: "Worn",
    bonus: 0,
    hint: "Έντονη πατίνα χρόνου, συλλεκτικό αντίτυπο ανάγνωσης (+0 pt μπόνους).",
  },
];

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  declared: "Δηλωμένη",
  pending: "Σε έλεγχο",
  verified: "Επιβεβαιωμένη",
};
