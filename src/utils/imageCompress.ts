export function compressImageFile(
  file: File,
  maxDimension = 560,
  quality = 0.65,
  maxLength = 140000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      compressDataUrlToBudget(String(reader.result || ''), maxDimension, quality, maxLength)
        .then(resolve)
        .catch(reject);
    };
    reader.readAsDataURL(file);
  });
}

export function compressDataUrlToBudget(
  dataUrl: string,
  maxDimension = 560,
  quality = 0.65,
  maxLength = 140000
): Promise<string> {
  if (!dataUrl.startsWith('data:image/')) {
    return Promise.resolve(dataUrl);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Unsupported image format.'));
    img.onload = () => {
      let dim = maxDimension;
      let q = quality;
      let result = '';

      for (let attempt = 0; attempt < 7; attempt++) {
        const scale = Math.min(1, dim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        result = canvas.toDataURL('image/jpeg', q);
        if (result.length <= maxLength) break;
        dim = Math.max(180, Math.round(dim * 0.78));
        q = Math.max(0.32, q - 0.08);
      }

      resolve(result || dataUrl);
    };
    img.src = dataUrl;
  });
}

/**
 * Ensures an array of up to 30 product photos stays comfortably below Firestore's 1 MiB
 * document limit while preserving full quality when only a few photos are attached.
 */
export async function fitProductPhotosToBudget(
  photos: string[],
  maxTotalChars = 700000
): Promise<string[]> {
  const clean = photos.filter((p) => typeof p === 'string' && p.length > 0).slice(0, 30);
  if (clean.length === 0) return [];

  const totalChars = clean.reduce((sum, p) => sum + p.length, 0);
  const perPhotoCap = clean.length <= 4 ? 135000 : clean.length <= 12 ? 55000 : 22000;

  if (totalChars <= maxTotalChars && clean.every((p) => !p.startsWith('data:image/') || p.length <= 140000)) {
    return clean;
  }

  const targetPerPhoto = Math.min(
    perPhotoCap,
    Math.max(16000, Math.floor((maxTotalChars * 0.92) / clean.length))
  );
  const targetDim = clean.length > 15 ? 420 : clean.length > 6 ? 500 : 600;

  const adjusted: string[] = [];
  for (const src of clean) {
    if (src.startsWith('data:image/') && src.length > targetPerPhoto) {
      try {
        const compressed = await compressDataUrlToBudget(src, targetDim, 0.62, targetPerPhoto);
        adjusted.push(compressed);
      } catch {
        adjusted.push(src);
      }
    } else {
      adjusted.push(src);
    }
  }
  return adjusted;
}
