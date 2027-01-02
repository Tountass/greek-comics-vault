"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookPlus,
  CheckCircle2,
  Clock,
  Loader2,
  Send,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  CatalogSubmissionRecord,
  RARITY_WEIGHT_OPTIONS,
  RarityConfidence,
  RaritySuggestionRecord,
  SeriesItem,
  SubmissionStatus,
} from "@/types/comics";
import { createClient } from "@/lib/supabase/client";
import { sanitizeText } from "@/lib/sanitize";

type FormMode = "issue" | "series" | "rarity";

interface CatalogSubmissionFormProps {
  seriesList: SeriesItem[];
  initialSubmissions: CatalogSubmissionRecord[];
  initialRaritySuggestions: RaritySuggestionRecord[];
  initialMode?: FormMode;
  preselectedSeriesId?: string;
  preselectedIssueNumber?: string;
  userId: string;
}

const STATUS_BADGES: Record<
  SubmissionStatus,
  { label: string; style: string; Icon: typeof Clock }
> = {
  pending: {
    label: "Σε έλεγχο",
    style: "bg-[#fbe9d0] text-[#9b4d08] border-[#dfa75d]",
    Icon: Clock,
  },
  approved: {
    label: "Εγκρίθηκε",
    style: "bg-[#e3f2ea] text-[#1e5c3e] border-[#96cca9]",
    Icon: CheckCircle2,
  },
  rejected: {
    label: "Απορρίφθηκε",
    style: "bg-[#f8deda] text-[#9e2216] border-[#db8d84]",
    Icon: XCircle,
  },
};

