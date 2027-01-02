import type { Metadata } from "next";
import "./globals.css";
import { Navbar, type NavbarUser } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getCurrentUserProfile } from "@/lib/supabase/queries";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://greek-comics-vault.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Greek Comics Vault — Κατάλογος & Κοινότητα Παλιών Ελληνικών Κόμικς",
    template: "%s | Greek Comics Vault",
  },
  description:
    "Ο ψηφιακός κατάλογος και η κοινότητα συλλεκτών για κλασικά ελληνικά κόμικς: Μίκυ Μάους, Μπλεκ, Ζαγκόρ και θρυλικά τεύχη των ελληνικών περιπτέρων.",
  keywords: [
    "ελληνικά κόμικς",
    "Μίκυ Μάους",
    "Μπλεκ",
    "Ζαγκόρ",
    "συλλέκτες κόμικς",
    "κατάλογος κόμικς",
    "Τερζόπουλος",
    "Ανεμοδουράς",
  ],
  openGraph: {
    type: "website",
    locale: "el_GR",
    url: siteUrl,
    siteName: "Greek Comics Vault",
    title: "Greek Comics Vault — Κατάλογος & Κοινότητα Παλιών Ελληνικών Κόμικς",
    description:
      "Κατέγραψε τη συλλογή σου, επιβεβαίωσε σπάνια τεύχη με φωτογραφία, κέρδισε badges και συζήτησε με άλλους Έλληνες συλλέκτες.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Greek Comics Vault — Παλιά Ελληνικά Κόμικς",
    description:
      "Ο ψηφιακός κατάλογος και η κοινότητα συλλεκτών για Μίκυ Μάους, Μπλεκ, Ζαγκόρ και κλασικές ελληνικές εκδόσεις.",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialUser: NavbarUser | null = null;
  try {
    const authUser = await getCurrentUserProfile();
    if (authUser) {
      initialUser = {
        id: authUser.id,
        email: authUser.email,
        username: authUser.profile?.username ?? null,
        points: authUser.profile?.points ?? 0,
        role: authUser.profile?.role ?? "user",
      };
    }
  } catch {
    initialUser = null;
  }

  const themeInitScript = `
    (function () {
      try {
        var saved = window.localStorage.getItem('gcv-theme');
        var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        var isDark = saved ? saved === 'dark' : prefersDark;
        if (isDark) {
          document.documentElement.classList.add('dark');
          document.documentElement.style.colorScheme = 'dark';
        } else {
          document.documentElement.classList.remove('dark');
          document.documentElement.style.colorScheme = 'light';
        }
      } catch (e) {}
    })();
  `;

  return (
    <html lang="el" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&family=Roboto+Slab:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col antialiased selection:bg-[#f2c14e]/50 selection:text-[#1b1917]">
        <Navbar initialUser={initialUser} />
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
