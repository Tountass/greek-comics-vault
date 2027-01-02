"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  RARITY_CONFIDENCE_LABELS,
  RARITY_WEIGHT_OPTIONS,
  RarityConfidence,
  RaritySuggestionRecord,
  SeriesItem,
} from "@/types/comics";
import { RarityBadge } from "@/components/RarityBadge";
import { createClient } from "@/lib/supabase/client";
import { sanitizeText } from "@/lib/sanitize";

interface EditableIssueRow {
  id: string;
  series_id: string;
  issue_number: number;
  title: string;
  release_year: number;
  rarity_weight: number;
  rarity_confidence: RarityConfidence;
  rarity_note: string | null;
  seriesTitle: string;
}

interface AdminRarityEditorProps {
  adminUserId: string;
  seriesList: SeriesItem[];
  initialSuggestions: RaritySuggestionRecord[];
  onSuggestionsChange: (next: RaritySuggestionRecord[]) => void;
}

const PAGE_SIZE = 20;

function weightToComicRarity(weight: number) {
  if (weight >= 5) return "Πολύ Σπάνιο" as const;
  if (weight >= 4) return "Σπάνιο" as const;
  if (weight >= 2) return "Ασυνήθιστο" as const;
  return "Κοινό" as const;
}

export function AdminRarityEditor({
  adminUserId,
  seriesList,
  initialSuggestions,
  onSuggestionsChange,
}: AdminRarityEditorProps) {
  const router = useRouter();
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>("all");
  const [confidenceFilter, setConfidenceFilter] = useState<
    "all" | "unverified" | "verified"
  >("all");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [issues, setIssues] = useState<EditableIssueRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [suggestions, setSuggestions] =
    useState<RaritySuggestionRecord[]>(initialSuggestions);
  const [busySuggestionId, setBusySuggestionId] = useState<string | null>(null);

  const loadIssues = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      let query = supabase
        .from("issues")
        .select(
          "id, series_id, issue_number, title, release_year, rarity_weight, rarity_confidence, rarity_note, series:series_id(title)",
          { count: "exact" }
        );

      if (selectedSeriesId !== "all") {
        query = query.eq("series_id", selectedSeriesId);
      }

      if (confidenceFilter === "verified") {
        query = query.eq("rarity_confidence", "verified");
      } else if (confidenceFilter === "unverified") {
        query = query.neq("rarity_confidence", "verified");
      }

      const q = appliedSearch.trim();
      if (q) {
        const cleaned = q.replace(/[%_,()]/g, " ").trim();
        const numStr = q.replace(/^#/, "").trim();
        const parsedNum = /^\d+$/.test(numStr)
          ? Number.parseInt(numStr, 10)
          : null;

        const orFilters: string[] = [];
        if (cleaned) {
          orFilters.push(`title.ilike.%${cleaned}%`);
        }
        if (parsedNum !== null && Number.isFinite(parsedNum)) {
          orFilters.push(`issue_number.eq.${parsedNum}`);
          if (parsedNum >= 1900 && parsedNum <= 2100) {
            orFilters.push(`release_year.eq.${parsedNum}`);
          }
        }
        if (orFilters.length > 0) {
          query = query.or(orFilters.join(","));
        }
      }

      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      const { data, count, error } = await query
        .order("issue_number", { ascending: true })
        .order("release_year", { ascending: true })
        .range(from, to);

      if (error) throw error;

      interface RawRow {
        id: string;
        series_id: string;
        issue_number: number;
        title: string;
        release_year: number;
        rarity_weight: number;
        rarity_confidence: string;
        rarity_note: string | null;
        series: { title: string } | { title: string }[] | null;
      }

      const mapped: EditableIssueRow[] = (
        (data ?? []) as unknown as RawRow[]
      ).map((r) => {
        const s = Array.isArray(r.series) ? r.series[0] : r.series;
        return {
          id: r.id,
          series_id: r.series_id,
          issue_number: r.issue_number,
          title: r.title,
          release_year: r.release_year,
          rarity_weight: r.rarity_weight,
          rarity_confidence:
            (r.rarity_confidence as RarityConfidence) || "low",
          rarity_note: r.rarity_note ?? null,
          seriesTitle: s?.title ?? "Σειρά",
        };
      });

      setIssues(mapped);
      setTotalCount(count ?? 0);

      const drafts: Record<string, string> = {};
      for (const row of mapped) {
        drafts[row.id] = row.rarity_note ?? "";
      }
      setNoteDrafts(drafts);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Αποτυχία φόρτωσης τευχών για επεξεργασία σπανιότητας."
      );
    } finally {
      setLoading(false);
    }
  }, [selectedSeriesId, confidenceFilter, appliedSearch, page]);

  useEffect(() => {
    void loadIssues();
  }, [loadIssues]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput);
  };

  const handleUpdateIssueRarity = async (
    issue: EditableIssueRow,
    nextWeight: number,
    nextNoteRaw?: string
  ) => {
    setSavingId(issue.id);
    setErrorMsg(null);
    setFeedback(null);

    const noteSource =
      nextNoteRaw !== undefined ? nextNoteRaw : noteDrafts[issue.id] ?? "";
    const cleanNote = sanitizeText(noteSource, 400) || null;

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("issues")
        .update({
          rarity_weight: nextWeight,
          rarity_confidence: "verified",
          rarity_note: cleanNote,
        })
        .eq("id", issue.id);

      if (error) throw error;

      setIssues((prev) =>
        prev.map((row) =>
          row.id === issue.id
            ? {
                ...row,
                rarity_weight: nextWeight,
                rarity_confidence: "verified",
                rarity_note: cleanNote,
              }
            : row
        )
      );
      setFeedback(
        `Επιβεβαιώθηκε η σπανιότητα για ${issue.seriesTitle} #${issue.issue_number} (Βάρος ${nextWeight} — ${weightToComicRarity(
          nextWeight
        )}).`
      );
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Αποτυχία αποθήκευσης σπανιότητας."
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleApproveSuggestion = async (sug: RaritySuggestionRecord) => {
    setBusySuggestionId(sug.id);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const supabase = createClient();

      // 1. Update issue rarity & mark verified
      const { error: issueErr } = await supabase
        .from("issues")
        .update({
          rarity_weight: sug.proposed_rarity_weight,
          rarity_confidence: "verified",
          rarity_note: sanitizeText(sug.reason, 400) || null,
        })
        .eq("id", sug.issue_id);

      if (issueErr) throw issueErr;

      // 2. Mark suggestion approved
      const { error: sugErr } = await supabase
        .from("rarity_suggestions")
        .update({
          status: "approved",
          reviewed_by: adminUserId,
          reviewed_at: new Date().toISOString(),
          review_note: "Εγκρίθηκε και επιβεβαιώθηκε από διαχειριστή.",
        })
        .eq("id", sug.id);

      if (sugErr) throw sugErr;

      const updated = suggestions.map((item) =>
        item.id === sug.id ? { ...item, status: "approved" as const } : item
      );
      setSuggestions(updated);
      onSuggestionsChange(updated);
      setFeedback(
        `Εγκρίθηκε η πρόταση σπανιότητας για ${sug.seriesTitle} #${sug.issueNumber} → Βάρος ${sug.proposed_rarity_weight} (Επιβεβαιωμένη).`
      );
      void loadIssues();
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Αποτυχία έγκρισης πρότασης σπανιότητας."
      );
    } finally {
      setBusySuggestionId(null);
    }
  };

  const handleRejectSuggestion = async (sug: RaritySuggestionRecord) => {
    setBusySuggestionId(sug.id);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("rarity_suggestions")
        .update({
          status: "rejected",
          reviewed_by: adminUserId,
          reviewed_at: new Date().toISOString(),
          review_note: "Απορρίφθηκε κατά τον έλεγχο σπανιότητας.",
        })
        .eq("id", sug.id);

      if (error) throw error;

      const updated = suggestions.map((item) =>
        item.id === sug.id ? { ...item, status: "rejected" as const } : item
      );
      setSuggestions(updated);
      onSuggestionsChange(updated);
      setFeedback("Η πρόταση σπανιότητας απορρίφθηκε.");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Αποτυχία απόρριψης πρότασης σπανιότητας."
      );
    } finally {
      setBusySuggestionId(null);
    }
  };

  const pendingSuggestions = suggestions.filter((s) => s.status === "pending");
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-lg border border-[#96cca9] bg-[#e3f2ea] p-3 text-xs sm:text-sm font-bold text-[#1e5c3e] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-[#db8d84] bg-[#f8deda] p-3 text-xs sm:text-sm text-[#9e2216] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Pending Crowdsourced Rarity Suggestions */}
      {pendingSuggestions.length > 0 && (
        <section className="retro-card rounded-xl p-5 bg-[#fffdf8] space-y-4">
          <h2 className="font-display text-lg font-extrabold text-[#1b1917] flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#d99b26]" />
            <span>
              Προτάσεις Αλλαγής Σπανιότητας από Χρήστες (
              {pendingSuggestions.length})
            </span>
          </h2>

          <div className="space-y-3">
            {pendingSuggestions.map((sug) => (
              <div
                key={sug.id}
                className="rounded-lg border border-[#d7cbb8] bg-[#faf6ee] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/issue/${sug.issue_id}`}
                      className="font-display text-base font-extrabold text-[#1b1917] hover:text-[#c83e2b]"
                    >
                      {sug.seriesTitle} #{sug.issueNumber}
                    </Link>
                    <span className="font-bold text-[#1e4e79]">
                      από {sug.submitterUsername}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[#5c554b]">Τρέχον:</span>
                    <RarityBadge
                      rarity={weightToComicRarity(sug.currentRarityWeight)}
                    />
                    <span className="font-mono-retro font-bold text-[#5c554b]">
                      ({sug.currentRarityWeight}/5) → Πρόταση:
                    </span>
                    <RarityBadge
                      rarity={weightToComicRarity(sug.proposed_rarity_weight)}
                    />
                    <span className="font-mono-retro font-bold text-[#1b1917]">
                      ({sug.proposed_rarity_weight}/5)
                    </span>
                  </div>
                  <p className="text-sm text-[#3a352e] italic">
                    «{sug.reason}»
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busySuggestionId === sug.id}
                    onClick={() => void handleApproveSuggestion(sug)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#2a6f4e] hover:bg-[#225b40] text-[#fffdf8] text-xs font-bold px-3.5 py-2 border-2 border-[#26221d] cursor-pointer disabled:opacity-50"
                  >
                    {busySuggestionId === sug.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    )}
                    <span>Έγκριση &amp; Επιβεβαίωση</span>
                  </button>
                  <button
                    type="button"
                    disabled={busySuggestionId === sug.id}
                    onClick={() => void handleRejectSuggestion(sug)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#f8deda] hover:bg-[#f2cbc5] text-[#9e2216] text-xs font-bold px-3.5 py-2 border border-[#db8d84] cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Απόρριψη</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Rarity Editor Filter Bar */}
      <div className="retro-card rounded-xl p-5 bg-[#fffdf8] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#1b1917]">
              Rarity Editor — Άμεσος Έλεγχος Τευχών
            </h2>
            <p className="text-xs text-[#5c554b]">
              Κάθε χειροκίνητη αλλαγή ορίζει αυτόματα τη σπανιότητα σε{" "}
              <strong className="text-[#1e5c3e]">Επιβεβαιωμένη (verified)</strong>{" "}
              και επανυπολογίζει αυτόματα τους πόντους.
            </p>
          </div>
          <span className="font-mono-retro text-xs font-bold text-[#5c554b]">
            {totalCount.toLocaleString("el-GR")} τεύχη
          </span>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 md:grid-cols-12 gap-3"
        >
          <div className="md:col-span-4">
            <select
              aria-label="Φίλτρο σειράς"
              value={selectedSeriesId}
              onChange={(e) => {
                setSelectedSeriesId(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2 text-sm font-semibold text-[#1b1917] cursor-pointer"
            >
              <option value="all">Όλες οι σειρές</option>
              {seriesList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({(s.issueCount ?? 0).toLocaleString("el-GR")})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Φίλτρο επιβεβαίωσης"
              value={confidenceFilter}
              onChange={(e) => {
                setConfidenceFilter(
                  e.target.value as "all" | "unverified" | "verified"
                );
                setPage(1);
              }}
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2 text-sm font-semibold text-[#1b1917] cursor-pointer"
            >
              <option value="all">Όλες οι καταστάσεις</option>
              <option value="unverified">Μόνο Εκτιμήσεις (μη verified)</option>
              <option value="verified">Μόνο Επιβεβαιωμένες (verified)</option>
            </select>
          </div>

          <div className="md:col-span-5 flex gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Αριθμός τεύχους (π.χ. #1, 100) ή τίτλος..."
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-9 pr-3 py-2 text-sm text-[#1b1917]"
              />
            </div>
            <button
              type="submit"
              className="rounded-md bg-[#26221d] text-[#faf6ee] px-4 py-2 text-xs font-bold border-2 border-[#26221d] cursor-pointer shrink-0"
            >
              Αναζήτηση
            </button>
          </div>
        </form>
      </div>

      {/* Issues Rarity List */}
      {loading ? (
        <div className="retro-panel rounded-xl p-10 flex items-center justify-center gap-2 text-sm text-[#5c554b] bg-[#fffdf8]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Φόρτωση τευχών...</span>
        </div>
      ) : issues.length === 0 ? (
        <div className="retro-panel rounded-xl p-8 text-center text-sm text-[#5c554b] bg-[#fffdf8]">
          Δεν βρέθηκαν τεύχη με αυτά τα φίλτρα.
        </div>
      ) : (
        <div className="space-y-3">
          {issues.map((issue) => {
            const conf = RARITY_CONFIDENCE_LABELS[issue.rarity_confidence];
            const isSaving = savingId === issue.id;
            return (
              <div
                key={issue.id}
                className="retro-panel rounded-xl p-4 bg-[#fffdf8] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/issue/${issue.id}`}
                      className="font-display text-base font-extrabold text-[#1b1917] hover:text-[#c83e2b]"
                    >
                      {issue.seriesTitle} #{issue.issue_number}
                    </Link>
                    <span className="font-mono-retro text-xs text-[#5c554b]">
                      ({issue.release_year})
                    </span>
                    <RarityBadge
                      rarity={weightToComicRarity(issue.rarity_weight)}
                      confidence={issue.rarity_confidence}
                    />
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${conf.style}`}
                    >
                      {issue.rarity_confidence === "verified" && (
                        <ShieldCheck className="h-3 w-3" />
                      )}
                      <span>{conf.label}</span>
                    </span>
                  </div>

                  {isSaving && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1e4e79]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Αποθήκευση...</span>
                    </span>
                  )}
                </div>

                {/* 1..5 One-Click Weight Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {RARITY_WEIGHT_OPTIONS.map((opt) => {
                    const active = issue.rarity_weight === opt.weight;
                    return (
                      <button
                        key={opt.weight}
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          void handleUpdateIssueRarity(issue, opt.weight)
                        }
                        className={`rounded-md px-2.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
                          active
                            ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                            : "bg-[#faf6ee] text-[#3a352e] border-[#c4b7a3] hover:border-[#26221d]"
                        }`}
                      >
                        {opt.short} ({opt.points}pt)
                      </button>
                    );
                  })}
                </div>

                {/* Inline Rarity Note Editor */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    maxLength={400}
                    value={noteDrafts[issue.id] ?? ""}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({
                        ...prev,
                        [issue.id]: e.target.value,
                      }))
                    }
                    placeholder="Αιτιολόγηση σπανιότητας (π.χ. Πρώτο τεύχος Α' περιόδου, δυσεύρετο σε καλή κατάσταση)..."
                    className="flex-1 rounded-md border border-[#d7cbb8] bg-[#faf6ee] px-3 py-1.5 text-xs text-[#1b1917]"
                  />
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      void handleUpdateIssueRarity(
                        issue,
                        issue.rarity_weight,
                        noteDrafts[issue.id] ?? ""
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#2a6f4e] hover:bg-[#225b40] text-[#fffdf8] text-xs font-bold px-3.5 py-1.5 border-2 border-[#26221d] cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Αποθήκευση &amp; Επιβεβαίωση</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 pt-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-md border-2 border-[#26221d] bg-[#fffdf8] hover:bg-[#f2eadb] disabled:opacity-45 px-3 py-1.5 text-xs font-bold text-[#1b1917] cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Προηγούμενη</span>
          </button>

          <span className="font-mono-retro text-xs font-bold text-[#5c554b]">
            Σελίδα {page} από {totalPages}
          </span>

          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-md border-2 border-[#26221d] bg-[#fffdf8] hover:bg-[#f2eadb] disabled:opacity-45 px-3 py-1.5 text-xs font-bold text-[#1b1917] cursor-pointer disabled:cursor-not-allowed"
          >
            <span>Επόμενη</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
