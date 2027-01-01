export interface CompressedImageResult {
  blob: Blob;
  width: number;
  height: number;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  mimeType: "image/webp" | "image/jpeg";
  extension: "webp" | "jpg";
  sha256: string;
}

/**
 * Computes a SHA-256 hex digest of a Blob using Web Crypto API
 * so the backend can block duplicate/reused images across issues and users.
 */
export async function computeBlobSha256(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const bytes = new Uint8Array(hashBuffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Compresses and resizes an image file client-side using Canvas,
 * converting it to WebP (maxWidth = 1000px, quality = 0.75 by default)
 * and computing its SHA-256 hash.
 */
export async function compressImageToWebP(
  file: File,
  options: { maxWidth?: number; quality?: number } = {}
): Promise<CompressedImageResult> {
  const maxWidth = options.maxWidth ?? 1000;
  const quality = options.quality ?? 0.75;

  if (!file.type.startsWith("image/")) {
    throw new Error("Επίλεξε ένα έγκυρο αρχείο εικόνας (JPG, PNG, WebP).");
  }

  const imageBitmap = await loadImageElement(file);
  const naturalWidth = imageBitmap.naturalWidth || imageBitmap.width;
  const naturalHeight = imageBitmap.naturalHeight || imageBitmap.height;

  if (!naturalWidth || !naturalHeight) {
    throw new Error("Δεν ήταν δυνατή η ανάγνωση των διαστάσεων της εικόνας.");
  }

  const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;
  const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Ο browser δεν υποστηρίζει επεξεργασία εικόνας (Canvas).");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(imageBitmap, 0, 0, targetWidth, targetHeight);

  let blob = await canvasToBlob(canvas, "image/webp", quality);
  let mimeType: "image/webp" | "image/jpeg" = "image/webp";
  let extension: "webp" | "jpg" = "webp";

  if (!blob || blob.type !== "image/webp") {
    blob = await canvasToBlob(canvas, "image/jpeg", quality);
    mimeType = "image/jpeg";
    extension = "jpg";
  }

  if (!blob) {
    throw new Error("Αποτυχία συμπίεσης της εικόνας.");
  }

  const sha256 = await computeBlobSha256(blob);

  return {
    blob,
    width: targetWidth,
    height: targetHeight,
    originalSizeBytes: file.size,
    compressedSizeBytes: blob.size,
    mimeType,
    extension,
    sha256,
  };
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Δεν ήταν δυνατή η φόρτωση της εικόνας."));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((result) => resolve(result), type, quality);
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
