/**
 * Greek Comics Vault — Lightweight WebP Cover Converter & Idempotent Supabase Importer
 *
 * 1. Downloads source covers from scripts/catalog_sample.json
 * 2. Resizes to max width 420px, converts to WebP (quality 62, effort 6), strips ALL EXIF metadata
 * 3. Uploads to Supabase Storage bucket `comic-covers` with cacheControl: '31536000' (1 year)
 * 4. Idempotently upserts all 7 series & 84 issues into Supabase Postgres
 *
 * Usage:
 *   node scripts/import_catalog_sample.mjs                 # Compress + Upload + Upsert (requires key or admin login)
 *   node scripts/import_catalog_sample.mjs --compress-only # Compress locally & report exact KB stats only
 */

import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "comic-covers";
const MAX_WIDTH = 420;
const WEBP_QUALITY = 62;
const CACHE_CONTROL_SECONDS = "31536000"; // 1 year immutable cache
const CACHE_DIR = resolve("scripts", ".covers-webp");
const SAMPLE_JSON = resolve("scripts", "catalog_sample.json");

const SERIES_DEFINITIONS = [
  {
    slug: "miky-maous",
    title: "Μίκυ Μάους",
    publisher: "Εκδόσεις Τερζόπουλος / Νέα Ακτίνα",
    description:
      "Η μακροβιότερη και πιο αγαπημένη ελληνική σειρά κόμικς Disney (Α' Περίοδος: 2.452 εβδομαδιαία τεύχη, 1966–2013).",
    start_year: 1966,
    end_year: 2013,
  },
  {
    slug: "megalos-miky",
    title: "Μεγάλο Μίκυ",
    publisher: "Εκδόσεις Τερζόπουλος / Νέα Ακτίνα",
    description:
      "Η κλασική μηνιαία έκδοση μεγάλου σχήματος με ιστορίες Disney (552 τεύχη, 1967–2013, συμπεριλαμβανομένων των Σούπερ Μεγάλο Μίκυ).",
    start_year: 1967,
    end_year: 2013,
  },
  {
    slug: "mplek",
    title: "Μπλεκ",
    publisher: "Γενικαί Εκδοτικαί Επιχειρήσεις (Στ. Ανεμοδουράς)",
    description:
      "Ο θρυλικός Ξανθός Γίγας των δασών της Βόρειας Αμερικής (Α' Περίοδος: 428 εβδομαδιαία τεύχη από τον Ιούνιο του 1969).",
    start_year: 1969,
    end_year: 1977,
  },
  {
    slug: "megalos-mplek",
    title: "Μεγάλος Μπλεκ",
    publisher: "Εκδόσεις Ανεμοδουράς",
    description:
      "Η συλλεκτική μηνιαία έκδοση 100 σελίδων με αυτοτελείς περιπέτειες Μπλεκ, Ζαγκόρ και Μικρού Ρέηντζερ (75 τεύχη, 1970–1977).",
    start_year: 1970,
    end_year: 1977,
  },
  {
    slug: "zagkor",
    title: "Ζαγκόρ",
    publisher: "Εκδόσεις Ανεμοδουράς (Sergio Bonelli)",
    description:
      "Το Πνεύμα με το Τσεκούρι, δημιούργημα των Sergio Bonelli και Gallieno Ferri (Α' ελληνική περίοδος: 260 τεύχη, 1970–1975).",
    start_year: 1970,
    end_year: 1975,
  },
  {
    slug: "peripeteia",
    title: "Περιπέτεια",
    publisher: "Περιοδικός Τύπος (Στ. Ανεμοδουράς)",
    description:
      "Το εμβληματικό εβδομαδιαίο περιοδικό δράσης με τον Λοχαγό Μαρκ, τον Όμπραξ και τον Μπλεκ (1.246 τεύχη από το 1983).",
    start_year: 1983,
    end_year: null,
  },
  {
    slug: "omprax",
    title: "Όμπραξ",
    publisher: "Γενικαί Εκδοτικαί Επιχειρήσεις (Στ. Ανεμοδουράς)",
    description:
      "Κλασικό εβδομαδιαίο περιοδικό γουέστερν με τις περιπέτειες του Όμπραξ και του Λοχαγού Μαρκ (238 τεύχη, 1971–1976).",
    start_year: 1971,
    end_year: 1976,
  },
];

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

