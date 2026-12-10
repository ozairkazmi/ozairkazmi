import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, storage } from './firebase';
import type { MediaType } from '../types/orbit';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm']);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

async function resizeImageIfNeeded(file: File, maxDim: number): Promise<Blob> {
  if (file.type === 'image/gif' || !ALLOWED_IMAGE_TYPES.has(file.type)) {
    return file;
  }
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      if (scale >= 1 && file.size <= 800 * 1024) {
        resolve(file);
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          resolve(blob || file);
        },
        file.type === 'image/png' ? 'image/png' : 'image/jpeg',
        0.86
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export async function uploadMediaFile(
  file: File,
  folder: 'avatars' | 'covers' | 'posts' | 'stories' | 'communities'
): Promise<{ url: string; mediaType: MediaType }> {
  const isImage = ALLOWED_IMAGE_TYPES.has(file.type);
  const isVideo = ALLOWED_VIDEO_TYPES.has(file.type);

  if (!isImage && !isVideo) {
    throw new Error('Please choose a JPEG, PNG, WebP, GIF, MP4, or WebM file.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('File must be 10MB or smaller.');
  }

  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in to upload media.');
  }

  const maxDim = folder === 'avatars' ? 512 : folder === 'covers' ? 1400 : 1280;
  const preparedBlob = isImage ? await resizeImageIfNeeded(file, maxDim) : file;
  const contentType = preparedBlob.type || file.type;
  const mediaType: MediaType = isVideo ? 'video' : 'image';

  // Primary: Firebase Storage when rules/bucket are enabled
  try {
    const ext = contentType.split('/')[1] || 'bin';
    const storageRef = ref(storage, `orbit/${folder}/${user.uid}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`);
    const uploadPromise = uploadBytes(storageRef, preparedBlob, { contentType }).then((snap) =>
      getDownloadURL(snap.ref)
    );
    const timeoutPromise = new Promise<string>((_, reject) =>
      setTimeout(() => reject(new Error('Storage timeout')), 4500)
    );
    const url = await Promise.race([uploadPromise, timeoutPromise]);
    return { url, mediaType };
  } catch {
    // Fallback: Verified Express media route
    const idToken = await user.getIdToken();
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': contentType,
      },
      body: preparedBlob,
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || 'Media upload failed.');
    }
    const data = (await res.json()) as { url: string; mediaType: MediaType };
    return data;
  }
}

export function isSafeMediaUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/api/media/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
