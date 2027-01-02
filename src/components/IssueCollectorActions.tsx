"use client";

import { ChangeEvent, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bookmark,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  Heart,
  Loader2,
  LogIn,
  RefreshCw,
  Repeat,
  ShieldCheck,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";
import {
  CONDITION_OPTIONS,
  CollectionCondition,
  UserCollectionRecord,
  VERIFICATION_LABELS,
  VerificationStatus,
} from "@/types/comics";
import { createClient } from "@/lib/supabase/client";
import { compressImageToWebP, formatBytes } from "@/lib/imageCompression";

const VERIFICATION_BUCKET = "issue-verifications";
const COLLECTION_SELECT =
  "id, user_id, issue_id, condition, verification_status, photo_url, photo_hash, verification_code, verification_note, verified_at, notes, for_trade, created_at";

interface IssueCollectorActionsProps {
  issueId: string;
  issueLabel: string;
  rarityWeight: number;
  isAuthenticated: boolean;
  username: string | null;
  initialCollection: UserCollectionRecord | null;
  initialInWishlist: boolean;
}

function makeVerificationCode(seed: string): string {
  // Deterministic initial 4-digit code per issue so hydration never mismatches
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9000;
  }
  return `GCV-${1000 + Math.abs(hash)}`;
}

function getVerificationBadgeStyle(status: VerificationStatus): string {
  switch (status) {
    case "verified":
      return "bg-[#e3f2ea] text-[#1e5c3e] border-[#96cca9]";
    case "pending":
      return "bg-[#fbe9d0] text-[#9b4d08] border-[#dfa75d]";
    default:
      return "bg-[#e2edf6] text-[#1e4e79] border-[#9bb8d3]";
  }
}

