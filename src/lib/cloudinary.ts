// Cloudinary integration for evidence file storage.
// Firebase manages the database and authentication; Cloudinary is used
// exclusively for file storage via an unsigned upload preset.
// The API secret is never exposed — only the cloud name and upload preset
// are public configuration values.

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined;

export const MAX_EVIDENCE_SIZE_BYTES = 25 * 1024 * 1024;

export function validateEvidenceFile(file: File): void {
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Only image files (JPG, PNG, WEBP, etc.) are allowed.');
  }
  if (file.size > MAX_EVIDENCE_SIZE_BYTES) {
    throw new Error('File exceeds the 25MB upload limit.');
  }
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(CLOUD_NAME && UPLOAD_PRESET);
}

// Uploads a file to Cloudinary under discipline/evidence/{caseId}/
// and returns its permanent secure URL.
export async function uploadToCloudinary(file: File, caseId: string): Promise<string> {
  validateEvidenceFile(file);

  if (!isCloudinaryConfigured()) {
    throw new Error('Cloudinary is not configured. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET.');
  }

  const safeCaseId = caseId.replace(/[^a-zA-Z0-9_-]/g, '-');
  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET!);
  formData.append('folder', `discipline/evidence/${safeCaseId}`);
  formData.append('public_id', `${Date.now()}-${baseName}`);

  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`;
  const res = await fetch(endpoint, { method: 'POST', body: formData });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Cloudinary upload failed (${res.status}). ${detail.slice(0, 200)}`);
  }

  const data = await res.json();
  if (!data.secure_url) {
    throw new Error('Cloudinary upload succeeded but returned no URL.');
  }
  return data.secure_url;
}
