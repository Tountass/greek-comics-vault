/**
 * Generates scripts/rarity_seed.json and supabase/phase9_rarity_seed.sql
 * Honest, non-fabricated baseline rarity estimates for the 84 sample issues
 * (issues #1..#12 across all 7 series).
 *
 * Rules:
 * - Never fabricates market prices or auction statistics.
 * - Uses only verifiable publication facts (issue #1, publication era/year, format).
 * - Uses 'medium' confidence ONLY for undisputed #1 premiere issues;
 *   uses 'low' confidence for all other baseline estimates until admin verifies them.
 * - Generated SQL NEVER overwrites rows where rarity_confidence = 'verified'.
 */

import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const samplePath = resolve("scripts", "catalog_sample.json");
const sampleRows = JSON.parse(await readFile(samplePath, "utf-8"));

function buildEstimate(row) {
  const { series_slug, issue_number, release_year, edition } = row;

  // Issue #1 of each series — verifiable historic premiere issue
  if (issue_number === 1) {
    if (series_slug === "miky-maous") {
      return {
        rarity_weight: 5,
        rarity_confidence: "medium",
        rarity_note:
          "Πρώτο τεύχος Α' Περιόδου (1966) — ιστορική πρεμιέρα της σειράς στην Ελλάδα. Αρχική εκτίμηση προς επιβεβαίωση.",
      };
    }
    if (series_slug === "peripeteia") {
      return {
        rarity_weight: 4,
        rarity_confidence: "medium",
        rarity_note:
          "Πρώτο τεύχος της Περιπέτειας (1983). Νεότερη δεκαετία σε σχέση με εκδόσεις δεκαετίας '60/'70 — αρχική εκτίμηση.",
      };
    }
    return {
      rarity_weight: 5,
      rarity_confidence: "medium",
      rarity_note: `Πρώτο τεύχος της σειράς (${release_year}, ${edition}). Αρχική εκτίμηση με βάση το έτος και την πρεμιέρα.`,
    };
  }

  // Issues #2–#5 — very early numbers
  if (issue_number <= 5) {
    if (series_slug === "peripeteia") {
      return {
        rarity_weight: 3,
        rarity_confidence: "low",
        rarity_note:
          "Πολύ πρώιμο τεύχος Περιπέτειας (1983). Χαμηλή βεβαιότητα — προτείνεται έλεγχος από διαχειριστή.",
      };
    }
    if (series_slug === "megalos-mplek") {
      return {
        rarity_weight: 4,
        rarity_confidence: "low",
        rarity_note:
          "Πρώτα τεύχη της μηνιαίας έκδοσης (75 τεύχη σύνολο, 1970–1971). Αρχική εκτίμηση προς επιβεβαίωση.",
      };
    }
    return {
      rarity_weight: 4,
      rarity_confidence: "low",
      rarity_note: `Πρώιμο τεύχος (${release_year}, #${issue_number}). Αρχική εκτίμηση με βάση τη χρονολογία — χωρίς δεδομένα αγοράς.`,
    };
  }

  // Issues #6–#10
  if (issue_number <= 10) {
    if (series_slug === "peripeteia") {
      return {
        rarity_weight: 2,
        rarity_confidence: "low",
        rarity_note:
          "Πρώτη δεκάδα Περιπέτειας (1983). Αρχική εκτίμηση χαμηλής βεβαιότητας.",
      };
    }
    if (series_slug === "miky-maous" || series_slug === "megalos-miky") {
      return {
        rarity_weight: 4,
        rarity_confidence: "low",
        rarity_note: `Πρώτη δεκάδα έκδοσης δεκαετίας '60 (${release_year}). Αρχική εκτίμηση προς επιβεβαίωση.`,
      };
    }
    return {
      rarity_weight: 3,
      rarity_confidence: "low",
      rarity_note: `Πρώιμο τεύχος Α' Περιόδου (${release_year}). Αρχική εκτίμηση χαμηλής βεβαιότητας.`,
    };
  }

  // Issues #11–#12
  if (series_slug === "peripeteia") {
    return {
      rarity_weight: 2,
      rarity_confidence: "low",
      rarity_note:
        "Πρώτος χρόνος κυκλοφορίας Περιπέτειας (1983). Αρχική εκτίμηση χαμηλής βεβαιότητας.",
    };
  }

  return {
    rarity_weight: 3,
    rarity_confidence: "low",
    rarity_note: `Πρώιμο τεύχος (${release_year}). Αρχική εκτίμηση με βάση το έτος έκδοσης — αναμένει επιβεβαίωση.`,
  };
}

const seedRows = sampleRows.map((row) => {
  const est = buildEstimate(row);
  return {
    series_slug: row.series_slug,
    issue_number: row.issue_number,
    release_year: row.release_year,
    rarity_weight: est.rarity_weight,
    rarity_confidence: est.rarity_confidence,
    rarity_note: est.rarity_note,
  };
});

await writeFile(
  resolve("scripts", "rarity_seed.json"),
  JSON.stringify(seedRows, null, 2) + "\n",
  "utf-8"
);

const sqlEscape = (s) => `'${String(s).replace(/'/g, "''")}'`;
const valuesSql = seedRows
  .map(
    (r) =>
      `  (${sqlEscape(r.series_slug)}, ${r.issue_number}, ${r.rarity_weight}, ${sqlEscape(
        r.rarity_confidence
      )}, ${sqlEscape(r.rarity_note)})`
  )
  .join(",\n");

const sqlFile = `-- =============================================================================
-- Greek Comics Vault — Phase 9: Initial Rarity Estimates (84 Sample Issues)
-- Safe & Idempotent: NEVER overwrites issues with rarity_confidence = 'verified'
-- =============================================================================

with seed_data(series_slug, issue_number, rarity_weight, rarity_confidence, rarity_note) as (
  values
${valuesSql}
)
update public.issues i
set
  rarity_weight = sd.rarity_weight,
  rarity_confidence = sd.rarity_confidence,
  rarity_note = sd.rarity_note
from seed_data sd
join public.series s on s.slug = sd.series_slug
where i.series_id = s.id
  and i.issue_number = sd.issue_number
  and i.rarity_confidence <> 'verified';
`;

await writeFile(
  resolve("supabase", "phase9_rarity_seed.sql"),
  sqlFile,
  "utf-8"
);

console.log(`Generated scripts/rarity_seed.json (${seedRows.length} rows) and supabase/phase9_rarity_seed.sql`);
