// ============================================================
// VoiceHire — Validated Local Image Upload Helper
// Validates MIME type and size before reading to Data URL.
// Never invents or fabricates worker/portfolio images.
// ============================================================

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = 500 * 1024; // 500 KB per image to protect localStorage

export interface ImageValidationResult {
  ok: boolean;
  dataUrl?: string;
  error?: string;
}

export function validateImageFile(file: File): { ok: boolean; error?: string } {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return {
      ok: false,
      error: 'Unsupported file type. Please upload a JPG, PNG, or WebP image.',
    };
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      ok: false,
      error: `Image is too large (${Math.round(file.size / 1024)} KB). Maximum allowed size is 500 KB.`,
    };
  }
  return { ok: true };
}

export function readValidatedImageFile(file: File): Promise<ImageValidationResult> {
  const check = validateImageFile(file);
  if (!check.ok) {
    return Promise.resolve({ ok: false, error: check.error });
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        resolve({ ok: true, dataUrl: reader.result });
      } else {
        resolve({ ok: false, error: 'Failed to read image file.' });
      }
    };
    reader.onerror = () => {
      resolve({ ok: false, error: 'Could not read the selected image.' });
    };
    reader.readAsDataURL(file);
  });
}
