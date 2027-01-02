"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen,
  Home,
  Library,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  ShieldCheck,
  Trophy,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV_ITEMS = [
  { href: "/", label: "Αρχική", icon: Home },
  { href: "/catalog", label: "Κατάλογος", icon: Library },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/chat", label: "Chat", icon: MessageSquare },
];

export interface NavbarUser {
  id: string;
  email: string | null;
  username: string | null;
  points: number;
  role: "user" | "moderator" | "admin";
}

interface NavbarProps {
  initialUser: NavbarUser | null;
}

export function Navbar({ initialUser }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<NavbarUser | null>(initialUser);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setUser(initialUser);
  }, [initialUser]);

  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "INITIAL_SESSION") {
        // SSR already provided initialUser; skip redundant client profiles fetch
        return;
      }

      if (!session?.user) {
        setUser(null);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("username, points, role")
        .eq("id", session.user.id)
        .maybeSingle();

      setUser({
        id: session.user.id,
        email: session.user.email ?? null,
        username:
          profile?.username ??
          (session.user.user_metadata?.username as string | undefined) ??
          session.user.email?.split("@")[0] ??
          "Συλλέκτης",
        points: profile?.points ?? 0,
        role: (profile?.role as NavbarUser["role"] | undefined) ?? "user",
      });
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setSigningOut(false);
    setMobileOpen(false);
    router.refresh();
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return (
      pathname === href ||
      pathname.startsWith(`${href}/`) ||
      (href === "/catalog" &&
        (pathname.startsWith("/series/") || pathname.startsWith("/issue/")))
    );
  };

  const displayName =
    user?.username ?? user?.email?.split("@")[0] ?? "Συλλέκτης";

  return (
    <header className="sticky top-0 z-40 bg-[#faf6ee] border-b-2 border-[#26221d]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-2 lg:gap-4">
          {/* Brand */}
          <Link
            href="/"
            className="flex items-center gap-2.5 lg:gap-3 group focus:outline-none shrink-0"
          >
            <div className="flex h-9 w-9 lg:h-10 lg:w-10 shrink-0 items-center justify-center rounded-md bg-[#c83e2b] text-[#fffdf8] border-2 border-[#26221d] shadow-[2px_2px_0px_#26221d] group-hover:-translate-y-0.5 transition-transform">
              <BookOpen className="h-4 w-4 lg:h-5 lg:w-5" />
            </div>
            <div className="leading-tight min-w-0">
              <span className="font-display font-extrabold text-sm sm:text-base lg:text-lg tracking-tight text-[#1b1917] block whitespace-nowrap">
                Greek Comics Vault
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#5c554b] hidden xl:block whitespace-nowrap">
                Αρχείο &amp; Κοινότητα Συλλεκτών
              </span>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-0.5 lg:gap-1 shrink-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 lg:gap-2 px-2.5 lg:px-3 py-1.5 lg:py-2 rounded-md text-xs lg:text-sm font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? "bg-[#26221d] text-[#faf6ee]"
                      : "text-[#3a352e] hover:bg-[#ede3d0] hover:text-[#1b1917]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Auth Actions + Theme Toggle */}
          <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
            <ThemeToggle />
            {user ? (
              <div className="hidden sm:flex items-center gap-1.5 lg:gap-2 shrink-0">
                {user.role === "admin" && (
                  <Link
                    href="/admin"
                    title="Πίνακας Διαχείρισης"
                    className={`inline-flex items-center gap-1 rounded-md border-2 border-[#26221d] px-2 lg:px-2.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                      pathname === "/admin"
                        ? "bg-[#c83e2b] text-[#fffdf8]"
                        : "bg-[#f8deda] hover:bg-[#f2cbc5] text-[#9e2216]"
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>Admin</span>
                  </Link>
                )}
                <Link
                  href="/profile"
                  title="Η Συλλογή μου & Προφίλ"
                  className={`inline-flex items-center gap-1.5 lg:gap-2 rounded-md border-2 border-[#26221d] px-2.5 lg:px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    pathname === "/profile"
                      ? "bg-[#26221d] text-[#faf6ee]"
                      : "bg-[#fffdf8] hover:bg-[#ede3d0] text-[#1b1917]"
                  }`}
                >
                  <User
                    className={`h-3.5 w-3.5 shrink-0 ${
                      pathname === "/profile"
                        ? "text-[#d99b26]"
                        : "text-[#c83e2b]"
                    }`}
                  />
                  <span className="max-w-[96px] xl:max-w-[130px] truncate whitespace-nowrap">
                    {displayName}
                  </span>
                  <span
                    className={`font-mono-retro text-[11px] border-l pl-2 whitespace-nowrap shrink-0 ${
                      pathname === "/profile"
                        ? "text-[#d99b26] border-[#faf6ee]/30"
                        : "text-[#1e4e79] border-[#d7cbb8]"
                    }`}
                  >
                    {user.points} pt
                  </span>
                </Link>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={handleSignOut}
                  title="Αποσύνδεση"
                  aria-label="Έξοδος"
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#f2eadb] hover:bg-[#e5d9c2] text-[#1b1917] font-bold text-xs px-2.5 lg:px-3 py-1.5 lg:py-2 border-2 border-[#26221d] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden lg:inline">Έξοδος</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
                <Link
                  href="/register"
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-md bg-[#fffdf8] hover:bg-[#ede3d0] text-[#1b1917] font-bold text-xs lg:text-sm px-2.5 lg:px-3 py-1.5 lg:py-2 border-2 border-[#26221d] whitespace-nowrap shrink-0 transition-colors"
                >
                  <UserPlus className="h-4 w-4 text-[#1e4e79] shrink-0" />
                  <span>Εγγραφή</span>
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 lg:gap-2 rounded-md bg-[#d99b26] hover:bg-[#c98d1d] text-[#1b1917] font-bold text-xs lg:text-sm px-3 lg:px-3.5 py-1.5 lg:py-2 border-2 border-[#26221d] shadow-[2px_2px_0px_#26221d] active:translate-y-0.5 active:shadow-none whitespace-nowrap shrink-0 transition-all"
                >
                  <LogIn className="h-4 w-4 shrink-0" />
                  <span>Σύνδεση</span>
                </Link>
              </div>
            )}

            <button
              type="button"
              aria-label="Άνοιγμα μενού πλοήγησης"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center p-2 rounded-md border-2 border-[#26221d] bg-[#fffdf8] text-[#1b1917] shrink-0"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#d7cbb8] bg-[#fffdf8] px-4 py-3 space-y-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-semibold ${
                  active
                    ? "bg-[#26221d] text-[#faf6ee]"
                    : "text-[#3a352e] hover:bg-[#f2eadb]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="pt-2 border-t border-[#e5dac6] space-y-2">
            {user ? (
              <>
                {user.role === "admin" && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-md text-sm font-bold bg-[#f8deda] text-[#9e2216] border border-[#db8d84]"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>Πίνακας Διαχείρισης (Admin)</span>
                  </Link>
                )}
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-bold ${
                    pathname === "/profile"
                      ? "bg-[#26221d] text-[#faf6ee]"
                      : "bg-[#faf6ee] text-[#1b1917] border border-[#d7cbb8]"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <User className="h-4 w-4 text-[#c83e2b]" />
                    <span>Η Συλλογή μου ({displayName})</span>
                  </span>
                  <span className="font-mono-retro text-xs">
                    {user.points} pt
                  </span>
                </Link>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={handleSignOut}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#f2eadb] border border-[#26221d] text-[#1b1917] py-2 text-xs font-bold cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Αποσύνδεση</span>
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="text-center rounded-md bg-[#d99b26] border border-[#26221d] py-2 text-xs font-bold text-[#1b1917]"
                >
                  Σύνδεση
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="text-center rounded-md bg-[#faf6ee] border border-[#26221d] py-2 text-xs font-bold text-[#1b1917]"
                >
                  Εγγραφή
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
