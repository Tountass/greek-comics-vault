/**
 * Greek Comics Vault — Resumable Full-Series WebP Cover & Catalog Importer
 *
 * Features:
 * - Processes one series at a time (--series=<slug>) or all 7 (--series=all)
 * - Polite rate limiting (--delay=140ms) + retry with backoff
 * - Aggressive WebP compression (max 400px, quality 60, effort 6, EXIF stripped)
 * - Local disk cache + checkpoint files (.uploaded.json / .missing.json) for instant resume
 * - Uploads to Supabase Storage bucket `comic-covers` with cacheControl='31536000' (1 year)
 * - Batch idempotent upserts (100 rows/chunk) into public.series & public.issues
 *
 * Usage:
 *   node scripts/import_series_full.mjs --list
 *   node scripts/import_series_full.mjs --series=megalos-mplek
 *   node scripts/import_series_full.mjs --series=omprax --from=1 --to=100
 *   node scripts/import_series_full.mjs --series=megalos-mplek --compress-only
 *   node scripts/import_series_full.mjs --series=all
 */

import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "comic-covers";
const MAX_WIDTH = 400;
const WEBP_QUALITY = 60;
const CACHE_CONTROL_SECONDS = "31536000"; // 1 year immutable cache
const CACHE_DIR = resolve("scripts", ".covers-webp");
const UPLOADED_CHECKPOINT_FILE = resolve(CACHE_DIR, ".uploaded.json");
const MISSING_CHECKPOINT_FILE = resolve(CACHE_DIR, ".missing.json");

const SERIES_CATALOG = [
  {
    slug: "megalos-mplek",
    title: "Μεγάλος Μπλεκ",
    publisher: "Εκδόσεις Ανεμοδουράς",
    description:
      "Η συλλεκτική μηνιαία έκδοση 100 σελίδων με αυτοτελείς περιπέτειες Μπλεκ, Ζαγκόρ και Μικρού Ρέηντζερ (75 τεύχη, 1970–1977).",
    edition: "Μηνιαία Έκδοση (1970–1977)",
    start_year: 1970,
    end_year: 1977,
    first_issue_date: "1970-12-01",
    periodicity: "monthly",
    total_issues: 75,
    cover_prefix:
      "https://www.greekcomics.gr/forums/chimage.php?image=200/261/MplekMegalos_",
  },
  {
    slug: "omprax",
    title: "Όμπραξ",
    publisher: "Γενικαί Εκδοτικαί Επιχειρήσεις (Στ. Ανεμοδουράς)",
    description:
      "Κλασικό εβδομαδιαίο περιοδικό γουέστερν με τις περιπέτειες του Όμπραξ και του Λοχαγού Μαρκ (238 τεύχη, 1971–1976).",
    edition: "Α' Περίοδος (1971–1976)",
    start_year: 1971,
    end_year: 1976,
    first_issue_date: "1971-06-19",
    periodicity: "weekly",
    total_issues: 238,
    cover_prefix:
      "https://www.greekcomics.gr/forums/chimage.php?image=0/72/Obrax_",
  },
  {
    slug: "zagkor",
    title: "Ζαγκόρ",
    publisher: "Εκδόσεις Ανεμοδουράς (Sergio Bonelli)",
    description:
      "Το Πνεύμα με το Τσεκούρι, δημιούργημα των Sergio Bonelli και Gallieno Ferri (Α' ελληνική περίοδος: 260 τεύχη, 1970–1975).",
    edition: "Α' Περίοδος (1970–1975)",
    start_year: 1970,
    end_year: 1975,
    first_issue_date: "1970-12-24",
    periodicity: "weekly",
    total_issues: 260,
    cover_prefix:
      "https://www.greekcomics.gr/forums/chimage.php?image=100/198/Zagor_",
  },
  {
    slug: "mplek",
    title: "Μπλεκ",
    publisher: "Γενικαί Εκδοτικαί Επιχειρήσεις (Στ. Ανεμοδουράς)",
    description:
      "Ο θρυλικός Ξανθός Γίγας των δασών της Βόρειας Αμερικής (Α' Περίοδος: 428 εβδομαδιαία τεύχη από τον Ιούνιο του 1969).",
    edition: "Α' Περίοδος (1969)",
    start_year: 1969,
    end_year: 1977,
    first_issue_date: "1969-06-25",
    periodicity: "weekly",
    total_issues: 428,
    cover_prefix:
      "https://www.greekcomics.gr/forums/chimage.php?image=0/71/MplekA_",
  },
  {
    slug: "megalos-miky",
    title: "Μεγάλο Μίκυ",
    publisher: "Εκδόσεις Τερζόπουλος / Νέα Ακτίνα",
    description:
      "Η κλασική μηνιαία έκδοση μεγάλου σχήματος με ιστορίες Disney (552 τεύχη, 1967–2013, συμπεριλαμβανομένων των Σούπερ Μεγάλο Μίκυ).",
    edition: "Μηνιαία Έκδοση (Τερζόπουλος)",
    start_year: 1967,
    end_year: 2013,
    first_issue_date: "1967-09-01",
    periodicity: "monthly",
    total_issues: 552,
    cover_prefix:
      "https://www.greekcomics.gr/forums/chimage.php?image=0/62/MegaloMiky_",
  },
  {
    slug: "peripeteia",
    title: "Περιπέτεια",
    publisher: "Περιοδικός Τύπος (Στ. Ανεμοδουράς)",
    description:
      "Το εμβληματικό εβδομαδιαίο περιοδικό δράσης με τον Λοχαγό Μαρκ, τον Όμπραξ και τον Μπλεκ (1.246 τεύχη από το 1983).",
    edition: "Α' Περίοδος (1983)",
    start_year: 1983,
    end_year: null,
    first_issue_date: "1983-06-16",
    periodicity: "weekly",
    total_issues: 1246,
    cover_prefix:
      "https://www.greekcomics.gr/forums/chimage.php?image=0/78/Peripeteia_",
  },
  {
    slug: "miky-maous",
    title: "Μίκυ Μάους",
    publisher: "Εκδόσεις Τερζόπουλος / Νέα Ακτίνα",
    description:
      "Η μακροβιότερη και πιο αγαπημένη ελληνική σειρά κόμικς Disney (Α' Περίοδος: 2.452 εβδομαδιαία τεύχη, 1966–2013).",
    edition: "Α' Περίοδος (Τερζόπουλος)",
    start_year: 1966,
    end_year: 2013,
    first_issue_date: "1966-07-01",
    periodicity: "weekly",
    total_issues: 2452,
    cover_prefix:
      "https://www.greekcomics.gr/forums/chimage.php?image=0/66/MikyMaoys_",
  },
];

