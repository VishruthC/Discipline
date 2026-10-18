// Cloudinary integration for evidence file storage.
// Firebase manages the database and authentication; Cloudinary is used
// exclusively for file storage via an unsigned upload preset.
// The API secret is never exposed — only the cloud name and upload preset
// are public configuration values.
//
// File constraints live in lib/evidencePolicy.ts so the form and this transport
// always agree on what is acceptable.

import { validateEvidenceFile } from './evidencePolicy';

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined;

export { validateEvidenceFile };

function isCloudinaryConfigured(): boolean {
  return Boolean(CLOUD_NAME && UPLOAD_PRESET);
}

// Uploads a file to Cloudinary under discipline/evidence/{caseId}/
// and returns its permanent secure URL.
//
// Uses XMLHttpRequest rather than fetch because only XHR reports upload
// progress; the request, endpoint and preset are otherwise unchanged.
export function uploadToCloudinary(
  file: File,
  caseId: string,
  onProgress?: (percent: number) => void
): Promise<string> {
  validateEvidenceFile(file);

  if (!isCloudinaryConfigured()) {
    return Promise.reject(
      new Error(
        'Evidence storage is not configured. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET.'
      )
    );
  }

  const safeCaseId = caseId.replace(/[^a-zA-Z0-9_-]/g, '-');
  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET!);
  formData.append('folder', `discipline/evidence/${safeCaseId}`);
  formData.append('public_id', `${Date.now()}-${baseName}`);

  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`;

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint);
    xhr.responseType = 'json';

    if (onProgress && xhr.upload) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      };
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const data = xhr.response;
        const secureUrl = data?.secure_url;
        if (!secureUrl) {
          reject(new Error('Evidence upload finished but the storage service returned no file URL.'));
          return;
        }
        onProgress?.(100);
        resolve(secureUrl);
        return;
      }

      const detail =
        typeof xhr.response === 'string'
          ? xhr.response
          : xhr.response?.error?.message || JSON.stringify(xhr.response ?? {});
      reject(new Error(`Evidence upload failed (${xhr.status}). ${String(detail).slice(0, 200)}`));
    };

    xhr.onerror = () =>
      reject(new Error('Evidence upload failed: the storage service could not be reached.'));
    xhr.ontimeout = () => reject(new Error('Evidence upload timed out.'));
    xhr.onabort = () => reject(new Error('Evidence upload was cancelled.'));

    xhr.timeout = 120000;
    xhr.send(formData);
  });
}