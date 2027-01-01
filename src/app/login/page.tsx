import { Suspense } from "react";
import { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Σύνδεση — Greek Comics Vault",
  description: "Συνδέσου στον λογαριασμό σου στο Greek Comics Vault.",
};

export default function LoginPage() {
  return (
    <div className="max-w-md mx-auto my-6 sm:my-10">
      <div className="retro-card rounded-xl overflow-hidden bg-[#fffdf8]">
        <div className="bg-[#26221d] text-[#faf6ee] p-6 border-b-2 border-[#26221d]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#c83e2b] text-[#fffdf8] border border-[#faf6ee]/30">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold">
                Σύνδεση Συλλέκτη
              </h1>
              <p className="text-xs text-[#d7cbb8]">
                Διαχειρίσου τη συλλογή, το Wishlist και το Chat σου
              </p>
            </div>
          </div>
        </div>

        <div className="p-6">
          <Suspense fallback={<div className="text-sm text-[#5c554b]">Φόρτωση...</div>}>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
