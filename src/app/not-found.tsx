import Link from "next/link";
import { ArrowLeft, BookX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="retro-card rounded-xl p-10 text-center max-w-lg mx-auto my-12 space-y-4">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#f8deda] border-2 border-[#26221d] text-[#c83e2b]">
        <BookX className="h-7 w-7" />
      </div>
      <h1 className="font-display text-2xl font-extrabold text-[#1b1917]">
        Το τεύχος δεν βρέθηκε στο αρχείο
      </h1>
      <p className="text-sm text-[#5c554b]">
        Ίσως η σελίδα που αναζητάς έχει μετακινηθεί ή το τεύχος δεν έχει
        καταχωρηθεί ακόμα στον κατάλογο.
      </p>
      <div className="pt-2">
        <Link
          href="/catalog"
          className="inline-flex items-center gap-2 rounded-md bg-[#26221d] hover:bg-[#3a342d] text-[#faf6ee] font-bold text-sm px-5 py-2.5"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Επιστροφή στον Κατάλογο</span>
        </Link>
      </div>
    </div>
  );
}
