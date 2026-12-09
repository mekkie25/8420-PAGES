import { AttachmentDoc } from '../types';

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function compressImageDataUrl(
  srcDataUrl: string,
  maxSide = 1100,
  maxBytesLen = 135000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let w = img.naturalWidth || img.width || 800;
      let h = img.naturalHeight || img.height || 600;
      const longest = Math.max(w, h);
      if (longest > maxSide) {
        const scale = maxSide / longest;
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }

      let q = 0.8;
      let out = srcDataUrl;
      for (let attempt = 0; attempt < 5; attempt++) {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(out);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        out = canvas.toDataURL('image/jpeg', q);
        if (out.length <= maxBytesLen) {
          resolve(out);
          return;
        }
        w = Math.round(w * 0.8);
        h = Math.round(h * 0.8);
        q = Math.max(0.45, q - 0.1);
      }
      resolve(out);
    };
    img.onerror = () => reject(new Error('Could not process uploaded image.'));
    img.src = srcDataUrl;
  });
}

export async function processUploadedAttachment(
  file: File,
  options: { allowWord?: boolean; maxDocRawBytes?: number } = {}
): Promise<AttachmentDoc> {
  const { allowWord = true, maxDocRawBytes = 240000 } = options;
  const lowerName = file.name.toLowerCase();
  const isImage =
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|bmp|heic)$/i.test(lowerName);
  const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
  const isWord =
    file.type === 'application/msword' ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lowerName.endsWith('.doc') ||
    lowerName.endsWith('.docx');

  if (!isImage && !isPdf && !(allowWord && isWord)) {
    throw new Error(
      allowWord
        ? 'Unsupported file type. Please upload an Image (JPG/PNG), PDF, or Word document (.doc / .docx).'
        : 'Unsupported file type. Please upload an Image (JPG/PNG) or PDF price list.'
    );
  }

  if (isImage) {
    if (file.size > 12 * 1024 * 1024) {
      throw new Error('Image is too large (maximum 12 MB before compression).');
    }
    const rawUrl = await readFileAsDataUrl(file);
    const compressedUrl = await compressImageDataUrl(rawUrl, 1100, 138000);
    return {
      id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name.slice(0, 120),
      mimeType: 'image/jpeg',
      dataUrl: compressedUrl,
      sizeBytes: compressedUrl.length,
      uploadedAt: new Date().toISOString().slice(0, 10),
    };
  }

  if (file.size > maxDocRawBytes) {
    const kbLimit = Math.round(maxDocRawBytes / 1000);
    throw new Error(
      `"${file.name}" is ${Math.round(file.size / 1000)} KB. Documents must be under ${kbLimit} KB so your profile saves reliably to the cloud database.`
    );
  }

  const dataUrl = await readFileAsDataUrl(file);
  const resolvedMime = isPdf
    ? 'application/pdf'
    : lowerName.endsWith('.docx')
    ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    : 'application/msword';

  return {
    id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name.slice(0, 120),
    mimeType: file.type || resolvedMime,
    dataUrl,
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString().slice(0, 10),
  };
}

export function getAttachmentKindLabel(att: AttachmentDoc): 'image' | 'pdf' | 'word' | 'other' {
  const lower = (att.name || '').toLowerCase();
  const mime = (att.mimeType || '').toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(lower)) return 'image';
  if (mime.includes('pdf') || lower.endsWith('.pdf')) return 'pdf';
  if (mime.includes('word') || lower.endsWith('.doc') || lower.endsWith('.docx')) return 'word';
  return 'other';
}
