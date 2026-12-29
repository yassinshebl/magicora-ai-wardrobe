import type { ClothingCategory } from '../../types/domain';
import { getStudioCardWorkerConfig } from '../settings/settingsStorage';
import { compressDataUrl } from '../../utils/imageCompression';
import {
  createSolidColorSwatchDataUrl,
  resolveShadePromptPhrase,
} from '../../utils/colorShades';

const DEFAULT_TIMEOUT_MS = 35_000;

export interface StudioCatalogCardResult {
  dataUrl: string;
  byteSize: number;
}

const VARIATION_PHRASES = [
  'crisp top-down studio lighting',
  'soft natural diffused boutique daylight',
  'editorial luxury catalog lighting with gentle shadows',
  'bright minimalist e-commerce studio light',
];

const EYEWEAR_REGEX = /\b(glasses|eyeglass|eyeglasses|sunglass|sunglasses|eyewear|spectacles?|frames?)\b|نظار/i;

export function buildCatalogFlatLayPrompt(
  visualDescription: string,
  category: ClothingCategory,
  variation = 0,
  shade?: { color?: string; colorHex?: string },
  hasSourceImage = false,
  hasColorSwatch = false,
): string {
  const cleaned = visualDescription.trim().replace(/\s+/g, ' ').slice(0, 400);
  const shadePhrase = shade ? resolveShadePromptPhrase(shade) : '';
  const hasShadeAlready =
    shadePhrase && cleaned.toLowerCase().includes(shadePhrase.toLowerCase());
  const baseSubject = cleaned || `${category} fashion item`;
  const subject =
    shadePhrase && !hasShadeAlready ? `${shadePhrase} ${baseSubject}` : baseSubject;
  const lighting = VARIATION_PHRASES[Math.abs(variation) % VARIATION_PHRASES.length];
  const refPrefix = hasSourceImage
    ? `Extract and isolate strictly the exact ${subject} shown in image 0, preserving its true shape, details, logos, and construction. `
    : '';
  const swatchImgIdx = hasSourceImage ? 1 : 0;
  const swatchClause = hasColorSwatch
    ? `Match the main garment color strictly to the exact solid color sample shown in image ${swatchImgIdx}. `
    : '';
  const leadPrefix = `${refPrefix}${swatchClause}`;

  // Eyewear (optical glasses / sunglasses): strictly non-fabric front-facing product shot
  if (category === 'accessories' && EYEWEAR_REGEX.test(baseSubject)) {
    return (
      `${leadPrefix}Straight front-facing studio product photograph of standalone ${subject}, ` +
      `centered horizontally on a plain pure white background with even white margin on all four sides, ` +
      `${lighting}, crisp frame and lens detail, square 1:1 framing, ` +
      'no strap, no cord, no headband, no chain, no cloth, no case, no face, no person, no mannequin, no text, no watermark.'
    );
  }

  // Jewelry and other hard accessories: non-fabric centered studio shot
  if (category === 'jewelry' || category === 'accessories') {
    return (
      `${leadPrefix}Straight centered studio product photograph of standalone ${subject}, ` +
      `aligned upright and centered on a plain pure white background with even white margin on all four sides, ` +
      `${lighting}, sharp metallic and material detail, square 1:1 framing, ` +
      'no extra strap, no cloth, no hands, no person, no mannequin, no text, no watermark.'
    );
  }

  // Shoes: clean studio side-profile pair (guard against fuzzy/plush slipper hallucinations unless requested)
  if (category === 'shoes') {
    const wantsFuzzy = /\b(fur|furry|fuzzy|plush|shearling|fleece|slipper|slippers|ugg|uggs|fluffy)\b|فرو|شبشب/i.test(
      subject,
    );
    const antiFuzzyClause = wantsFuzzy
      ? ''
      : 'smooth clean structured footwear exterior, no fur, no plush, no fuzzy texture, no slipper, ';
    return (
      `${leadPrefix}Clean studio side-profile product photograph of a matching pair of ${subject}, ` +
      `placed upright and centered horizontally on a plain pure white background with even white margin on all four sides, ` +
      `${lighting}, crisp authentic silhouette, stitching, sole, and material detail, square 1:1 framing, ` +
      `${antiFuzzyClause}no feet, no person, no model, no mannequin, no box, no text, no watermark.`
    );
  }

  // Bags: clean upright front studio shot (no hardcoded leather)
  if (category === 'bags') {
    return (
      `${leadPrefix}Clean straight front-facing studio product photograph of standalone ${subject}, ` +
      `standing upright and centered on a plain pure white background with even white margin on all four sides, ` +
      `${lighting}, sharp authentic material and hardware detail, square 1:1 framing, ` +
      'no hands, no person, no model, no mannequin, no text, no watermark.'
    );
  }

  // Scarves: neatly folded upright textile flat-lay
  if (category === 'scarves') {
    return (
      `${leadPrefix}Standalone neatly folded flat-lay product photograph of ${subject}, ` +
      `aligned straight and centered on a plain pure white backdrop with even white margin on all four sides, ` +
      `${lighting}, sharp fabric detail, square 1:1 framing, ` +
      'no person, no model, no mannequin, no hanger, no text, no watermark.'
    );
  }

  // Pants: positive top-to-bottom vertical geometry (avoids negative "tilted/slanted" tokens that confuse FLUX)
  if (category === 'pants') {
    const isJeans = /\b(jeans?|denim)\b|جينز|دينم/i.test(subject);
    const isCasualBottom =
      !isJeans && /\b(cargo|joggers?|sweatpants?|track\s*pants?|chino|chinos)\b|كارغو|سويت/i.test(subject);
    const drapeDetail = isJeans
      ? 'casual five-pocket heavyweight denim construction with smooth uncreased denim legs, '
      : isCasualBottom
        ? 'casual smooth uncreased relaxed leg drape, '
        : '';
    return (
      `${leadPrefix}Standalone flat-lay e-commerce product photograph of ${subject}, ` +
      `positioned straight top-to-bottom in a symmetrical vertical front view with waistband horizontal across the top and both trouser legs vertical and parallel to the side edges, ` +
      `${drapeDetail}centered with generous even white margin on all four sides on a plain pure white backdrop, ` +
      `${lighting}, sharp fabric detail, square 1:1 framing, ` +
      'no person, no model, no mannequin, no hanger, no text, no watermark.'
    );
  }

  // Tops, jackets, dresses, abayas, skirts, sets, activewear: positive symmetrical upright flat-lay
  return (
    `${leadPrefix}Standalone flat-lay e-commerce product photograph of ${subject}, ` +
    `laid straight and symmetrical upright in a clean vertical front view with shoulders or waistband horizontal across the top, ` +
    `centered with generous even white margin on all four sides on a plain pure white backdrop, ` +
    `${lighting}, sharp fabric detail, square 1:1 framing, ` +
    'no person, no model, no mannequin, no hanger, no text, no watermark.'
  );
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to decode catalog card blob.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to decode catalog card blob.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Shared Cloudflare Workers AI (FLUX.2-klein-4B) image call supporting both
 * text-to-image and single-reference image-to-image (resized strictly < 512x512).
 */
export async function generateCloudflareImageCard(params: {
  prompt: string;
  inputImageDataUrl?: string;
  colorSwatchImageDataUrl?: string;
  quality?: 'standard' | 'high';
  width?: number;
  height?: number;
  outputMaxDimension?: number;
  outputMaxBytes?: number;
  timeoutMs?: number;
}): Promise<StudioCatalogCardResult | null> {
  const { url, key } = getStudioCardWorkerConfig();
  if (!url) {
    console.warn('[MAGiCORA Studio Card] skipped: studioCardWorkerUrl is not configured in appConfig/ai');
    return null;
  }

  let preparedInput: string | undefined;
  if (params.inputImageDataUrl) {
    if (!params.inputImageDataUrl.startsWith('data:image/')) {
      console.warn('[MAGiCORA Studio Card] skipped: invalid inputImageDataUrl format');
      return null;
    }
    try {
      // Cloudflare FLUX.2-klein requires all input images to be strictly smaller than 512x512
      const resized = await compressDataUrl(params.inputImageDataUrl, {
        maxDimension: 504,
        maxBytes: 180_000,
      });
      preparedInput = resized.dataUrl;
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.warn('[MAGiCORA Studio Card] aborted: failed to resize reference image', { reason });
      return null;
    }
  }

  const timeoutMs = params.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (key) {
      headers['X-Magicora-Key'] = key;
    }

    const preparedSwatch =
      params.colorSwatchImageDataUrl && params.colorSwatchImageDataUrl.startsWith('data:image/')
        ? params.colorSwatchImageDataUrl
        : undefined;

    const bodyPayload: Record<string, unknown> = {
      prompt: params.prompt,
      ...(preparedInput ? { inputImage: preparedInput } : {}),
      ...(preparedSwatch ? { colorSwatchImage: preparedSwatch } : {}),
      ...(params.quality ? { quality: params.quality } : {}),
      ...(params.width ? { width: params.width } : {}),
      ...(params.height ? { height: params.height } : {}),
    };

    const resp = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyPayload),
      signal: controller.signal,
    });

    if (!resp.ok) {
      console.warn('[MAGiCORA Studio Card] worker HTTP error', {
        status: resp.status,
        hasKey: Boolean(key),
      });
      return null;
    }

    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    let rawDataUrl: string | null = null;

    if (contentType.includes('application/json')) {
      const payload = (await resp.json().catch(() => null)) as {
        image?: unknown;
        mimeType?: unknown;
      } | null;
      if (typeof payload?.image === 'string' && payload.image.trim()) {
        const raw = payload.image.trim();
        if (raw.startsWith('data:image/')) {
          rawDataUrl = raw;
        } else {
          const mime =
            typeof payload.mimeType === 'string' && payload.mimeType.startsWith('image/')
              ? payload.mimeType
              : 'image/jpeg';
          rawDataUrl = `data:${mime};base64,${raw}`;
        }
      }
    } else if (contentType.startsWith('image/')) {
      const blob = await resp.blob();
      rawDataUrl = await blobToDataUrl(blob);
    }

    if (!rawDataUrl) {
      console.warn('[MAGiCORA Studio Card] unexpected worker response', { contentType });
      return null;
    }

    const compressed = await compressDataUrl(rawDataUrl, {
      maxDimension: params.outputMaxDimension ?? 768,
      maxBytes: params.outputMaxBytes ?? 240_000,
    });
    return {
      dataUrl: compressed.dataUrl,
      byteSize: compressed.byteSize,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.warn('[MAGiCORA Studio Card] request failed', { hasKey: Boolean(key), reason });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateStudioCatalogCard(params: {
  visualDescription: string;
  category: ClothingCategory;
  color?: string;
  colorHex?: string;
  sourceImageDataUrl?: string;
  variation?: number;
  timeoutMs?: number;
}): Promise<StudioCatalogCardResult | null> {
  const colorSwatch = params.colorHex ? createSolidColorSwatchDataUrl(params.colorHex) : null;
  const prompt = buildCatalogFlatLayPrompt(
    params.visualDescription,
    params.category,
    params.variation ?? 0,
    params.color || params.colorHex ? { color: params.color, colorHex: params.colorHex } : undefined,
    Boolean(params.sourceImageDataUrl),
    Boolean(colorSwatch),
  );

  return generateCloudflareImageCard({
    prompt,
    inputImageDataUrl: params.sourceImageDataUrl,
    colorSwatchImageDataUrl: colorSwatch ?? undefined,
    width: 1024,
    height: 1024,
    outputMaxDimension: 768,
    outputMaxBytes: 240_000,
    timeoutMs: params.timeoutMs,
  });
}
