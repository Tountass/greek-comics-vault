import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const SAMPLE_ISSUES_PER_SERIES = 12;

const SERIES_CATALOG = [
  {
    series_slug: "miky-maous",
    display_title: "Μίκυ Μάους",
    publisher: "Εκδόσεις Τερζόπουλος / Γενική Εκδοτική Αττικής / Νέα Ακτίνα",
    edition: "Α' Περίοδος (Τερζόπουλος)",
    first_issue_date: "1966-07-01",
    periodicity: "weekly",
    total_issues: 2452,
    cover_prefix: "https://www.greekcomics.gr/forums/chimage.php?image=0/66/MikyMaoys_",
    source_url:
      "https://www.greekcomics.gr/forums/index.php?/topic/3701-%CE%BC%CE%B9%CE%BA%CF%85-%CE%BC%CE%B1%CE%BF%CF%85%CF%83/",
  },
  {
    series_slug: "megalos-miky",
    display_title: "Μεγάλο Μίκυ",
    publisher: "Εκδόσεις Τερζόπουλος / Νέα Ακτίνα",
    edition: "Μηνιαία Έκδοση (Τερζόπουλος)",
    first_issue_date: "1967-09-01",
    periodicity: "monthly",
    total_issues: 552,
    cover_prefix: "https://www.greekcomics.gr/forums/chimage.php?image=0/62/MegaloMiky_",
    source_url:
      "https://www.greekcomics.gr/forums/index.php?/topic/3699-%CE%BC%CE%B5%CE%B3%CE%B1%CE%BB%CE%BF-%CE%BC%CE%B9%CE%BA%CF%85-%CF%83%CE%BF%CF%85%CF%80%CE%B5%CF%81-%CE%BC%CE%B5%CE%B3%CE%B1%CE%BB%CE%BF-%CE%BC%CE%B9%CE%BA%CF%85/",
  },
  {
    series_slug: "mplek",
    display_title: "Μπλεκ",
    publisher: "Γενικαί Εκδοτικαί Επιχειρήσεις (Στ. Ανεμοδουράς)",
    edition: "Α' Περίοδος (1969)",
    first_issue_date: "1969-06-25",
    periodicity: "weekly",
    total_issues: 428,
    cover_prefix: "https://www.greekcomics.gr/forums/chimage.php?image=0/71/MplekA_",
    source_url:
      "https://www.greekcomics.gr/forums/index.php?/topic/6954-%CE%BC%CF%80%CE%BB%CE%B5%CE%BA/",
  },
  {
    series_slug: "megalos-mplek",
    display_title: "Μεγάλος Μπλεκ",
    publisher: "Εκδόσεις Ανεμοδουράς",
    edition: "Μηνιαία Έκδοση (1970–1977)",
    first_issue_date: "1970-12-01",
    periodicity: "monthly",
    total_issues: 75,
    cover_prefix: "https://www.greekcomics.gr/forums/chimage.php?image=200/261/MplekMegalos_",
    source_url:
      "https://www.greekcomics.gr/forums/index.php?/topic/5797-%CE%BC%CE%B5%CE%B3%CE%B1%CE%BB%CE%BF%CF%83-%CE%BC%CF%80%CE%BB%CE%B5%CE%BA/",
  },
  {
    series_slug: "zagkor",
    display_title: "Ζαγκόρ",
    publisher: "Εκδόσεις Ανεμοδουράς",
    edition: "Α' Περίοδος (1970–1975)",
    first_issue_date: "1970-12-24",
    periodicity: "weekly",
    total_issues: 260,
    cover_prefix: "https://www.greekcomics.gr/forums/chimage.php?image=100/198/Zagor_",
    source_url:
      "https://www.greekcomics.gr/forums/index.php?/topic/4775-%CE%B6%CE%B1%CE%B3%CE%BA%CE%BF%CF%81/",
  },
  {
    series_slug: "peripeteia",
    display_title: "Περιπέτεια",
    publisher: "Περιοδικός Τύπος (Στ. Ανεμοδουράς)",
    edition: "Α' Περίοδος (1983)",
    first_issue_date: "1983-06-16",
    periodicity: "weekly",
    total_issues: 1246,
    cover_prefix: "https://www.greekcomics.gr/forums/chimage.php?image=0/78/Peripeteia_",
    source_url:
      "https://www.greekcomics.gr/forums/index.php?/topic/2375-%CF%80%CE%B5%CF%81%CE%B9%CF%80%CE%B5%CF%84%CE%B5%CE%B9%CE%B1/",
  },
  {
    series_slug: "omprax",
    display_title: "Όμπραξ",
    publisher: "Γενικαί Εκδοτικαί Επιχειρήσεις (Στ. Ανεμοδουράς)",
    edition: "Α' Περίοδος (1971–1976)",
    first_issue_date: "1971-06-19",
    periodicity: "weekly",
    total_issues: 238,
    cover_prefix: "https://www.greekcomics.gr/forums/chimage.php?image=0/72/Obrax_",
    source_url:
      "https://www.greekcomics.gr/forums/index.php?/topic/2446-%CE%BF%CE%BC%CF%80%CF%81%CE%B1%CE%BE/",
  },
];

