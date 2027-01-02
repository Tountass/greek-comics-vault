"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookPlus,
  CheckCircle2,
  ExternalLink,
  Flag,
  Loader2,
  MessageSquareWarning,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  AdminChatReportRecord,
  AdminDisputeRecord,
  CONDITION_OPTIONS,
  CatalogSubmissionRecord,
  RaritySuggestionRecord,
  SeriesItem,
  VERIFICATION_LABELS,
} from "@/types/comics";
import { createClient } from "@/lib/supabase/client";
import { slugifyGreek } from "@/lib/sanitize";
import { AdminRarityEditor } from "@/components/AdminRarityEditor";

type AdminTab = "rarity" | "submissions" | "disputes" | "chat_reports";

interface AdminDashboardProps {
  adminUserId: string;
  seriesList: SeriesItem[];
  initialSubmissions: CatalogSubmissionRecord[];
  initialDisputes: AdminDisputeRecord[];
  initialChatReports: AdminChatReportRecord[];
  initialRaritySuggestions: RaritySuggestionRecord[];
}

export function AdminDashboard({
  adminUserId,
  seriesList,
  initialSubmissions,
  initialDisputes,
  initialChatReports,
  initialRaritySuggestions,
}: AdminDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("rarity");
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [disputes, setDisputes] = useState(initialDisputes);
  const [chatReports, setChatReports] = useState(initialChatReports);
  const [raritySuggestions, setRaritySuggestions] = useState(
    initialRaritySuggestions
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pendingRaritySuggestions = raritySuggestions.filter(
    (s) => s.status === "pending"
  );
  const pendingSubmissions = submissions.filter((s) => s.status === "pending");
  const openDisputes = disputes.filter((d) => d.status === "open");
  const openChatReports = chatReports.filter((r) => r.status === "open");

  const handleApproveSubmission = async (sub: CatalogSubmissionRecord) => {
    setBusyId(sub.id);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const supabase = createClient();

      if (sub.submission_type === "series") {
        const baseSlug = slugifyGreek(sub.series_title) || `series-${Date.now()}`;
        const { error: seriesErr } = await supabase.from("series").insert({
          slug: baseSlug,
          title: sub.series_title,
          publisher: sub.publisher ?? "Ελληνική Έκδοση",
          description:
            sub.notes ??
            `Κλασική ελληνική σειρά κόμικς «${sub.series_title}».`,
          start_year: sub.release_year ?? 1970,
          end_year: null,
        });

        if (seriesErr) throw seriesErr;
      } else {
        if (!sub.series_id || !sub.issue_number || !sub.issue_title) {
          throw new Error(
            "Λείπουν στοιχεία (σειρά, αριθμός ή τίτλος τεύχους) για αυτόματη εισαγωγή."
          );
        }

        const { error: issueErr } = await supabase.from("issues").insert({
          series_id: sub.series_id,
          issue_number: sub.issue_number,
          title: sub.issue_title,
          release_year: sub.release_year ?? 1975,
          edition: sub.edition,
          rarity_weight: 2,
        });

        if (issueErr) throw issueErr;
      }

      const { error: updateErr } = await supabase
        .from("catalog_submissions")
        .update({
          status: "approved",
          reviewed_by: adminUserId,
          reviewed_at: new Date().toISOString(),
          review_note: "Εγκρίθηκε και προστέθηκε στον κατάλογο.",
        })
        .eq("id", sub.id);

      if (updateErr) throw updateErr;

      setSubmissions((prev) =>
        prev.map((item) =>
          item.id === sub.id ? { ...item, status: "approved" } : item
        )
      );
      setFeedback(
        `Εγκρίθηκε και προστέθηκε στον κατάλογο: ${sub.series_title}${
          sub.issue_number ? ` #${sub.issue_number}` : ""
        }`
      );
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Αποτυχία έγκρισης της πρότασης."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectSubmission = async (sub: CatalogSubmissionRecord) => {
    setBusyId(sub.id);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("catalog_submissions")
        .update({
          status: "rejected",
          reviewed_by: adminUserId,
          reviewed_at: new Date().toISOString(),
          review_note: "Απορρίφθηκε κατά τον έλεγχο καταλόγου.",
        })
        .eq("id", sub.id);

      if (error) throw error;

      setSubmissions((prev) =>
        prev.map((item) =>
          item.id === sub.id ? { ...item, status: "rejected" } : item
        )
      );
      setFeedback("Η πρόταση απορρίφθηκε.");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Αποτυχία απόρριψης πρότασης."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveDispute = async (
    dispute: AdminDisputeRecord,
    resolution: "resolved_valid" | "resolved_invalid"
  ) => {
    setBusyId(dispute.id);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const supabase = createClient();

      // 1. Update dispute status
      const { error: dispErr } = await supabase
        .from("condition_disputes")
        .update({ status: resolution })
        .eq("id", dispute.id);

      if (dispErr) throw dispErr;

      // 2. Update user_collections verification_status accordingly
      //    resolved_valid   -> dispute was right -> revoke verification ('declared')
      //    resolved_invalid -> dispute was wrong -> restore verification ('verified')
      const nextVerificationStatus =
        resolution === "resolved_valid" ? "declared" : "verified";
      const nextNote =
        resolution === "resolved_valid"
          ? "Η επιβεβαίωση ανακλήθηκε μετά από έγκυρη αμφισβήτηση διαχειριστή."
          : "Επιβεβαιώθηκε ξανά από διαχειριστή μετά από έλεγχο αμφισβήτησης.";

      const { error: colErr } = await supabase
        .from("user_collections")
        .update({
          verification_status: nextVerificationStatus,
          verification_note: nextNote,
        })
        .eq("id", dispute.collection_item_id);

      if (colErr) throw colErr;

      setDisputes((prev) =>
        prev.map((d) =>
          d.id === dispute.id
            ? {
                ...d,
                status: resolution,
                verificationStatus: nextVerificationStatus,
              }
            : d
        )
      );
      setFeedback(
        resolution === "resolved_valid"
          ? "Η αμφισβήτηση κρίθηκε έγκυρη — αφαιρέθηκε το verification bonus."
          : "Η αμφισβήτηση κρίθηκε άκυρη — επανήλθε η επιβεβαίωση του τεύχους."
      );
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Αποτυχία επίλυσης αμφισβήτησης."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveChatReport = async (
    report: AdminChatReportRecord,
    status: "reviewed" | "dismissed"
  ) => {
    setBusyId(report.id);
    setErrorMsg(null);
    setFeedback(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("chat_message_reports")
        .update({ status })
        .eq("id", report.id);

      if (error) throw error;

      setChatReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, status } : r))
      );
      setFeedback("Η αναφορά μηνύματος ενημερώθηκε.");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Αποτυχία ενημέρωσης αναφοράς."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-lg border border-[#96cca9] bg-[#e3f2ea] p-3 text-xs sm:text-sm font-bold text-[#1e5c3e]">
          {feedback}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-[#db8d84] bg-[#f8deda] p-3 text-xs sm:text-sm text-[#9e2216] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b-2 border-[#26221d] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("rarity")}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs sm:text-sm font-bold border-2 cursor-pointer ${
            activeTab === "rarity"
              ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
              : "bg-[#fffdf8] text-[#3a352e] border-[#d7cbb8]"
          }`}
        >
          <Sparkles className="h-4 w-4 text-[#d99b26]" />
          <span>Σπανιότητα (Rarity)</span>
          {pendingRaritySuggestions.length > 0 && (
            <span className="font-mono-retro text-xs px-1.5 py-0.5 rounded bg-[#c83e2b] text-[#fffdf8]">
              {pendingRaritySuggestions.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("submissions")}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs sm:text-sm font-bold border-2 cursor-pointer ${
            activeTab === "submissions"
              ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
              : "bg-[#fffdf8] text-[#3a352e] border-[#d7cbb8]"
          }`}
        >
          <BookPlus className="h-4 w-4 text-[#d99b26]" />
          <span>Προτάσεις Καταλόγου</span>
          <span className="font-mono-retro text-xs px-1.5 py-0.5 rounded bg-white/15">
            {pendingSubmissions.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("disputes")}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs sm:text-sm font-bold border-2 cursor-pointer ${
            activeTab === "disputes"
              ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
              : "bg-[#fffdf8] text-[#3a352e] border-[#d7cbb8]"
          }`}
        >
          <Flag className="h-4 w-4 text-[#c83e2b]" />
          <span>Αμφισβητήσεις Κατάστασης</span>
          <span className="font-mono-retro text-xs px-1.5 py-0.5 rounded bg-white/15">
            {openDisputes.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("chat_reports")}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs sm:text-sm font-bold border-2 cursor-pointer ${
            activeTab === "chat_reports"
              ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
              : "bg-[#fffdf8] text-[#3a352e] border-[#d7cbb8]"
          }`}
        >
          <MessageSquareWarning className="h-4 w-4 text-[#1e4e79]" />
          <span>Αναφορές Chat</span>
          <span className="font-mono-retro text-xs px-1.5 py-0.5 rounded bg-white/15">
            {openChatReports.length}
          </span>
        </button>
      </div>

      {/* Tab 0: Rarity Editor & Suggestions */}
      {activeTab === "rarity" && (
        <AdminRarityEditor
          adminUserId={adminUserId}
          seriesList={seriesList}
          initialSuggestions={raritySuggestions}
          onSuggestionsChange={setRaritySuggestions}
        />
      )}

      {/* Tab 1: Catalog Submissions */}
      {activeTab === "submissions" && (
        <div className="space-y-4">
          {submissions.length === 0 ? (
            <div className="retro-panel rounded-xl p-8 text-center text-sm text-[#5c554b] bg-[#fffdf8]">
              Δεν υπάρχουν προτάσεις καταλόγου ακόμα.
            </div>
          ) : (
            submissions.map((sub) => (
              <div
                key={sub.id}
                className="retro-panel rounded-xl p-5 bg-[#fffdf8] flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono-retro font-bold uppercase px-2 py-0.5 rounded bg-[#f2eadb] text-[#1b1917]">
                      {sub.submission_type === "series"
                        ? "Νέα Σειρά"
                        : "Νέο Τεύχος"}
                    </span>
                    <span className="font-bold text-[#1e4e79]">
                      από {sub.submitterUsername}
                    </span>
                    <span className="font-mono-retro text-[#5c554b]">
                      Κατάσταση: {sub.status}
                    </span>
                  </div>
                  <p className="font-display text-lg font-extrabold text-[#1b1917]">
                    {sub.series_title}
                    {sub.issue_number ? ` #${sub.issue_number}` : ""}
                    {sub.issue_title ? ` — ${sub.issue_title}` : ""}
                  </p>
                  <p className="text-xs text-[#5c554b]">
                    {sub.publisher ? `${sub.publisher} • ` : ""}
                    {sub.release_year ? `Έτος ${sub.release_year}` : ""}
                    {sub.edition ? ` • ${sub.edition}` : ""}
                  </p>
                  {sub.notes && (
                    <p className="text-xs text-[#3a352e] italic">
                      «{sub.notes}»
                    </p>
                  )}
                </div>

                {sub.status === "pending" && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === sub.id}
                      onClick={() => void handleApproveSubmission(sub)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#2a6f4e] hover:bg-[#225b40] text-[#fffdf8] text-xs font-bold px-3.5 py-2 border-2 border-[#26221d] cursor-pointer disabled:opacity-50"
                    >
                      {busyId === sub.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      <span>Έγκριση &amp; Προσθήκη</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === sub.id}
                      onClick={() => void handleRejectSubmission(sub)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#f8deda] hover:bg-[#f2cbc5] text-[#9e2216] text-xs font-bold px-3.5 py-2 border border-[#db8d84] cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Απόρριψη</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Condition Disputes */}
      {activeTab === "disputes" && (
        <div className="space-y-4">
          {disputes.length === 0 ? (
            <div className="retro-panel rounded-xl p-8 text-center text-sm text-[#5c554b] bg-[#fffdf8]">
              Δεν υπάρχουν αμφισβητήσεις κατάστασης.
            </div>
          ) : (
            disputes.map((d) => {
              const cond = CONDITION_OPTIONS.find(
                (c) => c.value === d.declaredCondition
              );
              return (
                <div
                  key={d.id}
                  className="retro-panel rounded-xl p-5 bg-[#fffdf8] flex flex-col md:flex-row gap-4 justify-between"
                >
                  <div className="flex gap-4">
                    {d.photoUrl && (
                      <a
                        href={d.photoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 relative"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={d.photoUrl}
                          alt={d.issueLabel}
                          width={80}
                          height={96}
                          loading="lazy"
                          decoding="async"
                          className="h-24 w-20 object-cover rounded border-2 border-[#26221d]"
                        />
                        <ExternalLink className="h-3.5 w-3.5 absolute bottom-1 right-1 bg-black/70 text-white rounded p-0.5" />
                      </a>
                    )}
                    <div className="space-y-1 text-xs">
                      <p className="font-display text-base font-extrabold text-[#1b1917]">
                        {d.issueLabel}
                      </p>
                      <p className="text-[#5c554b]">
                        Κάτοχος: <strong>{d.ownerUsername}</strong> • Αναφορά
                        από: <strong>{d.reporterUsername}</strong>
                      </p>
                      <p className="text-[#5c554b]">
                        Δηλωμένη κατάσταση:{" "}
                        <strong>{cond?.label ?? d.declaredCondition}</strong> •
                        Τρέχουσα επαλήθευση:{" "}
                        <strong>
                          {VERIFICATION_LABELS[d.verificationStatus]}
                        </strong>
                      </p>
                      <p className="text-sm text-[#9e2216] font-semibold pt-1">
                        Λόγος: «{d.reason}»
                      </p>
                      <p className="font-mono-retro text-[11px] text-[#7c7366]">
                        Κατάσταση dispute: {d.status}
                      </p>
                    </div>
                  </div>

                  {d.status === "open" && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-start md:self-center">
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() =>
                          void handleResolveDispute(d, "resolved_valid")
                        }
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#c83e2b] hover:bg-[#b13322] text-[#fffdf8] text-xs font-bold px-3 py-2 border-2 border-[#26221d] cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Έγκυρη (Ανάκληση Verified)</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() =>
                          void handleResolveDispute(d, "resolved_invalid")
                        }
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#2a6f4e] hover:bg-[#225b40] text-[#fffdf8] text-xs font-bold px-3 py-2 border-2 border-[#26221d] cursor-pointer disabled:opacity-50"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Άκυρη (Επαναφορά Verified)</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 3: Chat Reports */}
      {activeTab === "chat_reports" && (
        <div className="space-y-4">
          {chatReports.length === 0 ? (
            <div className="retro-panel rounded-xl p-8 text-center text-sm text-[#5c554b] bg-[#fffdf8]">
              Δεν υπάρχουν αναφορές μηνυμάτων Chat.
            </div>
          ) : (
            chatReports.map((rep) => (
              <div
                key={rep.id}
                className="retro-panel rounded-xl p-5 bg-[#fffdf8] flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1 text-xs">
                  <p className="font-bold text-[#1b1917]">
                    #{rep.channelName} • Συντάκτης: {rep.authorUsername} •
                    Αναφορά από: {rep.reporterUsername}
                  </p>
                  <p className="text-sm text-[#3a352e] bg-[#faf6ee] border border-[#e5dac6] rounded p-2">
                    «{rep.messageContent}»
                  </p>
                  <p className="text-[#9e2216] font-semibold">
                    Λόγος: {rep.reason} ({rep.status})
                  </p>
                </div>

                {rep.status === "open" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === rep.id}
                      onClick={() =>
                        void handleResolveChatReport(rep, "reviewed")
                      }
                      className="rounded-md bg-[#2a6f4e] text-[#fffdf8] text-xs font-bold px-3 py-2 border border-[#26221d] cursor-pointer disabled:opacity-50"
                    >
                      Εξετάστηκε
                    </button>
                    <button
                      type="button"
                      disabled={busyId === rep.id}
                      onClick={() =>
                        void handleResolveChatReport(rep, "dismissed")
                      }
                      className="rounded-md bg-[#faf6ee] text-[#3a352e] text-xs font-bold px-3 py-2 border border-[#26221d] cursor-pointer disabled:opacity-50"
                    >
                      Απόρριψη
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
