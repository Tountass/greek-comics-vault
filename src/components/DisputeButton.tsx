"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Flag, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const PRESET_REASONS = [
  "Η κατάσταση φαίνεται χαμηλότερη από τη δηλωμένη (π.χ. τσακίσεις/φθορές)",
  "Φαίνεται φωτογραφία από το ίντερνετ ή ψηφιακό scan",
  "Δεν ταιριάζει το τεύχος με τη φωτογραφία",
];

interface DisputeButtonProps {
  collectionItemId: string;
  ownerUserId: string;
  currentUserId: string | null;
}

export function DisputeButton({
  collectionItemId,
  ownerUserId,
  currentUserId,
}: DisputeButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(PRESET_REASONS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!currentUserId || currentUserId === ownerUserId) {
    return null;
  }

  const handleSubmit = async () => {
    const cleanReason = reason.trim();
    if (cleanReason.length < 3) {
      setErrorMsg("Γράψε μια σύντομη αιτιολόγηση (τουλάχιστον 3 χαρακτήρες).");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.from("condition_disputes").insert({
        collection_item_id: collectionItemId,
        reporter_id: currentUserId,
        reason: cleanReason,
      });

      if (error) {
        if (error.code === "23505") {
          setSubmitted(true);
          setOpen(false);
          return;
        }
        throw error;
      }

      setSubmitted(true);
      setOpen(false);
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Δεν ήταν δυνατή η υποβολή της αμφισβήτησης."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2a6f4e]">
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>Η αμφισβήτηση καταχωρήθηκε</span>
      </span>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setErrorMsg(null);
        }}
        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7c7366] hover:text-[#c83e2b] transition-colors cursor-pointer"
      >
        <Flag className="h-3 w-3" />
        <span>Αμφισβήτηση κατάστασης</span>
      </button>

      {open && (
        <div className="rounded-lg border border-[#d7cbb8] bg-[#faf6ee] p-3 space-y-2.5 text-xs">
          <p className="font-bold text-[#1b1917]">
            Αμφισβήτηση κατάστασης / φωτογραφίας
          </p>

          <div className="flex flex-wrap gap-1.5">
            {PRESET_REASONS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                className={`text-left rounded px-2 py-1 text-[10px] font-semibold border cursor-pointer ${
                  reason === preset
                    ? "bg-[#26221d] text-[#faf6ee] border-[#26221d]"
                    : "bg-[#fffdf8] text-[#4d463e] border-[#d7cbb8] hover:border-[#26221d]"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            placeholder="Περιέγραψε σύντομα τον λόγο αμφισβήτησης..."
            className="w-full rounded border border-[#26221d] bg-[#fffdf8] px-2.5 py-1.5 text-xs text-[#1b1917]"
          />

          {errorMsg && (
            <p className="text-[11px] text-[#9e2216] flex items-start gap-1">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </p>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-[#5c554b]">
              Στις 3+ αμφισβητήσεις το μπόνους παγώνει για έλεγχο.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-xs font-bold text-[#5c554b] px-2 py-1 cursor-pointer"
              >
                Ακύρωση
              </button>
              <button
                type="button"
                disabled={submitting || reason.trim().length < 3}
                onClick={() => void handleSubmit()}
                className="inline-flex items-center gap-1 rounded bg-[#c83e2b] hover:bg-[#b13322] text-[#fffdf8] text-xs font-bold px-3 py-1 cursor-pointer disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3 w-3 animate-spin" />}
                <span>Υποβολή</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
