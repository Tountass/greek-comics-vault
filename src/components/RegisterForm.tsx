"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  User,
  UserPlus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function translateRegisterError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("user already registered")) {
    return "Υπάρχει ήδη λογαριασμός με αυτό το email. Δοκίμασε να συνδεθείς.";
  }
  if (lower.includes("password should be at least")) {
    return "Ο κωδικός πρόσβασης πρέπει να έχει τουλάχιστον 6 χαρακτήρες.";
  }
  if (lower.includes("unable to validate email address")) {
    return "Η διεύθυνση email δεν είναι έγκυρη.";
  }
  return message;
}

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next") ?? "/";
  const safeNext =
    nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsEmailConfirmation, setNeedsEmailConfirmation] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanUsername = username.trim();
    if (cleanUsername.length < 3) {
      setErrorMsg("Το όνομα χρήστη πρέπει να έχει τουλάχιστον 3 χαρακτήρες.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            username: cleanUsername,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
            safeNext
          )}`,
        },
      });

      if (error) {
        setErrorMsg(translateRegisterError(error.message));
        setLoading(false);
        return;
      }

      if (data.session) {
        router.push(safeNext);
        router.refresh();
      } else {
        setNeedsEmailConfirmation(true);
        setLoading(false);
      }
    } catch {
      setErrorMsg("Παρουσιάστηκε σφάλμα κατά την εγγραφή. Προσπάθησε ξανά.");
      setLoading(false);
    }
  };

  if (needsEmailConfirmation) {
    return (
      <div className="space-y-4 text-center py-2">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e3f2ea] border-2 border-[#26221d] text-[#2a6f4e]">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="font-display text-xl font-extrabold text-[#1b1917]">
          Έλεγξε το email σου!
        </h2>
        <p className="text-sm text-[#4d463e] leading-relaxed">
          Στείλαμε έναν σύνδεσμο επιβεβαίωσης στο{" "}
          <strong className="text-[#1b1917]">{email}</strong>. Πάτησε τον
          σύνδεσμο για να ενεργοποιήσεις τον λογαριασμό σου και να συνδεθείς.
        </p>
        <div className="pt-2">
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-md bg-[#26221d] text-[#faf6ee] font-bold text-sm px-5 py-2.5"
          >
            Μετάβαση στη Σύνδεση
          </Link>
        </div>
      </div>
    );
  }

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
          htmlFor="register-username"
          className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
        >
          Όνομα Χρήστη (Username)
        </label>
        <div className="relative">
          <User className="h-4 w-4 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="register-username"
            type="text"
            required
            minLength={3}
            maxLength={32}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="π.χ. LimnoupoliFan"
            className="w-full rounded-md border-2 border-[#26221d] bg-[#faf6ee] pl-9 pr-3 py-2.5 text-sm text-[#1b1917] focus:outline-none focus:ring-2 focus:ring-[#c83e2b]"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="register-email"
          className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
        >
          Email
        </label>
        <div className="relative">
          <Mail className="h-4 w-4 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="register-email"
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
          htmlFor="register-password"
          className="text-xs font-extrabold uppercase tracking-wider text-[#3a352e]"
        >
          Κωδικός Πρόσβασης (τουλ. 6 χαρακτήρες)
        </label>
        <div className="relative">
          <Lock className="h-4 w-4 text-[#5c554b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="register-password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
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
        className="w-full inline-flex items-center justify-center gap-2 rounded-md bg-[#1e4e79] hover:bg-[#173d60] disabled:opacity-60 text-[#fffdf8] font-bold text-sm px-4 py-3 border-2 border-[#26221d] shadow-[3px_3px_0px_#26221d] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Δημιουργία λογαριασμού...</span>
          </>
        ) : (
          <>
            <UserPlus className="h-4 w-4" />
            <span>Εγγραφή Συλλέκτη</span>
          </>
        )}
      </button>

      <p className="text-center text-xs sm:text-sm text-[#5c554b] pt-2">
        Έχεις ήδη λογαριασμό;{" "}
        <Link
          href={`/login${safeNext !== "/" ? `?next=${encodeURIComponent(safeNext)}` : ""}`}
          className="font-bold text-[#1e4e79] hover:text-[#c83e2b] underline underline-offset-4"
        >
          Σύνδεση
        </Link>
      </p>
    </form>
  );
}
