/**
 * Local-only Custom Card Artwork Processing & Metadata Stripping (CC 01)
 * Validates image MIME/size, re-encodes via HTMLCanvasElement to strip EXIF/GPS metadata,
 * caps dimensions cleanly for IndexedDB storage, and enforces zero external network upload.
 */

export const MAX_CUSTOM_ARTWORK_BYTES = 5 * 1024 * 1024; // 5 MB input cap
export const ALLOWED_CUSTOM_ARTWORK_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
export const MAX_CUSTOM_ARTWORK_DIMENSION = 1024;

export interface CustomArtworkValidationResult {
  ok: boolean;
  error?: string;
}

export function validateCustomArtworkFile(file: { type: string; size: number; name?: string }): CustomArtworkValidationResult {
  if (!file) return { ok: false, error: 'No file selected.' };
  const mime = (file.type || '').toLowerCase();
  if (!ALLOWED_CUSTOM_ARTWORK_MIMES.has(mime)) {
    return {
      ok: false,
      error: 'Unsupported image format. Please choose a PNG, JPEG, or WebP artwork image.',
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: 'Selected image file appears empty.' };
  }
  if (file.size > MAX_CUSTOM_ARTWORK_BYTES) {
    return {
      ok: false,
      error: `Image exceeds ${Math.round(MAX_CUSTOM_ARTWORK_BYTES / (1024 * 1024))} MB limit. Choose a smaller artwork file.`,
    };
  }
  return { ok: true };
}

export function isSafeCustomArtworkDataUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 32) return false;
  if (value.length > 1_800_000) return false; // guard backup & DB bloat
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

/**
 * Loads an image locally inside the browser, redraws onto a clean canvas to strip EXIF/metadata,
 * scales down if wider/taller than 1024px, and outputs a compact WebP (fallback JPEG) data URL.
 */
export async function processLocalCustomArtwork(file: File): Promise<string> {
  const check = validateCustomArtworkFile(file);
  if (!check.ok) throw new Error(check.error || 'Invalid artwork file.');

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image file.'));
      el.src = objectUrl;
    });

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) {
      throw new Error('Selected image has invalid dimensions.');
    }

    const scale = Math.min(1, MAX_CUSTOM_ARTWORK_DIMENSION / Math.max(natW, natH));
    const outW = Math.max(1, Math.round(natW * scale));
    const outH = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, outW, outH);

    // Re-encoding strips EXIF, GPS, camera headers, and ancillary chunks locally
    let encoded = canvas.toDataURL('image/webp', 0.86);
    if (!encoded.startsWith('data:image/webp')) {
      encoded = canvas.toDataURL('image/jpeg', 0.86);
    }
    if (!isSafeCustomArtworkDataUrl(encoded)) {
      throw new Error('Processed artwork exceeded safe local storage size. Try a simpler image.');
    }
    return encoded;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const CUSTOM_ARTWORK_SECURITY_WARNING =
  'Never upload a photograph of your actual physical card containing card numbers, CVV, expiry date, or signature. Upload clean artwork or a redacted image only. Processing stays 100% local in your browser and strips image metadata.';