function rarityForSampleIssue(issueNumber) {
  if (issueNumber === 1) return 5;
  if (issueNumber <= 5) return 4;
  return 3;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function compressCoverToWebP(sourceUrl, destFilePath) {
  await mkdir(dirname(destFilePath), { recursive: true });

  const res = await fetch(sourceUrl, { redirect: "follow" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} downloading ${sourceUrl}`);
  }
  const inputBuffer = Buffer.from(await res.arrayBuffer());

  // sharp strips EXIF/IPTC/XMP metadata by default when withMetadata() is NOT called
  const outputBuffer = await sharp(inputBuffer)
    .rotate() // respects EXIF orientation before stripping EXIF
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({
      quality: WEBP_QUALITY,
      effort: 6,
      smartSubsample: true,
    })
    .toBuffer();

  await writeFile(destFilePath, outputBuffer);
  return {
    originalBytes: inputBuffer.byteLength,
    webpBytes: outputBuffer.byteLength,
    buffer: outputBuffer,
  };
}

await loadEnvLocal();

const compressOnly = process.argv.includes("--compress-only");
const sampleRows = JSON.parse(await readFile(SAMPLE_JSON, "utf-8"));

console.log(
  `Processing ${sampleRows.length} covers (max ${MAX_WIDTH}px, WebP q=${WEBP_QUALITY}, EXIF stripped)...`
);

let totalOriginalBytes = 0;
let totalWebpBytes = 0;
let minWebpBytes = Infinity;
let maxWebpBytes = 0;
const prepared = [];

for (const row of sampleRows) {
  const padded = String(row.issue_number).padStart(4, "0");
  const storagePath = `${row.series_slug}/${padded}.webp`;
  const localPath = resolve(CACHE_DIR, storagePath);

  let webpBuffer;
  let webpBytes = 0;

  if (row.cover_url) {
    if (existsSync(localPath)) {
      webpBuffer = await readFile(localPath);
      webpBytes = (await stat(localPath)).size;
    } else {
      const result = await compressCoverToWebP(row.cover_url, localPath);
      totalOriginalBytes += result.originalBytes;
      webpBuffer = result.buffer;
      webpBytes = result.webpBytes;
      await sleep(80);
    }

    totalWebpBytes += webpBytes;
    minWebpBytes = Math.min(minWebpBytes, webpBytes);
    maxWebpBytes = Math.max(maxWebpBytes, webpBytes);
  }

  prepared.push({
    ...row,
    storagePath,
    webpBuffer,
    webpBytes,
  });
}

const countWithCovers = prepared.filter((p) => p.webpBuffer).length;
const totalKB = totalWebpBytes / 1024;
const totalMB = totalWebpBytes / (1024 * 1024);
const avgKB = countWithCovers > 0 ? totalKB / countWithCovers : 0;

console.log("\n=== WebP COMPRESSION SUMMARY ===");
console.log(`Covers processed: ${countWithCovers} / ${sampleRows.length}`);
if (totalOriginalBytes > 0) {
  console.log(
    `Original JPEG total: ${(totalOriginalBytes / (1024 * 1024)).toFixed(2)} MB`
  );
}
console.log(
  `Compressed WebP total: ${totalKB.toFixed(1)} KB (${totalMB.toFixed(2)} MB)`
);
console.log(
  `Average per cover: ${avgKB.toFixed(1)} KB (min ${(minWebpBytes / 1024).toFixed(
    1
  )} KB, max ${(maxWebpBytes / 1024).toFixed(1)} KB)`
);

if (compressOnly) {
  console.log("\nDone (--compress-only). Skipped Supabase upload/import.");
  process.exit(0);
}

// Stage B: Upload to Supabase Storage `comic-covers` + Upsert series & issues
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey =
  process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const publishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const adminEmail = process.env.SUPABASE_ADMIN_EMAIL;
const adminPassword = process.env.SUPABASE_ADMIN_PASSWORD;

if (!supabaseUrl) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL in .env.local");
  process.exit(1);
}

let supabase;
if (secretKey) {
  supabase = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  console.log("\nAuthenticated with SUPABASE_SECRET_KEY (service role).");
} else if (publishableKey && adminEmail && adminPassword) {
  supabase = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: signInErr } = await supabase.auth.signInWithPassword({
    email: adminEmail,
    password: adminPassword,
  });
  if (signInErr) {
    console.error("Admin sign-in failed:", signInErr.message);
    process.exit(1);
  }
  console.log(`\nAuthenticated as admin (${adminEmail}).`);
} else {
  console.log(
    "\n[INFO] Local WebP compression completed, but upload to Supabase requires EITHER:"
  );
  console.log("  - SUPABASE_SECRET_KEY in .env.local, OR");
  console.log("  - SUPABASE_ADMIN_EMAIL & SUPABASE_ADMIN_PASSWORD env vars.");
  process.exit(2);
}

// 1. Upload WebP covers with 1-year cacheControl
console.log(`\nUploading ${countWithCovers} WebP covers to bucket '${BUCKET}'...`);
const uploadedUrlByKey = new Map();
let uploadedCount = 0;

for (const item of prepared) {
  if (!item.webpBuffer) continue;

  const { error: uploadErr } = await supabase.storage
    .from(BUCKET)
    .upload(item.storagePath, item.webpBuffer, {
      contentType: "image/webp",
      cacheControl: CACHE_CONTROL_SECONDS,
      upsert: true,
    });

  if (uploadErr) {
    throw new Error(`Upload failed for ${item.storagePath}: ${uploadErr.message}`);
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(BUCKET).getPublicUrl(item.storagePath);

  uploadedUrlByKey.set(`${item.series_slug}:${item.issue_number}`, publicUrl);
  uploadedCount++;
}
console.log(`Uploaded ${uploadedCount} covers (cacheControl=${CACHE_CONTROL_SECONDS}s).`);

// 2. Idempotent Upsert of all 7 Series
const seriesPayloads = SERIES_DEFINITIONS.map((s) => ({
  ...s,
  cover_url: uploadedUrlByKey.get(`${s.slug}:1`) ?? null,
}));

const { data: upsertedSeries, error: seriesErr } = await supabase
  .from("series")
  .upsert(seriesPayloads, { onConflict: "slug" })
  .select("id, slug");

if (seriesErr) {
  throw new Error(`Series upsert failed: ${seriesErr.message}`);
}

const seriesIdBySlug = new Map(upsertedSeries.map((s) => [s.slug, s.id]));
console.log(`Upserted ${upsertedSeries.length} series.`);

// 3. Idempotent Upsert of all 84 Issues
const issuePayloads = prepared.map((item) => {
  const seriesId = seriesIdBySlug.get(item.series_slug);
  if (!seriesId) {
    throw new Error(`Unknown series slug: ${item.series_slug}`);
  }
  return {
    series_id: seriesId,
    issue_number: item.issue_number,
    title: item.title,
    release_year: item.release_year,
    edition: item.edition,
    rarity_weight: rarityForSampleIssue(item.issue_number),
    cover_url:
      uploadedUrlByKey.get(`${item.series_slug}:${item.issue_number}`) ?? null,
  };
});

const { error: issuesErr } = await supabase
  .from("issues")
  .upsert(issuePayloads, { onConflict: "series_id,issue_number" });

if (issuesErr) {
  throw new Error(`Issues upsert failed: ${issuesErr.message}`);
}

console.log(`Upserted ${issuePayloads.length} issues with WebP covers into Supabase!`);
