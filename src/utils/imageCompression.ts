export interface CompressedImageResult {
  dataUrl: string;
  mimeType: 'image/webp' | 'image/jpeg';
  byteSize: number;
  width: number;
  height: number;
}

export interface CompressOptions {
  maxDimension?: number;
  maxBytes?: number;
}

const DEFAULT_MAX_DIMENSION = 900;
const DEFAULT_MAX_BYTES = 300_000; // ~400 KB base64 ceiling, safely under Firestore 1 MiB limit
const QUALITY_STEPS = [0.82, 0.72, 0.62, 0.5, 0.4];

export function calculateProportionalSize(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: 1, height: 1 };
  }
  const longest = Math.max(width, height);
  if (longest <= maxDimension) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const ratio = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

export function estimateBase64ByteSize(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const b64 = dataUrl.slice(commaIdx + 1).trim();
  if (!b64) return 0;
  let padding = 0;
  if (b64.endsWith('==')) padding = 2;
  else if (b64.endsWith('=')) padding = 1;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

export function validateImageFile(file: File): { valid: true } | { valid: false; reason: 'type' | 'empty' } {
  if (!file.type || !file.type.startsWith('image/')) {
    return { valid: false, reason: 'type' };
  }
  if (file.size <= 0) {
    return { valid: false, reason: 'empty' };
  }
  return { valid: true };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image.'));
    img.src = src;
  });
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  quality: number,
): { dataUrl: string; mimeType: 'image/webp' | 'image/jpeg' } {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) {
    return { dataUrl: webp, mimeType: 'image/webp' };
  }
  return {
    dataUrl: canvas.toDataURL('image/jpeg', quality),
    mimeType: 'image/jpeg',
  };
}

export async function compressDataUrl(
  sourceDataUrl: string,
  options: CompressOptions = {},
): Promise<CompressedImageResult> {
  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;

  const img = await loadImageElement(sourceDataUrl);
  const naturalW = img.naturalWidth || img.width || 1;
  const naturalH = img.naturalHeight || img.height || 1;

  let currentDim = maxDimension;
  let lastResult: CompressedImageResult | null = null;

  for (let pass = 0; pass < 3; pass++) {
    const { width, height } = calculateProportionalSize(naturalW, naturalH, currentDim);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is not available.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of QUALITY_STEPS) {
      const { dataUrl, mimeType } = encodeCanvas(canvas, quality);
      const byteSize = estimateBase64ByteSize(dataUrl);
      lastResult = { dataUrl, mimeType, byteSize, width, height };
      if (byteSize <= maxBytes) {
        return lastResult;
      }
    }

    currentDim = Math.max(360, Math.round(currentDim * 0.72));
  }

  if (!lastResult) {
    throw new Error('Failed to compress image.');
  }
  return lastResult;
}

export async function compressImageFile(
  file: File,
  options: CompressOptions = {},
): Promise<CompressedImageResult> {
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(
      validation.reason === 'empty'
        ? 'Selected image file is empty.'
        : 'Please select a valid image file.',
    );
  }
  const rawDataUrl = await readFileAsDataUrl(file);
  return compressDataUrl(rawDataUrl, options);
}
