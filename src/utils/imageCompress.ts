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
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        let dim = maxDimension;
        let q = quality;
        let result = '';

        for (let attempt = 0; attempt < 5; attempt++) {
          const scale = Math.min(1, dim / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(String(reader.result || ''));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          result = canvas.toDataURL('image/jpeg', q);
          if (result.length <= maxLength) break;
          dim = Math.round(dim * 0.78);
          q = Math.max(0.4, q - 0.1);
        }

        resolve(result);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
