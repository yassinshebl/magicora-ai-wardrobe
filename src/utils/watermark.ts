function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image for watermark.'));
    img.src = src;
  });
}

export async function applyMagicoraWatermark(
  sourceDataUrl: string,
  watermarkAssetPath = '/brand/watermark-m-ivory.png',
): Promise<string> {
  const img = await loadImage(sourceDataUrl);
  const width = img.naturalWidth || img.width || 900;
  const height = img.naturalHeight || img.height || 1200;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  ctx.drawImage(img, 0, 0, width, height);

  // Subtle bottom burgundy gradient scrim so the M monogram stays crisp on both light and dark looks
  const scrimHeight = Math.round(height * 0.14);
  const gradient = ctx.createLinearGradient(0, height - scrimHeight, 0, height);
  gradient.addColorStop(0, 'rgba(75, 16, 25, 0)');
  gradient.addColorStop(1, 'rgba(75, 16, 25, 0.68)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, height - scrimHeight, width, scrimHeight);

  const paddingX = Math.round(width * 0.048);
  const paddingY = Math.round(height * 0.032);
  const subSize = Math.max(10, Math.round(width * 0.015));

  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';

  // Subtle champagne gold micro-label
  ctx.fillStyle = '#C5A36B';
  ctx.font = `600 ${subSize}px Inter, -apple-system, sans-serif`;
  ctx.fillText('AI PREVIEW', width - paddingX, height - paddingY);

  // Stamp approved M-only monogram mark above the micro-label
  const targetMarkH = Math.max(36, Math.round(width * 0.072));
  try {
    const markImg = await loadImage(watermarkAssetPath);
    const markRatio =
      (markImg.naturalWidth || markImg.width || 691) /
      Math.max(1, markImg.naturalHeight || markImg.height || 503);
    const markW = Math.round(targetMarkH * markRatio);
    ctx.drawImage(
      markImg,
      width - paddingX - markW,
      height - paddingY - subSize - 8 - targetMarkH,
      markW,
      targetMarkH,
    );
  } catch {
    // Graceful text fallback if mark asset is unavailable offline
    ctx.fillStyle = '#F9F5F0';
    ctx.font = `700 ${targetMarkH}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText('M', width - paddingX, height - paddingY - subSize - 6);
  }

  return canvas.toDataURL('image/jpeg', 0.92);
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