export function CatalogSubmissionForm({
  seriesList,
  initialSubmissions,
  initialRaritySuggestions,
  initialMode = "issue",
  preselectedSeriesId,
  preselectedIssueNumber = "",
  userId,
}: CatalogSubmissionFormProps) {
  const router = useRouter();
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [raritySuggestions, setRaritySuggestions] = useState(
    initialRaritySuggestions
  );
  const [formMode, setFormMode] = useState<FormMode>(initialMode);
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>(
    preselectedSeriesId || seriesList[0]?.id || ""
  );
  const [seriesTitle, setSeriesTitle] = useState("");
  const [publisher, setPublisher] = useState("");
  const [issueNumber, setIssueNumber] = useState(preselectedIssueNumber);
  const [issueTitle, setIssueTitle] = useState("");
  const [releaseYear, setReleaseYear] = useState("");
  const [edition, setEdition] = useState("");
  const [notes, setNotes] = useState("");
  const [proposedRarityWeight, setProposedRarityWeight] = useState<number>(3);
  const [rarityReason, setRarityReason] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    const existingSeries = seriesList.find((s) => s.id === selectedSeriesId);

    // Mode 3: Crowdsourced Rarity Suggestion
    if (formMode === "rarity") {
      if (!existingSeries) {
        setErrorMsg("Επίλεξε μια σειρά από τον κατάλογο.");
        return;
      }
      const parsedNum = Number(issueNumber);
      if (!Number.isInteger(parsedNum) || parsedNum <= 0) {
        setErrorMsg("Συμπλήρωσε έγκυρο αριθμό τεύχους (π.χ. 1, 50, 100).");
        return;
      }
      const cleanReason = sanitizeText(rarityReason, 500);
      if (cleanReason.length < 5) {
        setErrorMsg(
          "Γράψε μια σύντομη αιτιολόγηση (τουλ. 5 χαρακτήρες) για την προτεινόμενη σπανιότητα."
        );
        return;
      }

      setSubmitting(true);
      try {
        const supabase = createClient();
        const { data: issueRow, error: findErr } = await supabase
          .from("issues")
          .select("id, issue_number, title, rarity_weight, rarity_confidence")
          .eq("series_id", existingSeries.id)
          .eq("issue_number", parsedNum)
          .maybeSingle();

        if (findErr) throw findErr;
        if (!issueRow) {
          setErrorMsg(
            `Δεν βρέθηκε το τεύχος ${existingSeries.title} #${parsedNum} στον κατάλογο.`
          );
          setSubmitting(false);
          return;
        }

        const { data: inserted, error: insertErr } = await supabase
          .from("rarity_suggestions")
          .insert({
            user_id: userId,
            issue_id: issueRow.id,
            proposed_rarity_weight: proposedRarityWeight,
            reason: cleanReason,
            status: "pending",
          })
          .select(
            "id, user_id, issue_id, proposed_rarity_weight, reason, status, review_note, created_at"
          )
          .single();

        if (insertErr) throw insertErr;

        const created: RaritySuggestionRecord = {
          id: inserted.id,
          user_id: inserted.user_id,
          issue_id: inserted.issue_id,
          proposed_rarity_weight: inserted.proposed_rarity_weight,
          reason: inserted.reason,
          status: inserted.status as SubmissionStatus,
          review_note: inserted.review_note,
          created_at: inserted.created_at,
          seriesTitle: existingSeries.title,
          seriesSlug: existingSeries.slug,
          issueNumber: issueRow.issue_number,
          issueTitle: issueRow.title,
          currentRarityWeight: issueRow.rarity_weight,
          currentRarityConfidence:
            (issueRow.rarity_confidence as RarityConfidence) || "low",
        };

        setRaritySuggestions((prev) => [created, ...prev]);
        setRarityReason("");
        setFeedback(
          `Η πρόταση σπανιότητας για το ${existingSeries.title} #${parsedNum} υποβλήθηκε προς έγκριση!`
        );
        router.refresh();
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Αποτυχία υποβολής πρότασης σπανιότητας."
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Modes 1 & 2: New Issue or New Series submission
    const cleanSeriesTitle =
      formMode === "issue" && existingSeries
        ? existingSeries.title
        : sanitizeText(seriesTitle, 120);

    if (cleanSeriesTitle.length < 2) {
      setErrorMsg("Συμπλήρωσε ένα έγκυρο όνομα σειράς (τουλ. 2 χαρακτήρες).");
      return;
    }

    const cleanPublisher = sanitizeText(publisher, 120) || null;
    const cleanIssueTitle = sanitizeText(issueTitle, 160) || null;
    const cleanEdition = sanitizeText(edition, 120) || null;
    const cleanNotes = sanitizeText(notes, 1000) || null;

    const parsedYear = releaseYear.trim() ? Number(releaseYear) : null;
    if (
      parsedYear !== null &&
      (!Number.isInteger(parsedYear) || parsedYear < 1900 || parsedYear > 2100)
    ) {
      setErrorMsg("Το έτος πρέπει να είναι μεταξύ 1900 και 2100.");
      return;
    }

    let parsedIssueNum: number | null = null;
    if (formMode === "issue") {
      parsedIssueNum = Number(issueNumber);
      if (!Number.isInteger(parsedIssueNum) || parsedIssueNum <= 0) {
        setErrorMsg("Συμπλήρωσε έγκυρο θετικό αριθμό τεύχους.");
        return;
      }
      if (!cleanIssueTitle || cleanIssueTitle.length < 2) {
        setErrorMsg("Συμπλήρωσε έγκυρο τίτλο τεύχους (τουλ. 2 χαρακτήρες).");
        return;
      }
      if (parsedYear === null) {
        setErrorMsg("Συμπλήρωσε το έτος κυκλοφορίας του τεύχους.");
        return;
      }
    } else if (!cleanPublisher || cleanPublisher.length < 2) {
      setErrorMsg("Συμπλήρωσε τον εκδότη της νέας σειράς.");
      return;
    }

    setSubmitting(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("catalog_submissions")
        .insert({
          user_id: userId,
          submission_type: formMode,
          series_id:
            formMode === "issue" && existingSeries ? existingSeries.id : null,
          series_title: cleanSeriesTitle,
          publisher:
            formMode === "issue" && existingSeries
              ? existingSeries.publisher
              : cleanPublisher,
          issue_number: parsedIssueNum,
          issue_title: cleanIssueTitle,
          release_year: parsedYear,
          edition: cleanEdition,
          notes: cleanNotes,
          status: "pending",
        })
        .select(
          "id, user_id, submission_type, series_id, series_title, publisher, issue_number, issue_title, release_year, edition, notes, status, review_note, created_at"
        )
        .single();

      if (error) throw error;

      setSubmissions((prev) => [data as CatalogSubmissionRecord, ...prev]);
      setSeriesTitle("");
      setPublisher("");
      setIssueNumber("");
      setIssueTitle("");
      setReleaseYear("");
      setEdition("");
      setNotes("");
      setFeedback(
        "Η πρότασή σου υποβλήθηκε επιτυχώς και μπήκε σε ουρά έγκρισης!"
      );
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Αποτυχία υποβολής πρότασης στον κατάλογο."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const totalUserProposals = submissions.length + raritySuggestions.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Submission Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 retro-card rounded-xl p-6 bg-[#fffdf8] space-y-5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFormMode("issue");
              setErrorMsg(null);
              setFeedback(null);
            }}
            className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold border-2 cursor-pointer ${
              formMode === "issue"
                ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                : "bg-[#faf6ee] text-[#3a352e] border-[#d7cbb8]"
            }`}
          >
            Νέο Τεύχος
          </button>
          <button
            type="button"
            onClick={() => {
              setFormMode("series");
              setErrorMsg(null);
              setFeedback(null);
            }}
            className={`px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold border-2 cursor-pointer ${
              formMode === "series"
                ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                : "bg-[#faf6ee] text-[#3a352e] border-[#d7cbb8]"
            }`}
          >
            Νέα Σειρά
          </button>
          <button
            type="button"
            onClick={() => {
              setFormMode("rarity");
              setErrorMsg(null);
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs sm:text-sm font-bold border-2 cursor-pointer ${
              formMode === "rarity"
                ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                : "bg-[#faf6ee] text-[#3a352e] border-[#d7cbb8]"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#d99b26]" />
            <span>Διόρθωση Σπανιότητας</span>
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-[#db8d84] bg-[#f8deda] p-3 text-xs text-[#9e2216] flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {feedback && (
          <div className="rounded-lg border border-[#96cca9] bg-[#e3f2ea] p-3 text-xs font-bold text-[#1e5c3e] flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{feedback}</span>
          </div>
        )}

        {formMode === "rarity" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="rarity-series"
                  className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
                >
                  Σειρά *
                </label>
                <select
                  id="rarity-series"
                  value={selectedSeriesId}
                  onChange={(e) => setSelectedSeriesId(e.target.value)}
                  className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2.5 text-sm font-semibold text-[#1b1917]"
                >
                  {seriesList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="rarity-issue-num"
                  className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
                >
                  Τεύχος # *
                </label>
                <input
                  id="rarity-issue-num"
                  type="number"
                  min={1}
                  required
                  value={issueNumber}
                  onChange={(e) => setIssueNumber(e.target.value)}
                  placeholder="π.χ. 1"
                  className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2.5 text-sm text-[#1b1917]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e] block">
                Προτεινόμενο Βάρος Σπανιότητας (1–5) *
              </span>
              <div className="flex flex-wrap gap-1.5">
                {RARITY_WEIGHT_OPTIONS.map((opt) => (
                  <button
                    key={opt.weight}
                    type="button"
                    onClick={() => setProposedRarityWeight(opt.weight)}
                    className={`rounded-md px-3 py-1.5 text-xs font-bold border-2 cursor-pointer transition-colors ${
                      proposedRarityWeight === opt.weight
                        ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                        : "bg-[#faf6ee] text-[#3a352e] border-[#c4b7a3] hover:border-[#26221d]"
                    }`}
                  >
                    {opt.short}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="rarity-reason"
                className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
              >
                Αιτιολόγηση *
              </label>
              <textarea
                id="rarity-reason"
                rows={3}
                required
                minLength={5}
                maxLength={500}
                value={rarityReason}
                onChange={(e) => setRarityReason(e.target.value)}
                placeholder="π.χ. Πρώτη εμφάνιση χαρακτήρα, επετειακό τεύχος, δυσεύρετη έκδοση περιόδου Α'..."
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2 text-sm text-[#1b1917]"
              />
            </div>
          </div>
        ) : formMode === "issue" ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sub-series"
                className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
              >
                Υπάρχουσα Σειρά
              </label>
              <select
                id="sub-series"
                value={selectedSeriesId}
                onChange={(e) => setSelectedSeriesId(e.target.value)}
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2.5 text-sm font-semibold text-[#1b1917]"
              >
                {seriesList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.publisher})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="sub-issue-num"
                  className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
                >
                  Αριθμός Τεύχους *
                </label>
                <input
                  id="sub-issue-num"
                  type="number"
                  min={1}
                  required
                  value={issueNumber}
                  onChange={(e) => setIssueNumber(e.target.value)}
                  placeholder="π.χ. 250"
                  className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2 text-sm text-[#1b1917]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sub-year"
                  className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
                >
                  Έτος Κυκλοφορίας *
                </label>
                <input
                  id="sub-year"
                  type="number"
                  min={1900}
                  max={2100}
                  required
                  value={releaseYear}
                  onChange={(e) => setReleaseYear(e.target.value)}
                  placeholder="π.χ. 1974"
                  className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2 text-sm text-[#1b1917]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="sub-issue-title"
                className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
              >
                Τίτλος Τεύχους *
              </label>
              <input
                id="sub-issue-title"
                type="text"
                required
                maxLength={160}
                value={issueTitle}
                onChange={(e) => setIssueTitle(e.target.value)}
                placeholder="π.χ. Ο Θησαυρός του Ντάρκγουντ"
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2 text-sm text-[#1b1917]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="sub-edition"
                className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
              >
                Έκδοση / Αρχική Τιμή (προαιρετικό)
              </label>
              <input
                id="sub-edition"
                type="text"
                maxLength={120}
                value={edition}
                onChange={(e) => setEdition(e.target.value)}
                placeholder="π.χ. Α' Περίοδος • 10 ΔΡΧ"
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2 text-sm text-[#1b1917]"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sub-new-series-title"
                className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
              >
                Όνομα Νέας Σειράς *
              </label>
              <input
                id="sub-new-series-title"
                type="text"
                required
                maxLength={120}
                value={seriesTitle}
                onChange={(e) => setSeriesTitle(e.target.value)}
                placeholder="π.χ. Κόμιξ, Μικρός Ήρως, Μίστερ Νο"
                className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2 text-sm text-[#1b1917]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="sub-publisher"
                  className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
                >
                  Εκδότης *
                </label>
                <input
                  id="sub-publisher"
                  type="text"
                  required
                  maxLength={120}
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                  placeholder="π.χ. Εκδόσεις Τερζόπουλος"
                  className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2 text-sm text-[#1b1917]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="sub-start-year"
                  className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
                >
                  Έτος Έναρξης
                </label>
                <input
                  id="sub-start-year"
                  type="number"
                  min={1900}
                  max={2100}
                  value={releaseYear}
                  onChange={(e) => setReleaseYear(e.target.value)}
                  placeholder="π.χ. 1988"
                  className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2 text-sm text-[#1b1917]"
                />
              </div>
            </div>
          </div>
        )}

        {formMode !== "rarity" && (
          <div className="space-y-1.5">
            <label
              htmlFor="sub-notes"
              className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
            >
              Σημειώσεις / Πηγή (προαιρετικό)
            </label>
            <textarea
              id="sub-notes"
              rows={3}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Σύντομη περιγραφή ή πληροφορίες έκδοσης για τον διαχειριστή..."
              className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] px-3 py-2 text-sm text-[#1b1917]"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#c83e2b] hover:bg-[#b13322] disabled:opacity-60 text-[#fffdf8] font-bold text-sm px-5 py-3 border-2 border-[#26221d] shadow-[3px_3px_0px_#26221d] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          <span>Υποβολή Πρότασης για Έγκριση</span>
        </button>
      </form>

      {/* User's Own Submissions & Rarity Suggestions List */}
      <aside className="lg:col-span-5 retro-panel rounded-xl p-5 bg-[#fffdf8] space-y-4">
        <h2 className="font-display text-lg font-extrabold text-[#1b1917] flex items-center gap-2">
          <BookPlus className="h-5 w-5 text-[#1e4e79]" />
          <span>Οι Προτάσεις μου ({totalUserProposals})</span>
        </h2>

        {totalUserProposals === 0 ? (
          <p className="text-xs sm:text-sm text-[#5c554b]">
            Δεν έχεις υποβάλει ακόμα κάποια πρόταση. Κάθε εγκεκριμένη πρόταση
            βελτιώνει τον κατάλογο για όλη την κοινότητα!
          </p>
        ) : (
          <div className="space-y-3">
            {raritySuggestions.map((sug) => {
              const badge = STATUS_BADGES[sug.status];
              const Icon = badge.Icon;
              const opt = RARITY_WEIGHT_OPTIONS.find(
                (o) => o.weight === sug.proposed_rarity_weight
              );
              return (
                <div
                  key={sug.id}
                  className="rounded-lg border border-[#e5dac6] bg-[#faf6ee] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-retro text-[10px] font-bold uppercase text-[#d99b26]">
                      Σπανιότητα ({opt?.short ?? `Βάρος ${sug.proposed_rarity_weight}`})
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.style}`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{badge.label}</span>
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#1b1917]">
                    {sug.seriesTitle} #{sug.issueNumber}
                  </p>
                  <p className="text-xs text-[#4d463e] line-clamp-2 italic">
                    «{sug.reason}»
                  </p>
                  {sug.review_note && (
                    <p className="text-xs text-[#5c554b] italic">
                      Σχόλιο admin: «{sug.review_note}»
                    </p>
                  )}
                </div>
              );
            })}

            {submissions.map((sub) => {
              const badge = STATUS_BADGES[sub.status];
              const Icon = badge.Icon;
              return (
                <div
                  key={sub.id}
                  className="rounded-lg border border-[#e5dac6] bg-[#faf6ee] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-retro text-[10px] font-bold uppercase text-[#5c554b]">
                      {sub.submission_type === "series" ? "Σειρά" : "Τεύχος"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.style}`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{badge.label}</span>
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#1b1917]">
                    {sub.series_title}
                    {sub.issue_number ? ` #${sub.issue_number}` : ""}
                    {sub.issue_title ? ` — ${sub.issue_title}` : ""}
                  </p>
                  {sub.review_note && (
                    <p className="text-xs text-[#5c554b] italic">
                      Σχόλιο admin: «{sub.review_note}»
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </aside>
    </div>
  );
}
