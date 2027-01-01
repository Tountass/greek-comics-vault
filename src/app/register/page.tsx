import { Suspense } from "react";
import { Metadata } from "next";
import { UserPlus } from "lucide-react";
import { RegisterForm } from "@/components/RegisterForm";

export const metadata: Metadata = {
  title: "Εγγραφή — Greek Comics Vault",
  description:
    "Δημιούργησε δωρεάν λογαριασμό συλλέκτη στο Greek Comics Vault.",
};

export default function RegisterPage() {
  return (
    <div className="max-w-md mx-auto my-6 sm:my-10">
      <div className="retro-card rounded-xl overflow-hidden bg-[#fffdf8]">
        <div className="bg-[#1e4e79] text-[#fffdf8] p-6 border-b-2 border-[#26221d]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#d99b26] text-[#1b1917] border border-[#26221d]">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold">
                Νέος Συλλέκτης
              </h1>
              <p className="text-xs text-[#e2edf6]">
                Φτιάξε το προφίλ σου και ξεκίνησε την καταγραφή τευχών
              </p>
            </div>
          </div>
        </div>

        <div className="p-6">
          <Suspense fallback={<div className="text-sm text-[#5c554b]">Φόρτωση...</div>}>
            <RegisterForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