export function IssueCollectorActions({
  issueId,
  issueLabel,
  rarityWeight,
  isAuthenticated,
  username,
  initialCollection,
  initialInWishlist,
}: IssueCollectorActionsProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isRare = rarityWeight >= 4;
  const baseVerifiedPoints = rarityWeight * 10;

  const initialCode = useMemo(
    () =>
      initialCollection?.verification_code ??
      makeVerificationCode(`${issueId}:${username ?? "collector"}`),
    [initialCollection?.verification_code, issueId, username]
  );

  const [collection, setCollection] = useState<UserCollectionRecord | null>(
    initialCollection
  );
  const [inWishlist, setInWishlist] = useState<boolean>(initialInWishlist);
  const [condition, setCondition] = useState<CollectionCondition>(
    initialCollection?.condition ?? "very_fine"
  );
  const [forTrade, setForTrade] = useState<boolean>(
    initialCollection?.for_trade ?? false
  );
  const [notes, setNotes] = useState<string>(initialCollection?.notes ?? "");
  const [verificationCode, setVerificationCode] = useState<string>(initialCode);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [compressionInfo, setCompressionInfo] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isOwned = Boolean(collection);
  const verificationStatus: VerificationStatus =
    collection?.verification_status ?? "declared";

  const selectedConditionInfo = CONDITION_OPTIONS.find(
    (c) => c.value === condition
  );
  const verifiedPoints =
    baseVerifiedPoints + (selectedConditionInfo?.bonus ?? 0);

  const getAuthedUserId = async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return { supabase, userId: user?.id ?? null };
  };

  const removeStoredPhotosForIssue = async (
    supabase: ReturnType<typeof createClient>,
    userId: string
  ) => {
    await supabase.storage
      .from(VERIFICATION_BUCKET)
      .remove([`${userId}/${issueId}.webp`, `${userId}/${issueId}.jpg`]);
  };

  const handleRegenerateCode = () => {
    const randomPart = Math.floor(1000 + Math.random() * 9000);
    setVerificationCode(`GCV-${randomPart}`);
  };

  const handleToggleOwned = async () => {
    setErrorMsg(null);
    setFeedback(null);
    setBusyAction("owned");

    try {
      const { supabase, userId } = await getAuthedUserId();
      if (!userId) {
        router.push(`/login?next=${encodeURIComponent(`/issue/${issueId}`)}`);
        return;
      }

      if (collection) {
        if (collection.photo_url) {
          await removeStoredPhotosForIssue(supabase, userId);
        }

        const { error } = await supabase
          .from("user_collections")
          .delete()
          .eq("id", collection.id);

        if (error) throw error;
        setCollection(null);
        setForTrade(false);
        setNotes("");
        setCompressionInfo(null);
        setFeedback("Αφαιρέθηκε από τη συλλογή σου.");
      } else {
        const { data, error } = await supabase
          .from("user_collections")
          .upsert(
            {
              user_id: userId,
              issue_id: issueId,
              condition,
              for_trade: forTrade,
              notes: notes.trim() || null,
              verification_status: "declared",
            },
            { onConflict: "user_id,issue_id" }
          )
          .select(COLLECTION_SELECT)
          .single();

        if (error) throw error;
        setCollection(data as UserCollectionRecord);
        setFeedback(
          `Το ${issueLabel} προστέθηκε στη συλλογή σου! Για να κερδίσεις +${verifiedPoints} πόντους στο Leaderboard, ανέβασε φωτογραφία επιβεβαίωσης.`
        );
      }
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Δεν ήταν δυνατή η ενημέρωση της συλλογής."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateDetails = async (
    nextCondition: CollectionCondition,
    nextForTrade: boolean,
    nextNotes: string
  ) => {
    if (!collection) return;
    setErrorMsg(null);
    setFeedback(null);
    setBusyAction("details");

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("user_collections")
        .update({
          condition: nextCondition,
          for_trade: nextForTrade,
          notes: nextNotes.trim() || null,
        })
        .eq("id", collection.id)
        .select(COLLECTION_SELECT)
        .single();

      if (error) throw error;
      setCollection(data as UserCollectionRecord);
      setFeedback("Οι λεπτομέρειες της συλλογής αποθηκεύτηκαν.");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Αποτυχία αποθήκευσης αλλαγών."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleWishlist = async () => {
    setErrorMsg(null);
    setFeedback(null);
    setBusyAction("wishlist");

    try {
      const { supabase, userId } = await getAuthedUserId();
      if (!userId) {
        router.push(`/login?next=${encodeURIComponent(`/issue/${issueId}`)}`);
        return;
      }

      if (inWishlist) {
        const { error } = await supabase
          .from("wishlists")
          .delete()
          .eq("user_id", userId)
          .eq("issue_id", issueId);

        if (error) throw error;
        setInWishlist(false);
        setFeedback("Αφαιρέθηκε από το Wishlist.");
      } else {
        const { error } = await supabase
          .from("wishlists")
          .upsert(
            { user_id: userId, issue_id: issueId },
            { onConflict: "user_id,issue_id" }
          );

        if (error) throw error;
        setInWishlist(true);
        setFeedback("Προστέθηκε στο Wishlist σου!");
      }
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Δεν ήταν δυνατή η ενημέρωση του Wishlist."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleTriggerPhotoSelect = () => {
    if (!isAuthenticated) {
      router.push(`/login?next=${encodeURIComponent(`/issue/${issueId}`)}`);
      return;
    }
    fileInputRef.current?.click();
  };

  const handlePhotoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg(null);
    setFeedback(null);
    setCompressionInfo(null);
    setBusyAction("upload");

    try {
      const { supabase, userId } = await getAuthedUserId();
      if (!userId) {
        router.push(`/login?next=${encodeURIComponent(`/issue/${issueId}`)}`);
        return;
      }

      // 1. Client-side WebP compression + SHA-256 duplicate fingerprint
      const compressed = await compressImageToWebP(file, {
        maxWidth: 750,
        quality: 0.65,
      });

      const objectPath = `${userId}/${issueId}.${compressed.extension}`;

      // 2. Upload compressed image to user's own folder in Supabase Storage (1-year cache; URL uses ?v=timestamp)
      const { error: uploadError } = await supabase.storage
        .from(VERIFICATION_BUCKET)
        .upload(objectPath, compressed.blob, {
          contentType: compressed.mimeType,
          cacheControl: "31536000",
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from(VERIFICATION_BUCKET).getPublicUrl(objectPath);

      const cacheBustedUrl = `${publicUrl}?v=${Date.now()}`;

      // 3. Call server hybrid verification route (duplicate hash check + auto-verify / AI Vision)
      const verifyResponse = await fetch("/api/verify-issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          issueId,
          photoUrl: cacheBustedUrl,
          photoHash: compressed.sha256,
          verificationCode: isRare ? verificationCode : null,
          condition,
          forTrade,
          notes,
        }),
      });

      const verifyPayload = (await verifyResponse.json()) as {
        record?: UserCollectionRecord;
        message?: string;
        error?: string;
      };

      if (!verifyResponse.ok || !verifyPayload.record) {
        // Clean up uploaded file if duplicate hash or validation rejected it
        await removeStoredPhotosForIssue(supabase, userId);
        throw new Error(
          verifyPayload.error ?? "Αποτυχία επιβεβαίωσης φωτογραφίας."
        );
      }

      setCollection(verifyPayload.record);
      setCompressionInfo(
        `Συμπιέστηκε σε ${compressed.extension.toUpperCase()} (${compressed.width}×${compressed.height}px): ${formatBytes(
          compressed.originalSizeBytes
        )} → ${formatBytes(compressed.compressedSizeBytes)}`
      );
      setFeedback(
        verifyPayload.message ?? "Η φωτογραφία επεξεργάστηκε επιτυχώς!"
      );
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Αποτυχία ανεβάσματος φωτογραφίας."
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeletePhoto = async () => {
    if (!collection) return;
    setErrorMsg(null);
    setFeedback(null);
    setBusyAction("delete-photo");

    try {
      const { supabase, userId } = await getAuthedUserId();
      if (!userId) return;

      await removeStoredPhotosForIssue(supabase, userId);

      const { data, error } = await supabase
        .from("user_collections")
        .update({
          photo_url: null,
          photo_hash: null,
          verification_status: "declared",
          verification_note: null,
        })
        .eq("id", collection.id)
        .select(COLLECTION_SELECT)
        .single();

      if (error) throw error;
      setCollection(data as UserCollectionRecord);
      setCompressionInfo(null);
      setFeedback(
        "Η φωτογραφία διαγράφηκε και η κατάσταση επανήλθε σε «Δηλωμένη»."
      );
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Δεν ήταν δυνατή η διαγραφή της φωτογραφίας."
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="retro-card rounded-xl p-5 sm:p-6 bg-[#fffdf8] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-extrabold text-[#1b1917] flex items-center gap-2">
          <Bookmark className="h-5 w-5 text-[#c83e2b]" />
          <span>Ενέργειες Συλλέκτη</span>
        </h2>
        <Link
          href="/profile"
          className="font-mono-retro text-[11px] font-bold px-2.5 py-1 rounded bg-[#faf6ee] hover:bg-[#ede3d0] text-[#1e4e79] border border-[#d7cbb8] transition-colors"
        >
          Η Συλλογή μου →
        </Link>
      </div>

      {!isAuthenticated && (
        <div className="rounded-lg border border-[#d7cbb8] bg-[#faf6ee] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#3a352e]">
            Συνδέσου στον λογαριασμό σου για να αποθηκεύσεις αυτό το τεύχος στη
            συλλογή, στο Wishlist ή να ανεβάσεις φωτογραφία επιβεβαίωσης.
          </p>
          <Link
            href={`/login?next=${encodeURIComponent(`/issue/${issueId}`)}`}
            className="inline-flex items-center justify-center gap-1.5 shrink-0 rounded-md bg-[#d99b26] hover:bg-[#c98d1d] text-[#1b1917] font-bold text-xs px-3.5 py-2 border-2 border-[#26221d]"
          >
            <LogIn className="h-3.5 w-3.5" />
            <span>Σύνδεση</span>
          </Link>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-[#db8d84] bg-[#f8deda] p-3 text-xs text-[#9e2216] flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {feedback && (
        <div className="rounded-lg border border-[#96cca9] bg-[#e3f2ea] p-3 text-xs font-semibold text-[#1e5c3e] space-y-1">
          <p>{feedback}</p>
          {compressionInfo && (
            <p className="font-mono-retro text-[11px] opacity-85">
              {compressionInfo}
            </p>
          )}
        </div>
      )}

      {/* Active Status Summary Badges */}
      {(isOwned || inWishlist) && (
        <div className="flex flex-wrap gap-2 p-3 rounded-lg bg-[#faf6ee] border border-[#d7cbb8]">
          {isOwned && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e3f2ea] text-[#1e5c3e] border border-[#96cca9] px-3 py-1 text-xs font-bold">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Στη συλλογή σου • {selectedConditionInfo?.short}</span>
            </span>
          )}
          {inWishlist && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fce7e3] text-[#a32a1b] border border-[#e39c93] px-3 py-1 text-xs font-bold">
              <Heart className="h-3.5 w-3.5 fill-current" />
              <span>Στο Wishlist σου</span>
            </span>
          )}
          {isOwned && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${getVerificationBadgeStyle(
                verificationStatus
              )}`}
            >
              {verificationStatus === "pending" ? (
                <Clock className="h-3.5 w-3.5" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              <span>Κατάσταση: {VERIFICATION_LABELS[verificationStatus]}</span>
            </span>
          )}
        </div>
      )}

      {/* Primary Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={handleToggleOwned}
          className={`flex items-center justify-center gap-2 rounded-md px-4 py-3 text-sm font-bold border-2 border-[#26221d] transition-all cursor-pointer disabled:opacity-60 ${
            isOwned
              ? "bg-[#2a6f4e] text-[#fffdf8] shadow-none translate-y-0.5"
              : "bg-[#faf6ee] hover:bg-[#ede3d0] text-[#1b1917] shadow-[3px_3px_0px_#26221d]"
          }`}
        >
          {busyAction === "owned" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>
            {isOwned ? "Αφαίρεση από συλλογή" : "Το έχω στη συλλογή μου"}
          </span>
        </button>

        <button
          type="button"
          disabled={busyAction !== null}
          onClick={handleToggleWishlist}
          className={`flex items-center justify-center gap-2 rounded-md px-4 py-3 text-sm font-bold border-2 border-[#26221d] transition-all cursor-pointer disabled:opacity-60 ${
            inWishlist
              ? "bg-[#c83e2b] text-[#fffdf8] shadow-none translate-y-0.5"
              : "bg-[#faf6ee] hover:bg-[#ede3d0] text-[#1b1917] shadow-[3px_3px_0px_#26221d]"
          }`}
        >
          {busyAction === "wishlist" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Heart
              className={`h-4 w-4 shrink-0 ${inWishlist ? "fill-current" : ""}`}
            />
          )}
          <span>{inWishlist ? "Αφαίρεση από Wishlist" : "Στο Wishlist"}</span>
        </button>
      </div>

      {/* Condition, Trade toggle, Notes */}
      <div
        className={`rounded-lg border p-4 space-y-3 transition-colors ${
          isOwned
            ? "border-[#2a6f4e] bg-[#f4faf6]"
            : "border-[#dfd4c0] bg-[#faf6ee]/70 opacity-85"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <label
            htmlFor="comic-condition"
            className="text-xs font-extrabold uppercase tracking-wider text-[#1b1917]"
          >
            Κατάσταση Τεύχους (Condition)
          </label>
          {!isOwned && (
            <span className="text-[11px] text-[#5c554b]">
              Πάτησε «Το έχω στη συλλογή μου» για να το αποθηκεύσεις
            </span>
          )}
        </div>

        <select
          id="comic-condition"
          value={condition}
          disabled={!isOwned || busyAction !== null}
          onChange={(e) => {
            const next = e.target.value as CollectionCondition;
            setCondition(next);
            void handleUpdateDetails(next, forTrade, notes);
          }}
          className="w-full rounded-md border-2 border-[#26221d] bg-[#fffdf8] px-3 py-2 text-sm font-semibold text-[#1b1917] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
        >
          {CONDITION_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {selectedConditionInfo && (
          <p className="text-xs text-[#4d463e]">{selectedConditionInfo.hint}</p>
        )}

        {isOwned && (
          <div className="pt-2 border-t border-[#d6e9dc] space-y-3">
            <label className="flex items-center gap-2.5 text-xs font-bold text-[#1b1917] cursor-pointer">
              <input
                type="checkbox"
                checked={forTrade}
                disabled={busyAction !== null}
                onChange={(e) => {
                  const next = e.target.checked;
                  setForTrade(next);
                  void handleUpdateDetails(condition, next, notes);
                }}
                className="h-4 w-4 accent-[#c83e2b]"
              />
              <Repeat className="h-3.5 w-3.5 text-[#1e4e79]" />
              <span>Διαθέσιμο προς ανταλλαγή</span>
            </label>

            <div className="flex gap-2">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Προσωπικές σημειώσεις (π.χ. άθικτη ράχη, αγορά 1998)..."
                className="flex-1 rounded-md border border-[#26221d] bg-[#fffdf8] px-3 py-1.5 text-xs text-[#1b1917]"
              />
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  void handleUpdateDetails(condition, forTrade, notes)
                }
                className="rounded-md bg-[#26221d] hover:bg-[#3b352e] text-[#faf6ee] px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {busyAction === "details" ? "..." : "Αποθήκευση"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Hybrid Photo Verification Section */}
      <div className="rounded-lg border-2 border-[#26221d] bg-[#faf6ee] p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#1b1917] flex items-center gap-1.5">
              {isRare ? (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-[#c83e2b]" />
                  <span>Υβριδική Επιβεβαίωση Σπάνιου Τεύχους (AI Vision)</span>
                </>
              ) : (
                <>
                  <Zap className="h-3.5 w-3.5 text-[#2a6f4e]" />
                  <span>Άμεση Αυτόματη Επιβεβαίωση (+{verifiedPoints} πόντοι)</span>
                </>
              )}
            </p>
            <p className="text-[11px] text-[#5c554b]">
              {isRare
                ? `Σπάνιο τεύχος (+${verifiedPoints} πόντοι): προστασία από φωτογραφίες ίντερνετ με χειρόγραφο κωδικό.`
                : "Κοινό/ασυνήθιστο τεύχος: επιβεβαιώνεται αμέσως με έλεγχο διπλοτύπου (SHA-256) & συμπίεση WebP."}
            </p>
          </div>
          {isOwned && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getVerificationBadgeStyle(
                verificationStatus
              )}`}
            >
              {VERIFICATION_LABELS[verificationStatus]}
            </span>
          )}
        </div>

        {/* Rare Issue Code Slip Prompt */}
        {isRare && verificationStatus !== "verified" && (
          <div className="rounded-md border border-dashed border-[#c83e2b] bg-[#fffdf8] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9e2216]">
                Κωδικός για χαρτάκι δίπλα στο κόμικ:
              </span>
              <button
                type="button"
                onClick={handleRegenerateCode}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1e4e79] hover:underline cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Νέος κωδικός</span>
              </button>
            </div>
            <div className="flex items-center justify-center rounded bg-[#f7e7be] border-2 border-[#26221d] px-4 py-2 font-mono-retro text-base sm:text-lg font-extrabold tracking-wider text-[#1b1917]">
              {username ? `${username} • ` : ""}
              {verificationCode}
            </div>
            <p className="text-[11px] text-[#5c554b] leading-relaxed">
              Γράψε αυτόν τον κωδικό σε ένα μικρό χαρτάκι, ακούμπησέ το δίπλα
              στο εξώφυλλο και τράβα φωτογραφία. Αυτό αποτρέπει 100% τις
              φωτογραφίες από το Google.
            </p>
          </div>
        )}

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handlePhotoFileChange}
        />

        {/* Uploaded photo preview */}
        {collection?.photo_url && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 rounded-md border border-[#d7cbb8] bg-[#fffdf8] p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={collection.photo_url}
              alt={`Φωτογραφία επιβεβαίωσης ${issueLabel}`}
              width={80}
              height={96}
              loading="lazy"
              decoding="async"
              className="h-24 w-20 object-cover rounded border border-[#26221d] shrink-0 bg-[#f2eadb]"
            />
            <div className="flex-1 min-w-0 space-y-1.5">
              <p className="text-xs font-bold text-[#1b1917]">
                Ανεβασμένη φωτογραφία επιβεβαίωσης
              </p>
              {collection.verification_note && (
                <p className="text-[11px] text-[#4d463e] leading-snug">
                  {collection.verification_note}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3 pt-0.5">
                <a
                  href={collection.photo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1e4e79] hover:text-[#c83e2b] underline underline-offset-2"
                >
                  <span>Πλήρες μέγεθος</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleDeletePhoto}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9e2216] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>
                    {busyAction === "delete-photo"
                      ? "Διαγραφή..."
                      : "Διαγραφή φωτογραφίας"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={busyAction !== null}
          onClick={handleTriggerPhotoSelect}
          className="w-full flex items-center justify-center gap-2 rounded-md bg-[#d99b26] hover:bg-[#c98d1d] disabled:opacity-60 text-[#1b1917] font-bold text-sm px-4 py-3 border-2 border-[#26221d] shadow-[3px_3px_0px_#26221d] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
        >
          {busyAction === "upload" ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>
                {isRare
                  ? "Συμπίεση WebP & Έλεγχος AI..."
                  : "Συμπίεση WebP & Αυτόματη Επιβεβαίωση..."}
              </span>
            </>
          ) : (
            <>
              <Camera className="h-4 w-4" />
              <span>
                {collection?.photo_url
                  ? "Αντικατάσταση φωτογραφίας επιβεβαίωσης"
                  : isRare
                  ? "Ανέβασε φωτογραφία με τον κωδικό"
                  : "Ανέβασε φωτογραφία για άμεση επιβεβαίωση"}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
