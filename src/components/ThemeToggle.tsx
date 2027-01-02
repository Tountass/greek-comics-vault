"use client";

import { Moon, Sun } from "lucide-react";

const THEME_STORAGE_KEY = "gcv-theme";

export function ThemeToggle() {
  const handleToggle = () => {
    const root = document.documentElement;
    const willBeDark = !root.classList.contains("dark");
    root.classList.toggle("dark", willBeDark);
    root.style.colorScheme = willBeDark ? "dark" : "light";
    try {
      window.localStorage.setItem(
        THEME_STORAGE_KEY,
        willBeDark ? "dark" : "light"
      );
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label="Εναλλαγή φωτεινού / σκοτεινού θέματος"
      title="Φωτεινό / Σκοτεινό θέμα (Dark Mode)"
      className="inline-flex h-9 w-9 items-center justify-center rounded-md border-2 border-[#26221d] bg-[#fffdf8] hover:bg-[#ede3d0] text-[#1b1917] transition-colors cursor-pointer shrink-0"
    >
      <Sun className="h-4 w-4 text-[#d99b26] theme-icon-sun" />
      <Moon className="h-4 w-4 text-[#1e4e79] theme-icon-moon" />
    </button>
  );
}