function computeReleaseYear(firstDateIso, periodicity, issueNumber) {
  const [y, m, d] = firstDateIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (periodicity === "monthly") {
    dt.setUTCMonth(dt.getUTCMonth() + (issueNumber - 1));
  } else {
    dt.setUTCDate(dt.getUTCDate() + (issueNumber - 1) * 7);
  }
  return dt.getUTCFullYear();
}

async function verifyCoverUrl(url) {
  try {
    const res = await fetch(url, { method: "HEAD", redirect: "follow" });
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    const len = Number(res.headers.get("content-length") || "0");
    if (res.status === 200 && ct.startsWith("image/") && (len === 0 || len > 1500)) {
      return true;
    }
    // Some PHP image endpoints don't support HEAD cleanly; fall back to GET
    const getRes = await fetch(url, { redirect: "follow" });
    const getCt = (getRes.headers.get("content-type") || "").toLowerCase();
    const buf = await getRes.arrayBuffer();
    return getRes.status === 200 && getCt.startsWith("image/") && buf.byteLength > 1500;
  } catch {
    return false;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const sampleItems = [];
const summary = [];

for (const series of SERIES_CATALOG) {
  let verifiedCount = 0;

  for (let num = 1; num <= SAMPLE_ISSUES_PER_SERIES; num++) {
    const padded = String(num).padStart(4, "0");
    const candidateCover = `${series.cover_prefix}${padded}.jpg`;
    const isValid = await verifyCoverUrl(candidateCover);
    if (isValid) verifiedCount++;

    sampleItems.push({
      series_slug: series.series_slug,
      issue_number: num,
      title: `${series.display_title} #${num}`,
      release_year: computeReleaseYear(series.first_issue_date, series.periodicity, num),
      edition: series.edition,
      cover_url: isValid ? candidateCover : null,
      source_url: series.source_url,
    });

    await sleep(120);
  }

  summary.push({
    series: series.display_title,
    slug: series.series_slug,
    total_issues_on_source: series.total_issues,
    sample_count: SAMPLE_ISSUES_PER_SERIES,
    verified_covers: verifiedCount,
  });
  console.log(
    `[OK] ${series.display_title}: ${verifiedCount}/${SAMPLE_ISSUES_PER_SERIES} live-verified covers`
  );
}

const outputPath = resolve("scripts", "catalog_sample.json");
await writeFile(outputPath, JSON.stringify(sampleItems, null, 2) + "\n", "utf-8");

console.log("\nSaved:", outputPath);
console.log("Total sample rows:", sampleItems.length);
console.table(summary);
