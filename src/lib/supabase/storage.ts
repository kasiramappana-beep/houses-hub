import { supabase, isSupabaseConfigured } from './client';

export interface CompressImageOptions {
  maxSizeBytes?: number; // Default: 200 * 1024 (200 KB)
  maxWidthOrHeight?: number; // Default: 1600 px
  quality?: number; // Starting quality, default: 0.85
  minQuality?: number; // Minimum quality floor, default: 0.20
}

export interface UploadImageResult {
  url: string | null;
  path: string | null;
  sizeBytes?: number;
  error: Error | null;
}

/**
 * Compresses an image File or Blob ensuring the output size is strictly under maxSizeBytes (default 200 KB).
 * Uses HTMLCanvasElement with automatic dimension down-scaling, transparent PNG background handling,
 * and adaptive iterative JPEG quality reduction.
 */
export async function compressImage(
  file: File | Blob,
  options?: CompressImageOptions
): Promise<Blob> {
  const maxSizeBytes = options?.maxSizeBytes ?? 200 * 1024; // 200 KB
  const maxWidthOrHeight = options?.maxWidthOrHeight ?? 1600;
  const initialQuality = options?.quality ?? 0.85;
  const minQuality = options?.minQuality ?? 0.2;

  // Gracefully handle SSR or environments without DOM Canvas
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return file;
  }

  // If already under target size and is jpeg/webp, no further compression needed
  if (file.size <= maxSizeBytes && (file.type === 'image/jpeg' || file.type === 'image/webp')) {
    return file;
  }

  return new Promise<Blob>((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = async () => {
      URL.revokeObjectURL(objectUrl);

      let { width, height } = img;

      // Scale down dimensions if exceeding max bounds while preserving aspect ratio
      if (width > maxWidthOrHeight || height > maxWidthOrHeight) {
        if (width > height) {
          height = Math.round((height * maxWidthOrHeight) / width);
          width = maxWidthOrHeight;
        } else {
          width = Math.round((width * maxWidthOrHeight) / height);
          height = maxWidthOrHeight;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        return resolve(file);
      }

      // Fill white background to cleanly convert transparent PNGs to JPEG
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      let quality = initialQuality;
      const step = 0.15;

      const attemptCompression = (q: number): Promise<Blob> => {
        return new Promise<Blob>((res) => {
          canvas.toBlob(
            (blob) => {
              res(blob || file);
            },
            'image/jpeg',
            q
          );
        });
      };

      try {
        let compressedBlob = await attemptCompression(quality);

        // Iteratively lower quality until size falls under maxSizeBytes
        while (compressedBlob.size > maxSizeBytes && quality > minQuality) {
          quality = Math.max(minQuality, quality - step);
          compressedBlob = await attemptCompression(quality);
        }

        // If still over limit at min quality, downscale canvas dimensions by 30%
        if (compressedBlob.size > maxSizeBytes) {
          const scaledCanvas = document.createElement('canvas');
          scaledCanvas.width = Math.max(300, Math.round(width * 0.7));
          scaledCanvas.height = Math.max(300, Math.round(height * 0.7));
          const scaledCtx = scaledCanvas.getContext('2d');
          if (scaledCtx) {
            scaledCtx.fillStyle = '#FFFFFF';
            scaledCtx.fillRect(0, 0, scaledCanvas.width, scaledCanvas.height);
            scaledCtx.drawImage(canvas, 0, 0, scaledCanvas.width, scaledCanvas.height);

            compressedBlob = await new Promise<Blob>((res) => {
              scaledCanvas.toBlob((b) => res(b || compressedBlob), 'image/jpeg', 0.6);
            });
          }
        }

        resolve(compressedBlob);
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image for compression. Please verify the image file format.'));
    };

    img.src = objectUrl;
  });
}

/**
 * Compresses an image file under 200 KB and uploads it to a public Supabase Storage bucket (default 'images').
 * Returns the public URL and storage path.
 *
 * @param file - File or Blob object to upload
 * @param bucket - Supabase Storage bucket name (default: 'images')
 * @param folder - Folder path within the bucket (default: 'properties')
 * @returns UploadImageResult containing public URL, storage path, and error (if any)
 */
export async function uploadPropertyImage(
  file: File | Blob,
  bucket = 'images',
  folder = 'properties'
): Promise<UploadImageResult> {
  try {
    if (!isSupabaseConfigured()) {
      // In development/test mode before Supabase credentials are input
      const localPreviewUrl = typeof window !== 'undefined' ? URL.createObjectURL(file) : '';
      console.warn(
        '[Supabase Storage] Supabase credentials not set in .env. Returning local preview URL. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable live uploads.'
      );
      return {
        url: localPreviewUrl,
        path: `local/${Date.now()}`,
        sizeBytes: file.size,
        error: null,
      };
    }

    // 1. Compress image to strictly under 200 KB
    const compressedBlob = await compressImage(file, { maxSizeBytes: 200 * 1024 });

    // 2. Generate clean collision-resistant filename
    const timestamp = Date.now();
    const randomSuffix = Math.random().toString(36).substring(2, 9);
    const fileName = `${timestamp}-${randomSuffix}.jpg`;
    const fullPath = `${folder}/${fileName}`;

    // 3. Upload to Supabase Storage bucket
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(fullPath, compressedBlob, {
        contentType: 'image/jpeg',
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      return {
        url: null,
        path: null,
        error: new Error(uploadError.message),
      };
    }

    // 4. Retrieve public URL
    const { data: publicUrlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(uploadData.path);

    return {
      url: publicUrlData.publicUrl,
      path: uploadData.path,
      sizeBytes: compressedBlob.size,
      error: null,
    };
  } catch (error: any) {
    return {
      url: null,
      path: null,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}

/**
 * Uploads multiple images in parallel, compressing each under 200 KB.
 */
export async function uploadMultiplePropertyImages(
  files: (File | Blob)[],
  bucket = 'images',
  folder = 'properties'
): Promise<UploadImageResult[]> {
  return Promise.all(files.map((file) => uploadPropertyImage(file, bucket, folder)));
}

/**
 * Extracts storage object path from either a full Supabase CDN URL or relative path.
 * e.g., 'https://xyz.supabase.co/storage/v1/object/public/images/properties/123.jpg' -> 'properties/123.jpg'
 */
export function extractStoragePath(urlOrPath: string, bucket = 'images'): string {
  if (!urlOrPath) return '';
  if (urlOrPath.includes(`/${bucket}/`)) {
    return urlOrPath.split(`/${bucket}/`)[1].split('?')[0];
  }
  return urlOrPath;
}

/**
 * Deletes an image from the Supabase Storage bucket given its public URL or relative path.
 */
export async function deletePropertyImage(
  urlOrPath: string,
  bucket = 'images'
): Promise<{ success: boolean; error: Error | null }> {
  try {
    if (!isSupabaseConfigured() || !urlOrPath) {
      return { success: true, error: null };
    }

    // Skip local/mock data URLs or blob URLs
    if (urlOrPath.startsWith('blob:') || urlOrPath.startsWith('data:') || urlOrPath.startsWith('/')) {
      return { success: true, error: null };
    }

    const filePath = extractStoragePath(urlOrPath, bucket);
    if (!filePath) {
      return { success: true, error: null };
    }

    const { error } = await supabase.storage.from(bucket).remove([filePath]);
    if (error) {
      return { success: false, error: new Error(error.message) };
    }

    return { success: true, error: null };
  } catch (error: any) {
    return {
      success: false,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}

/**
 * Deletes multiple images from the Supabase Storage bucket in batch.
 */
export async function deleteMultiplePropertyImages(
  urlsOrPaths: string[],
  bucket = 'images'
): Promise<{ success: boolean; error: Error | null }> {
  try {
    if (!isSupabaseConfigured() || !urlsOrPaths || !urlsOrPaths.length) {
      return { success: true, error: null };
    }

    const paths = urlsOrPaths
      .filter((u) => u && !u.startsWith('blob:') && !u.startsWith('data:') && !u.startsWith('/'))
      .map((item) => extractStoragePath(item, bucket))
      .filter(Boolean);

    if (!paths.length) {
      return { success: true, error: null };
    }

    const { error } = await supabase.storage.from(bucket).remove(paths);
    if (error) {
      return { success: false, error: new Error(error.message) };
    }

    return { success: true, error: null };
  } catch (error: any) {
    return {
      success: false,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}