function parseArgs(argv) {
  const args = {
    list: false,
    series: null,
    from: null,
    to: null,
    delay: 140,
    compressOnly: false,
    forceUpload: false,
    recheckMissing: false,
  };

  for (const token of argv) {
    if (token === "--list") args.list = true;
    else if (token === "--compress-only") args.compressOnly = true;
    else if (token === "--force-upload") args.forceUpload = true;
    else if (token === "--recheck-missing") args.recheckMissing = true;
    else if (token.startsWith("--series="))
      args.series = token.slice("--series=".length).trim();
    else if (token.startsWith("--from="))
      args.from = Number.parseInt(token.slice("--from=".length), 10);
    else if (token.startsWith("--to="))
      args.to = Number.parseInt(token.slice("--to=".length), 10);
    else if (token.startsWith("--delay="))
      args.delay = Math.max(
        50,
        Number.parseInt(token.slice("--delay=".length), 10) || 140
      );
  }
  return args;
}

async function loadEnvLocal() {
  const envPath = resolve(".env.local");
  if (!existsSync(envPath)) return;
  const content = await readFile(envPath, "utf-8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function loadJsonSet(filePath) {
  if (!existsSync(filePath)) return new Set();
  try {
    const arr = JSON.parse(await readFile(filePath, "utf-8"));
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

async function saveJsonSet(filePath, setObj) {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(
    filePath,
    JSON.stringify(Array.from(setObj).sort(), null, 2) + "\n",
    "utf-8"
  );
}

function computeReleaseYear(series, issueNumber) {
  const [y, m, d] = series.first_issue_date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (series.periodicity === "monthly") {
    dt.setUTCMonth(dt.getUTCMonth() + (issueNumber - 1));
  } else {
    dt.setUTCDate(dt.getUTCDate() + (issueNumber - 1) * 7);
  }
  const computed = dt.getUTCFullYear();
  if (series.end_year && computed > series.end_year) {
    return series.end_year;
  }
  return computed;
}

function computeRarityWeight(issueNumber, releaseYear) {
  if (issueNumber === 1) return 5;
  if (issueNumber <= 10) return 4;
  if (issueNumber <= 50 || releaseYear <= 1972) return 3;
  if (issueNumber <= 200 || releaseYear <= 1980) return 2;
  return 1;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function withRetry(label, fn, { maxAttempts = 6, baseDelayMs = 1500 } = {}) {
  let lastErr = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        const waitMs = Math.min(20000, baseDelayMs * Math.pow(2, attempt - 1));
        console.warn(
          `  [RETRY ${attempt}/${maxAttempts - 1}] ${label}: ${
            err instanceof Error ? err.message : String(err)
          } (waiting ${(waitMs / 1000).toFixed(1)}s...)`
        );
        await sleep(waitMs);
      }
    }
  }
  throw lastErr;
}

async function downloadAndCompressCover(sourceUrl, destPath) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await fetch(sourceUrl, {
        redirect: "follow",
        signal: AbortSignal.timeout(20000),
      });
      if (res.status === 404) {
        return { status: "missing" };
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      const inputBuffer = Buffer.from(await res.arrayBuffer());

      if (!ct.startsWith("image/") || inputBuffer.byteLength < 1500) {
        return { status: "missing" };
      }

      // sharp strips EXIF/IPTC/XMP metadata automatically when withMetadata() is omitted
      const outputBuffer = await sharp(inputBuffer)
        .rotate()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .webp({
          quality: WEBP_QUALITY,
          effort: 6,
          smartSubsample: true,
        })
        .toBuffer();

      await mkdir(dirname(destPath), { recursive: true });
      await writeFile(destPath, outputBuffer);

      return {
        status: "ok",
        originalBytes: inputBuffer.byteLength,
        webpBytes: outputBuffer.byteLength,
        buffer: outputBuffer,
      };
    } catch (err) {
      lastErr = err;
      if (attempt < 5) {
        await sleep(1500 * Math.pow(2, attempt - 1));
      }
    }
  }
  return {
    status: "error",
    error: lastErr instanceof Error ? lastErr.message : String(lastErr),
  };
}

