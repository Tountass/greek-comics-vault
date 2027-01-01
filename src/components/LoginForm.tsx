"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, LogIn, Mail, Lock, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Λάθος email ή κωδικός πρόσβασης. Δοκίμασε ξανά.";
  }
  if (lower.includes("email not confirmed")) {
    return "Το email σου δεν έχει επιβεβαιωθεί ακόμα. Έλεγξε τα εισερχόμενα (ή τα ανεπιθύμητα) για τον σύνδεσμο επιβεβαίωσης.";
  }
  if (lower.includes("too many requests")) {
    return "Πολλές προσπάθειες σύνδεσης. Περίμενε λίγο και προσπάθησε ξανά.";
  }
  return message;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next") ?? "/";
  const safeNext =
    nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  const callbackError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    callbackError === "auth_callback_failed"
      ? "Ο σύνδεσμος επιβεβαίωσης δεν είναι πλέον έγκυρος. Δοκίμασε να συνδεθείς ξανά."
      : null
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMsg(translateAuthError(error.message));
        setLoading(false);
        return;
      }

      router.push(safeNext);
      router.refresh();
    } catch {
      setErrorMsg("Παρουσιάστηκε απρόσμενο σφάλμα σύνδεσης. Προσπάθησε ξανά.");
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMsg && (
        <div className="rounded-lg border border-[#db8d84] bg-[#f8deda] p-3 text-xs sm:text-sm text-[#9e2216] flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="login-email"
          className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
        >
          Email
        </label>
        <div className="relative">
          <Mail className="h-4 w-4 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="collector@example.com"
            className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-9 pr-3 py-2.5 text-sm text-[#1b1917] focus:outline-none focus:ring-2 focus:ring-[#c83e2b]"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="login-password"
          className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
        >
          Κωδικός Πρόσβασης
        </label>
        <div className="relative">
          <Lock className="h-4 w-4 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-9 pr-3 py-2.5 text-sm text-[#1b1917] focus:outline-none focus:ring-2 focus:ring-[#c83e2b]"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#c83e2b] hover:bg-[#b13322] disabled:opacity-60 text-[#fffdf8] font-bold text-sm px-4 py-3 border-2 border-[#26221d] shadow-[3px_3px_0px_#26221d] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Σύνδεση...</span>
          </>
        ) : (
          <>
            <LogIn className="h-4 w-4" />
            <span>Σύνδεση στον Λογαριασμό</span>
          </>
        )}
      </button>

      <p className="text-center text-xs sm:text-sm text-[#5c554b] pt-2">
        Δεν έχεις ακόμα λογαριασμό;{" "}
        <Link
          href={`/register${safeNext !== "/" ? `?next=${encodeURIComponent(safeNext)}` : ""}`}
          className="font-bold text-[#1e4e79] hover:text-[#c83e2b] underline underline-offset-4"
        >
          Δημιουργία λογαριασμού
        </Link>
      </p>
    </form>
  );
}
