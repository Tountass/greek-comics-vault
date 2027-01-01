import { BadgeKey } from "@/types/comics";

export interface BadgeDefinition {
  key: BadgeKey;
  label: string;
  description: string;
  requirement: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export const BADGE_DEFINITIONS: Record<BadgeKey, BadgeDefinition> = {
  first_steps: {
    key: "first_steps",
    label: "Πρώτα Βήματα",
    description: "Ξεκίνησε δυναμικά την καταγραφή της συλλογής του.",
    requirement: "≥ 10 τεύχη στη συλλογή",
    bgClass: "bg-[#e2edf6]",
    textClass: "text-[#1e4e79]",
    borderClass: "border-[#9bb8d3]",
  },
  archivist: {
    key: "archivist",
    label: "Αρχειοθέτης",
    description: "Έχει επιβεβαιώσει αυθεντικά αντίτυπα με φωτογραφίες.",
    requirement: "≥ 5 επιβεβαιωμένα τεύχη με φωτό",
    bgClass: "bg-[#e3f2ea]",
    textClass: "text-[#1e5c3e]",
    borderClass: "border-[#96cca9]",
  },
  series_master: {
    key: "series_master",
    label: "Άρχοντας της Σειράς",
    description: "Έχει συγκεντρώσει τουλάχιστον τη μισή σειρά ενός τίτλου.",
    requirement: "≥ 50% σε οποιαδήποτε σειρά",
    bgClass: "bg-[#fbe9d0]",
    textClass: "text-[#9b4d08]",
    borderClass: "border-[#dfa75d]",
  },
  top_collector: {
    key: "top_collector",
    label: "Κορυφαίος Συλλέκτης",
    description: "Βρίσκεται στην κορυφαία τριάδα του Leaderboard.",
    requirement: "Top 3 στο συνολικό Leaderboard",
    bgClass: "bg-[#f8deda]",
    textClass: "text-[#9e2216]",
    borderClass: "border-[#db8d84]",
  },
};

export const ALL_BADGE_KEYS: BadgeKey[] = [
  "first_steps",
  "archivist",
  "series_master",
  "top_collector",
];
