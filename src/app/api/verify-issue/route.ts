import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { CollectionCondition } from "@/types/comics";

interface VerifyRequestBody {
  issueId: string;
  photoUrl: string;
  photoHash: string;
  verificationCode?: string | null;
  condition?: CollectionCondition;
  forTrade?: boolean;
  notes?: string | null;
}

interface AiVisionAssessment {
  is_physical_comic: boolean;
  matches_issue: boolean;
  has_verification_note: boolean;
  confidence: number;
  reason_el: string;
}

const VALID_CONDITIONS = new Set<CollectionCondition>([
  "mint",
  "very_fine",
  "good",
  "worn",
]);

function getServerAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secretKey) return null;
  return createSupabaseAdmin(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function runGeminiRareIssueCheck(params: {
  photoUrl: string;
  seriesTitle: string;
  issueNumber: number;
  issueTitle: string;
  username: string;
  verificationCode: string;
}): Promise<AiVisionAssessment | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const imgRes = await fetch(params.photoUrl);
  if (!imgRes.ok) {
    throw new Error("Δεν ήταν δυνατή η ανάγνωση της φωτογραφίας για έλεγχο AI.");
  }

  const contentType = imgRes.headers.get("content-type") ?? "image/webp";
  const arrayBuf = await imgRes.arrayBuffer();
  const base64Data = Buffer.from(arrayBuf).toString("base64");

  const ai = new GoogleGenAI({ vertexai: false, apiKey });
  const model = process.env.GEMINI_VISION_MODEL || "gemini-2.5-flash";

  const prompt = [
    `Είσαι αυστηρός αλλά δίκαιος ελεγκτής για συλλεκτικά ελληνικά κόμικς.`,
    `Αναμενόμενο τεύχος: "${params.seriesTitle}" #${params.issueNumber} ("${params.issueTitle}").`,
    `Αναμενόμενος κωδικός σε χειρόγραφο χαρτάκι δίπλα στο κόμικ: "${params.verificationCode}" (ή/και το username "${params.username}").`,
    `Εξέτασε τη φωτογραφία και απάντησε αποκλειστικά σε JSON:`,
    `1. is_physical_comic: true μόνο αν πρόκειται για πραγματική φωτογραφία φυσικού κόμικς (όχι καθαρό ψηφιακό scan ή screenshot οθόνης).`,
    `2. matches_issue: true αν φαίνεται ότι ταιριάζει με τη σειρά "${params.seriesTitle}" (και αν φαίνεται ο αριθμός τεύχους, ταιριάζει με το #${params.issueNumber}).`,
    `3. has_verification_note: true μόνο αν υπάρχει φυσικό χαρτάκι/σημείωση μέσα στη φωτογραφία με τον κωδικό "${params.verificationCode}" ή το username "${params.username}".`,
    `4. confidence: αριθμός 0 έως 1.`,
    `5. reason_el: σύντομη εξήγηση 1-2 προτάσεων στα Ελληνικά για τον συλλέκτη.`,
  ].join("\n");

  const responseSchema: Record<string, unknown> = {
    type: "object",
    properties: {
      is_physical_comic: { type: "boolean" },
      matches_issue: { type: "boolean" },
      has_verification_note: { type: "boolean" },
      confidence: { type: "number" },
      reason_el: { type: "string" },
    },
    required: [
      "is_physical_comic",
      "matches_issue",
      "has_verification_note",
      "confidence",
      "reason_el",
    ],
  };

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType: contentType.split(";")[0] || "image/webp",
              data: base64Data,
            },
          },
          { text: prompt },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: responseSchema,
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) return null;

  return JSON.parse(rawText) as AiVisionAssessment;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Απαιτείται σύνδεση για επιβεβαίωση φωτογραφίας." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as VerifyRequestBody;
    const { issueId, photoUrl, photoHash } = body;

    if (!issueId || !photoUrl || !photoHash) {
      return NextResponse.json(
        { error: "Λείπουν απαραίτητα στοιχεία φωτογραφίας." },
        { status: 400 }
      );
    }

    // Ensure photoUrl belongs to this project's public Storage bucket & user's own folder
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    const expectedPrefix = `${supabaseUrl}/storage/v1/object/public/issue-verifications/${user.id}/`;
    if (!photoUrl.startsWith(expectedPrefix)) {
      return NextResponse.json(
        { error: "Μη έγκυρη διαδρομή φωτογραφίας." },
        { status: 400 }
      );
    }

    const condition: CollectionCondition =
      body.condition && VALID_CONDITIONS.has(body.condition)
        ? body.condition
        : "very_fine";
    const forTrade = Boolean(body.forTrade);
    const notes = body.notes?.trim() || null;
    const verificationCode = body.verificationCode?.trim() || null;

    // Fetch issue metadata & user profile
    const [{ data: issueRow }, { data: profileRow }] = await Promise.all([
      supabase
        .from("issues")
        .select("id, issue_number, title, rarity_weight, series:series_id(title)")
        .eq("id", issueId)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("username")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    if (!issueRow) {
      return NextResponse.json(
        { error: "Το τεύχος δεν βρέθηκε στον κατάλογο." },
        { status: 404 }
      );
    }

    const isRare = issueRow.rarity_weight >= 4;
    const seriesJoin = Array.isArray(issueRow.series)
      ? issueRow.series[0]
      : issueRow.series;
    const seriesTitle =
      (seriesJoin as { title?: string } | null)?.title ?? "Κόμικ";
    const username =
      profileRow?.username ?? user.email?.split("@")[0] ?? "Συλλέκτης";

    // Step 1: Upsert into user_collections via authenticated client.
    // Postgres trigger handles:
    //  - Unique photo_hash check (blocks reused/stolen photos)
    //  - Instant auto-verify for common/uncommon issues (rarity_weight <= 3)
    //  - Safe 'pending' initial status for rare issues (rarity_weight >= 4)
    //  - Automatic points recalculation on profiles
    const { data: savedRow, error: upsertError } = await supabase
      .from("user_collections")
      .upsert(
        {
          user_id: user.id,
          issue_id: issueId,
          condition,
          for_trade: forTrade,
          notes,
          photo_url: photoUrl,
          photo_hash: photoHash,
          verification_code: isRare ? verificationCode : null,
          verification_status: isRare ? "pending" : "verified",
          verification_note: isRare
            ? "Αναμονή ελέγχου σπάνιου τεύχους."
            : "Αυτόματη επιβεβαίωση (κοινό/ασυνήθιστο τεύχος με έλεγχο διπλοτύπου).",
        },
        { onConflict: "user_id,issue_id" }
      )
      .select(
        "id, user_id, issue_id, condition, verification_status, photo_url, photo_hash, verification_code, verification_note, verified_at, notes, for_trade, created_at"
      )
      .single();

    if (upsertError) {
      if (
        upsertError.code === "23505" &&
        upsertError.message.includes("photo_hash")
      ) {
        return NextResponse.json(
          {
            error:
              "Αυτή η φωτογραφία έχει ήδη χρησιμοποιηθεί σε άλλο τεύχος ή λογαριασμό. Ανέβασε μια νέα πρωτότυπη φωτογραφία.",
          },
          { status: 409 }
        );
      }
      throw upsertError;
    }

    // Common / Uncommon issue -> already auto-verified by Postgres trigger!
    const conditionBonus =
      condition === "mint"
        ? 5
        : condition === "very_fine"
        ? 3
        : condition === "good"
        ? 1
        : 0;
    const earnedPoints = issueRow.rarity_weight * 10 + conditionBonus;

    if (!isRare) {
      return NextResponse.json({
        record: savedRow,
        mode: "auto_common",
        message: `Αυτόματη επιβεβαίωση! Κέρδισες +${earnedPoints} πόντους (+ τυχόν μπόνους ολοκλήρωσης σειράς).`,
      });
    }

    // Rare / Very Rare issue -> run Gemini AI Vision if configured
    if (!verificationCode) {
      return NextResponse.json({
        record: savedRow,
        mode: "rare_pending_no_code",
        message:
          "Η φωτογραφία αποθηκεύτηκε σε έλεγχο. Για αυτόματη επιβεβαίωση σπάνιου τεύχους χρειάζεται και το χαρτάκι με τον κωδικό.",
      });
    }

    const adminClient = getServerAdminSupabase();
    if (!process.env.GEMINI_API_KEY || !adminClient) {
      return NextResponse.json({
        record: savedRow,
        mode: "rare_pending_ai_not_configured",
        message:
          "Η φωτογραφία και ο κωδικός σου αποθηκεύτηκαν «Σε έλεγχο»! Μόλις προστεθούν τα GEMINI_API_KEY & SUPABASE_SECRET_KEY στον server, τα σπάνια τεύχη θα ελέγχονται αυτόματα από AI Vision σε 2 δευτερόλεπτα.",
      });
    }

    try {
      const aiResult = await runGeminiRareIssueCheck({
        photoUrl,
        seriesTitle,
        issueNumber: issueRow.issue_number,
        issueTitle: issueRow.title,
        username,
        verificationCode,
      });

      const approved =
        aiResult !== null &&
        aiResult.is_physical_comic &&
        aiResult.matches_issue &&
        aiResult.has_verification_note &&
        aiResult.confidence >= 0.7;

      const finalStatus = approved ? "verified" : "pending";
      const finalNote =
        aiResult?.reason_el ??
        (approved
          ? "Επιβεβαιώθηκε αυτόματα από AI Vision."
          : "Δεν επιβεβαιώθηκαν όλα τα στοιχεία — παραμένει σε έλεγχο.");

      const { data: updatedRow, error: adminUpdateError } = await adminClient
        .from("user_collections")
        .update({
          verification_status: finalStatus,
          verification_note: finalNote,
          verified_at: approved ? new Date().toISOString() : null,
        })
        .eq("id", savedRow.id)
        .select(
          "id, user_id, issue_id, condition, verification_status, photo_url, photo_hash, verification_code, verification_note, verified_at, notes, for_trade, created_at"
        )
        .single();

      if (adminUpdateError) throw adminUpdateError;

      return NextResponse.json({
        record: updatedRow,
        mode: approved ? "ai_verified" : "ai_needs_retry",
        aiResult,
        message: approved
          ? `Επιβεβαιώθηκε αυτόματα από AI Vision (+${earnedPoints} πόντοι)! ${finalNote}`
          : `Το AI Vision δεν μπόρεσε να το εγκρίνει αυτόματα (παραμένει «Σε έλεγχο»): ${finalNote}`,
      });
    } catch {
      return NextResponse.json({
        record: savedRow,
        mode: "ai_fallback_pending",
        message:
          "Η φωτογραφία αποθηκεύτηκε κανονικά «Σε έλεγχο» (προσωρινή αδυναμία επικοινωνίας με το AI Vision).",
      });
    }
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Απρόσμενο σφάλμα κατά την επιβεβαίωση φωτογραφίας.",
      },
      { status: 500 }
    );
  }
}