async function initSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const adminEmail = process.env.SUPABASE_ADMIN_EMAIL;
  const adminPassword = process.env.SUPABASE_ADMIN_PASSWORD;

  if (!supabaseUrl) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL in .env.local");
  }

  if (secretKey) {
    const client = createClient(supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    console.log("Authenticated with SUPABASE_SECRET_KEY (service role).");
    return { supabase: client, supabaseUrl };
  }

  if (publishableKey && adminEmail && adminPassword) {
    const client = createClient(supabaseUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await client.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword,
    });
    if (error) {
      throw new Error(`Admin sign-in failed: ${error.message}`);
    }
    console.log(`Authenticated as admin (${adminEmail}).`);
    return { supabase: client, supabaseUrl };
  }

  throw new Error(
    "Upload requires SUPABASE_SECRET_KEY in .env.local OR SUPABASE_ADMIN_EMAIL + SUPABASE_ADMIN_PASSWORD env vars."
  );
}

async function run() {
  await loadEnvLocal();
  const args = parseArgs(process.argv.slice(2));

  if (args.list || !args.series) {
    console.log("\nAvailable series slugs for --series=<slug> (or --series=all):\n");
    console.table(
      SERIES_CATALOG.map((s) => ({
        slug: s.slug,
        title: s.title,
        total_issues: s.total_issues,
        est_webp_mb: `${((s.total_issues * 36) / 1024).toFixed(1)} MB`,
      }))
    );
    console.log("Examples:");
    console.log("  node scripts/import_series_full.mjs --series=megalos-mplek");
    console.log(
      "  node scripts/import_series_full.mjs --series=miky-maous --from=1 --to=250"
    );
    console.log(
      "  node scripts/import_series_full.mjs --series=omprax --compress-only\n"
    );
    process.exit(0);
  }

  const targetSeriesList =
    args.series === "all"
      ? SERIES_CATALOG
      : SERIES_CATALOG.filter((s) => s.slug === args.series);

  if (targetSeriesList.length === 0) {
    console.error(`Unknown series slug: "${args.series}". Run with --list.`);
    process.exit(1);
  }

  let supabase = null;
  let supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!args.compressOnly) {
    const auth = await initSupabaseClient();
    supabase = auth.supabase;
    supabaseUrl = auth.supabaseUrl;
  }

  await mkdir(CACHE_DIR, { recursive: true });
  const uploadedSet = await loadJsonSet(UPLOADED_CHECKPOINT_FILE);
  const missingSet = await loadJsonSet(MISSING_CHECKPOINT_FILE);

  for (const series of targetSeriesList) {
    const fromIssue = Math.max(1, args.from ?? 1);
    const toIssue = Math.min(series.total_issues, args.to ?? series.total_issues);
    const totalToProcess = Math.max(0, toIssue - fromIssue + 1);

    console.log(
      `\n==============================================================`
    );
    console.log(
      `Series: ${series.title} (${series.slug}) — Issues #${fromIssue}..#${toIssue} (${totalToProcess} total)`
    );
    console.log(
      `Settings: maxWidth=${MAX_WIDTH}px, WebP q=${WEBP_QUALITY}, delay=${args.delay}ms, compressOnly=${args.compressOnly}`
    );
    console.log(
      `==============================================================`
    );

    // Ensure series exists in DB first (when not compressOnly)
    let seriesId = null;
    if (supabase) {
      const { data: upsertedSeries, error: seriesErr } = await supabase
        .from("series")
        .upsert(
          {
            slug: series.slug,
            title: series.title,
            publisher: series.publisher,
            description: series.description,
            start_year: series.start_year,
            end_year: series.end_year,
          },
          { onConflict: "slug" }
        )
        .select("id")
        .single();

      if (seriesErr || !upsertedSeries) {
        throw new Error(
          `Series upsert failed for ${series.slug}: ${seriesErr?.message}`
        );
      }
      seriesId = upsertedSeries.id;
    }

    let okCount = 0;
    let cachedCount = 0;
    let uploadedCount = 0;
    let missingCount = 0;
    let errorCount = 0;
    let totalOriginalBytes = 0;
    let totalWebpBytes = 0;
    const issuePayloads = [];

    for (let num = fromIssue; num <= toIssue; num++) {
      const padded = String(num).padStart(4, "0");
      const storagePath = `${series.slug}/${padded}.webp`;
      const localPath = resolve(CACHE_DIR, storagePath);
      const sourceUrl = `${series.cover_prefix}${padded}.jpg`;

      let webpBuffer = null;
      let hasCover = false;

      if (existsSync(localPath)) {
        webpBuffer = await readFile(localPath);
        totalWebpBytes += (await stat(localPath)).size;
        hasCover = true;
        cachedCount++;
        okCount++;
      } else if (!args.recheckMissing && missingSet.has(storagePath)) {
        missingCount++;
      } else {
        const res = await downloadAndCompressCover(sourceUrl, localPath);
        if (res.status === "ok") {
          webpBuffer = res.buffer;
          totalOriginalBytes += res.originalBytes;
          totalWebpBytes += res.webpBytes;
          hasCover = true;
          okCount++;
        } else if (res.status === "missing") {
          missingSet.add(storagePath);
          missingCount++;
        } else {
          errorCount++;
          console.warn(
            `  [WARN] ${series.slug} #${num} download error: ${res.error}`
          );
        }
        await sleep(args.delay);
      }

      let publicCoverUrl = null;
      if (hasCover && supabase) {
        if (args.forceUpload || !uploadedSet.has(storagePath)) {
          try {
            await withRetry(`upload ${storagePath}`, async () => {
              const { error: uploadErr } = await supabase.storage
                .from(BUCKET)
                .upload(storagePath, webpBuffer, {
                  contentType: "image/webp",
                  cacheControl: CACHE_CONTROL_SECONDS,
                  upsert: true,
                });
              if (uploadErr) {
                throw new Error(uploadErr.message);
              }
            });
            uploadedSet.add(storagePath);
            uploadedCount++;
          } catch (uploadErr) {
            errorCount++;
            console.warn(
              `  [WARN] Upload failed for ${storagePath}: ${
                uploadErr instanceof Error ? uploadErr.message : String(uploadErr)
              }`
            );
          }
        }

        if (uploadedSet.has(storagePath)) {
          publicCoverUrl = `${supabaseUrl}/storage/v1/object/public/${BUCKET}/${storagePath}`;
        }
      }

      const releaseYear = computeReleaseYear(series, num);
      if (seriesId) {
        issuePayloads.push({
          series_id: seriesId,
          issue_number: num,
          title: `${series.title} #${num}`,
          release_year: releaseYear,
          edition: series.edition,
          rarity_weight: computeRarityWeight(num, releaseYear),
          cover_url: publicCoverUrl,
        });
      }

      const doneSoFar = num - fromIssue + 1;
      if (doneSoFar % 25 === 0 || num === toIssue) {
        // Persist checkpoints periodically so Ctrl+C resumes cleanly
        await saveJsonSet(MISSING_CHECKPOINT_FILE, missingSet);
        if (supabase) {
          await saveJsonSet(UPLOADED_CHECKPOINT_FILE, uploadedSet);
        }

        // Flush DB upserts in chunks of 100 (with automatic retry on Wi-Fi hiccups)
        if (supabase && issuePayloads.length >= 100) {
          const batch = issuePayloads.splice(0, issuePayloads.length);
          await withRetry(`DB batch upsert (${batch.length} rows)`, async () => {
            const { error: batchErr } = await supabase
              .from("issues")
              .upsert(batch, { onConflict: "series_id,issue_number" });
            if (batchErr) {
              throw new Error(batchErr.message);
            }
          });
        }

        const avgKB = okCount > 0 ? totalWebpBytes / 1024 / okCount : 0;
        console.log(
          `  [${doneSoFar}/${totalToProcess}] covers=${okCount} (cached=${cachedCount}, uploaded=${uploadedCount}) missing=${missingCount} err=${errorCount} avg=${avgKB.toFixed(
            1
          )} KB`
        );
      }
    }

    // Flush remaining DB upserts (with automatic retry)
    if (supabase && issuePayloads.length > 0) {
      await withRetry(
        `DB final upsert (${issuePayloads.length} rows)`,
        async () => {
          const { error: batchErr } = await supabase
            .from("issues")
            .upsert(issuePayloads, { onConflict: "series_id,issue_number" });
          if (batchErr) {
            throw new Error(batchErr.message);
          }
        }
      );
    }

    // Ensure series cover_url points to #0001 if uploaded
    if (supabase && seriesId && uploadedSet.has(`${series.slug}/0001.webp`)) {
      await supabase
        .from("series")
        .update({
          cover_url: `${supabaseUrl}/storage/v1/object/public/${BUCKET}/${series.slug}/0001.webp`,
        })
        .eq("id", seriesId);
    }

    const totalMB = totalWebpBytes / (1024 * 1024);
    const avgKB = okCount > 0 ? totalWebpBytes / 1024 / okCount : 0;
    console.log(`\nSummary for ${series.title}:`);
    console.log(`  Processed: ${totalToProcess} issues`);
    console.log(`  Valid WebP covers: ${okCount} (missing: ${missingCount}, errors: ${errorCount})`);
    if (totalOriginalBytes > 0) {
      console.log(
        `  Downloaded JPEGs: ${(totalOriginalBytes / (1024 * 1024)).toFixed(2)} MB`
      );
    }
    console.log(
      `  WebP total: ${totalMB.toFixed(2)} MB (avg ${avgKB.toFixed(1)} KB/cover)`
    );
  }

  console.log("\nAll requested series finished cleanly!");
}

run().catch((err) => {
  console.error("\nImporter failed:", err.message || err);
  process.exit(1);
});
