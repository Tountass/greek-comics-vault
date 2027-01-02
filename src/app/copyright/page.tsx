import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  FileWarning,
  Globe,
  Mail,
  Scale,
  ShieldCheck,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Πνευματικά Δικαιώματα & Notice and Takedown (DMCA)",
  description:
    "Πολιτική πνευματικών δικαιωμάτων, αποποίηση ευθύνης και διαδικασία άμεσης αφαίρεσης (Notice & Takedown / DMCA) του Greek Comics Vault.",
};

export default function CopyrightPage() {
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-semibold text-[#5c554b]">
        <Link
          href="/"
          className="inline-flex items-center gap-1 hover:text-[#c83e2b] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Αρχική</span>
        </Link>
        <span>/</span>
        <span className="text-[#1b1917] font-bold">
          Πνευματικά Δικαιώματα &amp; DMCA
        </span>
      </nav>

      {/* Header */}
      <header className="retro-card rounded-xl p-6 sm:p-8 bg-[#fffdf8] space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#26221d] bg-[#f7e7be] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#1b1917]">
          <Scale className="h-3.5 w-3.5 text-[#c83e2b]" />
          <span>Νομική Σημείωση &amp; Notice / Takedown</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1b1917]">
          Πνευματικά Δικαιώματα &amp; Πολιτική Αφαίρεσης (DMCA)
        </h1>
        <p className="text-sm sm:text-base text-[#4d463e] leading-relaxed">
          Το <strong>Greek Comics Vault</strong> είναι μια ανεξάρτητη,
          συλλεκτική πλατφόρμα αρχειοθέτησης και καταγραφής παλιών ελληνικών
          εκδόσεων κόμικς. Σεβόμαστε απόλυτα τα πνευματικά δικαιώματα όλων των
          δημιουργών, εκδοτών και φωτογράφων/σαρωτών.
        </p>
      </header>

      {/* Key Principles */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="retro-panel rounded-xl p-5 bg-[#fffdf8] space-y-2.5">
          <h2 className="font-display text-lg font-extrabold text-[#1b1917] flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#2a6f4e]" />
            <span>Ανεξάρτητη Πλατφόρμα (Non-Affiliation)</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#4d463e] leading-relaxed">
            Το Greek Comics Vault <strong>δεν συνδέεται</strong>, δεν
            υποστηρίζεται και δεν εκπροσωπεί την The Walt Disney Company, τη
            Sergio Bonelli Editore, την EsseGesse, τις Εκδόσεις Τερζόπουλος /
            Νέα Ακτίνα, τις Εκδόσεις Ανεμοδουράς ή οποιονδήποτε άλλο εκδοτικό
            οίκο. Όλα τα εμπορικά σήματα, οι τίτλοι, οι ήρωες και τα εξώφυλλα
            ανήκουν αποκλειστικά στους νόμιμους δικαιούχους τους.
          </p>
        </div>

        <div className="retro-panel rounded-xl p-5 bg-[#fffdf8] space-y-2.5">
          <h2 className="font-display text-lg font-extrabold text-[#1b1917] flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#c83e2b]" />
            <span>Καμία Φιλοξενία Ολόκληρων Τευχών</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#4d463e] leading-relaxed">
            Η πλατφόρμα <strong>δεν φιλοξενεί</strong>, δεν αναπαράγει και δεν
            παρέχει συνδέσμους για ανάγνωση ή λήψη ολόκληρων τευχών κόμικς
            (PDF, CBR, CBZ κλπ.). Προβάλλονται αποκλειστικά{" "}
            <strong>μικρογραφίες εξωφύλλων χαμηλής ανάλυσης</strong> (έως
            400px πλάτος, ακατάλληλες για εκτύπωση) αποκλειστικά για λόγους
            ταυτοποίησης, βιβλιογραφικής τεκμηρίωσης και οργάνωσης προσωπικών
            συλλογών.
          </p>
        </div>
      </section>

      {/* Catalog Info & Community Photos */}
      <section className="retro-panel rounded-xl p-6 bg-[#fffdf8] space-y-3">
        <h2 className="font-display text-xl font-extrabold text-[#1b1917]">
          Αρχειοθέτηση Καταλόγου &amp; Φωτογραφίες Μελών
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm text-[#3a352e] leading-relaxed">
          <li>
            Τα βιβλιογραφικά στοιχεία εκδόσεων (αριθμοί τευχών, έτη κυκλοφορίας,
            εκδότες) και οι μικρογραφίες εξωφύλλων χρησιμοποιούνται αποκλειστικά
            για την τεκμηρίωση και διατήρηση της ιστορίας των παλιών ελληνικών
            εκδόσεων κόμικς.
          </li>
          <li>
            Οι φωτογραφίες επιβεβαίωσης συλλογής ανεβαίνουν από τα ίδια τα μέλη
            της κοινότητας για τα δικά τους φυσικά αντίτυπα. Κάθε χρήστης φέρει
            την αποκλειστική ευθύνη να ανεβάζει μόνο δικές του φωτογραφίες.
          </li>
          <li>
            Οποιοσδήποτε δικαιούχος πνευματικών δικαιωμάτων ή δημιουργός εικόνας
            μπορεί να ζητήσει την άμεση αφαίρεση ή αντικατάσταση οποιασδήποτε
            μικρογραφίας μέσω της παρακάτω διαδικασίας.
          </li>
        </ul>
      </section>

      {/* Notice & Takedown (Greek) */}
      <section className="retro-card rounded-xl p-6 sm:p-7 bg-[#faf6ee] space-y-4">
        <h2 className="font-display text-xl font-extrabold text-[#1b1917] flex items-center gap-2">
          <FileWarning className="h-5 w-5 text-[#c83e2b]" />
          <span>Διαδικασία Αφαίρεσης Υλικού (Notice &amp; Takedown)</span>
        </h2>
        <p className="text-sm text-[#3a352e] leading-relaxed">
          Εάν είστε δικαιούχος πνευματικών δικαιωμάτων (ή εξουσιοδοτημένος
          εκπρόσωπος) ή δημιουργός μιας φωτογραφίας/σάρωσης και επιθυμείτε την
          αφαίρεση συγκεκριμένου περιεχομένου, παρακαλούμε στείλτε μας ένα
          μήνυμα που να περιλαμβάνει:
        </p>
        <ol className="list-decimal pl-5 space-y-1.5 text-sm text-[#3a352e]">
          <li>
            Το ακριβές URL της σελίδας ή/και της εικόνας που ζητάτε να
            αφαιρεθεί.
          </li>
          <li>
            Στοιχεία επικοινωνίας και δήλωση ότι είστε ο δικαιούχος ή
            εξουσιοδοτημένος εκπρόσωπος του δικαιούχου.
          </li>
        </ol>
        <p className="text-sm font-semibold text-[#1b1917]">
          Δεσμευόμαστε να εξετάζουμε και να αφαιρούμε έγκυρα αιτήματα εντός{" "}
          <span className="text-[#c83e2b]">48 ωρών</span>.
        </p>

        <div className="rounded-lg border-2 border-[#26221d] bg-[#fffdf8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Mail className="h-5 w-5 text-[#1e4e79] shrink-0" />
            <div className="text-xs sm:text-sm">
              <p className="font-bold text-[#1b1917]">
                Επικοινωνία για θέματα Copyright / DMCA:
              </p>
              {contactEmail ? (
                <a
                  href={`mailto:${contactEmail}?subject=Copyright%20%2F%20Takedown%20Request%20-%20Greek%20Comics%20Vault`}
                  className="font-mono-retro font-bold text-[#1e4e79] hover:text-[#c83e2b] underline"
                >
                  {contactEmail}
                </a>
              ) : (
                <p className="text-[#5c554b]">
                  Μέσω της φόρμας επικοινωνίας/διαχείρισης ή του αποθετηρίου{" "}
                  <a
                    href="https://github.com/Tountass/greek-comics-vault/issues"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#1e4e79] hover:text-[#c83e2b] underline"
                  >
                    GitHub Issues
                  </a>{" "}
                  (ή ορίζοντας <code>NEXT_PUBLIC_CONTACT_EMAIL</code>).
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* English Notice & Takedown Summary for International Rights Holders */}
      <section className="retro-panel rounded-xl p-6 bg-[#fffdf8] space-y-3">
        <h2 className="font-display text-lg font-extrabold text-[#1b1917] flex items-center gap-2">
          <Globe className="h-5 w-5 text-[#1e4e79]" />
          <span>English Summary — Copyright &amp; DMCA Notice and Takedown</span>
        </h2>
        <p className="text-xs sm:text-sm text-[#4d463e] leading-relaxed">
          <strong>Greek Comics Vault</strong> is an independent, non-official
          collector catalog documenting historic Greek comic book editions. We
          are not affiliated with or endorsed by The Walt Disney Company, Sergio
          Bonelli Editore, or any comic book publisher. All trademarks, titles,
          characters, and cover artwork belong to their respective owners.
        </p>
        <p className="text-xs sm:text-sm text-[#4d463e] leading-relaxed">
          We <strong>never host or link to full comic scans</strong> for reading
          or download. Only low-resolution cover thumbnails (max 400px wide) are
          displayed strictly for bibliographic identification and collection
          tracking. If you are a rights holder or original scanner and wish to
          request prompt removal of any thumbnail or entry, please contact us
          with the exact URL(s); valid takedown requests are honored within{" "}
          <strong>48 hours</strong>.
        </p>
      </section>
    </div>
  );
}
