import { Client } from '@gradio/client';
import type { UserPreferences, WardrobeItem } from '../../types/domain';
import { getHfToken, getStudioCardWorkerConfig } from '../settings/settingsStorage';
import { compressDataUrl } from '../../utils/imageCompression';
import { buildFluxTryOnPromptV1 } from './prompts/fluxTryOn.v1';
import { generateCloudflareImageCard } from './studioCatalogService';

export type HfTryOnErrorCode =
  | 'no_clothing_garment'
  | 'daily_limit'
  | 'quota_busy'
  | 'generation_failed';

export class HfTryOnError extends Error {
  readonly code: HfTryOnErrorCode;
  readonly retryHint?: string;

  constructor(code: HfTryOnErrorCode, message: string, retryHint?: string) {
    super(message);
    this.name = 'HfTryOnError';
    this.code = code;
    this.retryHint = retryHint;
  }
}

/**
 * Extracts a clean, user-friendly cooldown duration (e.g. "15 min", "1h 20m")
 * from Hugging Face ZeroGPU error messages without exposing technical details.
 */
export function extractCooldownHint(err: unknown): string | null {
  const msg = String((err as { message?: unknown })?.message ?? err ?? '');
  const hmsMatch = /(?:retry|wait|try again|available)\s+in\s+(?:(\d+):)?(\d{1,2}):(\d{2})/i.exec(
    msg,
  );
  if (hmsMatch) {
    const hours = hmsMatch[1] ? Number.parseInt(hmsMatch[1], 10) : 0;
    const mins = Number.parseInt(hmsMatch[2], 10);
    const secs = Number.parseInt(hmsMatch[3], 10);
    if (hours === 0 && mins === 0 && secs === 0) return null;
    const totalMins = hours * 60 + mins + (secs >= 30 ? 1 : 0);
    if (totalMins <= 1) return '1 min';
    if (totalMins < 60) return `${totalMins} min`;
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }

  const wordMatch =
    /(?:retry|wait|try again|available)\s+in\s+(\d+)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/i.exec(
      msg,
    );
  if (wordMatch) {
    const val = Number.parseInt(wordMatch[1], 10);
    const unit = wordMatch[2].toLowerCase();
    if (unit.startsWith('h')) return `${val}h`;
    if (unit.startsWith('m')) return `${Math.max(1, val)} min`;
    return `${Math.max(1, Math.ceil(val / 60))} min`;
  }

  return null;
}

export interface HfTryOnResult {
  imageDataUrl: string;
  byteSize: number;
  modelUsed: string;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl.trim());
  if (!match) {
    throw new Error('Invalid image data URL.');
  }
  const mimeType = match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to decode generated try-on image.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to decode generated try-on image.'));
    reader.readAsDataURL(blob);
  });
}

function extractImageUrlFromEntry(entry: unknown): string | null {
  if (typeof entry === 'string' && (entry.startsWith('http') || entry.startsWith('data:'))) {
    return entry;
  }
  if (Array.isArray(entry)) {
    for (const item of entry) {
      const found = extractImageUrlFromEntry(item);
      if (found) return found;
    }
    return null;
  }
  if (entry && typeof entry === 'object') {
    const obj = entry as { url?: unknown; path?: unknown; image?: unknown };
    if (typeof obj.url === 'string' && obj.url) return obj.url;
    if (typeof obj.path === 'string' && obj.path.startsWith('http')) return obj.path;
    if (obj.image) return extractImageUrlFromEntry(obj.image);
  }
  return null;
}

function extractOutputImageUrl(data: unknown): string | null {
  if (!Array.isArray(data) || data.length === 0) return null;
  return extractImageUrlFromEntry(data[0]);
}

async function fetchResultAsDataUrl(urlOrDataUrl: string, hfToken: string | null): Promise<string> {
  if (urlOrDataUrl.startsWith('data:image/')) {
    return urlOrDataUrl;
  }
  const headers: Record<string, string> = {};
  if (hfToken) {
    headers.Authorization = `Bearer ${hfToken}`;
  }
  const resp = await fetch(urlOrDataUrl, { headers });
  if (!resp.ok) {
    throw new Error(`Failed to download try-on result (HTTP ${resp.status}).`);
  }
  const blob = await resp.blob();
  return blobToDataUrl(blob);
}

function buildHfClientOptions(hfToken: string | null): {
  token?: `hf_${string}`;
  headers?: Record<string, string>;
} {
  if (!hfToken) return {};
  return {
    token: hfToken as `hf_${string}`,
    headers: {
      'X-HF-Authorization': `Bearer ${hfToken}`,
    },
  };
}

function logTryOnFailure(
  spaceId: string,
  baseMode: 'studio' | 'user',
  hasToken: boolean,
  err: unknown,
): void {
  const msg = String((err as { message?: unknown })?.message ?? err ?? 'Unknown error');
  console.warn('[MAGiCORA Mirror]', spaceId, { hasToken, baseMode }, msg);
}

async function runSinglePassWithFlux2(
  spaceId: 'black-forest-labs/FLUX.2-klein-9B' | 'black-forest-labs/FLUX.2-klein-4B',
  endpoint: '/generate' | '/infer',
  baseBlob: Blob,
  prompt: string,
  hfToken: string | null,
  dims: { width: number; height: number },
): Promise<string> {
  const options = buildHfClientOptions(hfToken);
  const client = await Client.connect(spaceId, options);

  // Send ONLY 1 base image (close-up face portrait OR matte-white mannequin) so FLUX.2
  // devotes 100% of its image conditioning to likeness/mannequin fidelity while dressing via rich text.
  const res = await client.predict(endpoint, {
    prompt,
    input_images: [{ image: baseBlob, caption: null }],
    mode_choice: 'Distilled (4 steps)',
    seed: 42,
    randomize_seed: true,
    width: dims.width,
    height: dims.height,
    num_inference_steps: 4,
    guidance_scale: 1,
    prompt_upsampling: false,
  });

  const url = extractOutputImageUrl(res.data);
  if (!url) {
    throw new Error(`${spaceId} returned no try-on image.`);
  }
  return fetchResultAsDataUrl(url, hfToken);
}

function isDailyLimitError(err: unknown): boolean {
  const msg = String((err as { message?: unknown })?.message ?? '').toLowerCase();
  return (
    msg.includes('runs limit') ||
    msg.includes('quota a day') ||
    msg.includes('subscribe to hugging face pro') ||
    msg.includes('daily zerogpu') ||
    msg.includes('exceeded your free gpu quota') ||
    msg.includes('exceeded your free zerogpu quota') ||
    msg.includes('exceeded your gpu quota') ||
    msg.includes('0s left')
  );
}

function isQuotaOrBusyError(err: unknown): boolean {
  const msg = String((err as { message?: unknown })?.message ?? '').toLowerCase();
  return (
    msg.includes('zerogpu') ||
    msg.includes('quota') ||
    msg.includes('queue') ||
    msg.includes('too many requests') ||
    msg.includes('429') ||
    msg.includes('exceeded')
  );
}

export async function generateHfVirtualTryOn(params: {
  avatarDataUrl: string;
  items: WardrobeItem[];
  baseMode?: 'studio' | 'user';
  preferences?: UserPreferences;
  onProgress?: (step: number, total: number, itemName: string) => void;
}): Promise<HfTryOnResult> {
  if (params.items.length === 0) {
    throw new HfTryOnError(
      'no_clothing_garment',
      'Select at least one item to try on in Magic Mirror.',
    );
  }

  const hfToken = getHfToken();
  const baseMode = params.baseMode ?? 'studio';
  const fluxPrompt = buildFluxTryOnPromptV1({
    baseMode,
    items: params.items,
    preferences: params.preferences,
  });

  params.onProgress?.(1, 1, params.items.map((i) => i.name).slice(0, 2).join(' + '));

  const baseBlob = dataUrlToBlob(params.avatarDataUrl);
  const hfDims = baseMode === 'user' ? { width: 832, height: 1152 } : { width: 768, height: 1024 };
  const hasCfWorker = Boolean(getStudioCardWorkerConfig().url);

  const tryCloudflareFallback = async (quality: 'standard' | 'high'): Promise<HfTryOnResult | null> => {
    if (!hasCfWorker) return null;
    const cfPrompt = fluxPrompt.replace(/\bimage 1\b/gi, 'image 0');
    const cfResult = await generateCloudflareImageCard({
      prompt: cfPrompt,
      inputImageDataUrl: params.avatarDataUrl,
      quality,
      width: 768,
      height: 1024,
      outputMaxDimension: 1024,
      outputMaxBytes: 320_000,
      timeoutMs: 45_000,
    }).catch(() => null);

    if (!cfResult) return null;
    return {
      imageDataUrl: cfResult.dataUrl,
      byteSize: cfResult.byteSize,
      modelUsed: 'MAGiCORA Mirror (Cloudflare FLUX.2)',
    };
  };

  let fluxOutput: string | null = null;
  let lastFluxError: unknown = null;
  let triedCloudflare = false;

  // Step 1: Try Hugging Face FLUX.2-klein-9B when token is available (best free 9B face fidelity)
  if (hfToken) {
    try {
      fluxOutput = await runSinglePassWithFlux2(
        'black-forest-labs/FLUX.2-klein-9B',
        '/generate',
        baseBlob,
        fluxPrompt,
        hfToken,
        hfDims,
      );
    } catch (err) {
      logTryOnFailure('black-forest-labs/FLUX.2-klein-9B', baseMode, true, err);
      lastFluxError = err;
    }
  }

  // Step 2 (User Face Mode only): Prefer Cloudflare 9B high-quality fallback BEFORE degrading to 4B
  if (!fluxOutput && baseMode === 'user' && hasCfWorker) {
    triedCloudflare = true;
    const cf9b = await tryCloudflareFallback('high');
    if (cf9b) return cf9b;
  }

  // Step 3: Fall back to Hugging Face FLUX.2-klein-4B
  if (!fluxOutput) {
    try {
      fluxOutput = await runSinglePassWithFlux2(
        'black-forest-labs/FLUX.2-klein-4B',
        '/infer',
        baseBlob,
        fluxPrompt,
        hfToken,
        hfDims,
      );
    } catch (err) {
      logTryOnFailure('black-forest-labs/FLUX.2-klein-4B', baseMode, Boolean(hfToken), err);
      lastFluxError = err;
    }
  }

  if (fluxOutput) {
    const compressed = await compressDataUrl(fluxOutput, {
      maxDimension: 1024,
      maxBytes: 320_000,
    });
    return {
      imageDataUrl: compressed.dataUrl,
      byteSize: compressed.byteSize,
      modelUsed: 'MAGiCORA Mirror (FLUX.2)',
    };
  }

  // Step 4: Seamless queue-free Cloudflare Workers AI fallback if not already attempted
  if (!triedCloudflare && hasCfWorker) {
    const cfResult = await tryCloudflareFallback(baseMode === 'user' ? 'high' : 'standard');
    if (cfResult) return cfResult;
  }

  if (isQuotaOrBusyError(lastFluxError)) {
    const retryHint = extractCooldownHint(lastFluxError) ?? undefined;
    if (!retryHint && isDailyLimitError(lastFluxError)) {
      throw new HfTryOnError(
        'daily_limit',
        'Daily Magic Mirror limit reached. Your free quota resets automatically over the next 24 hours.',
      );
    }
    throw new HfTryOnError(
      'quota_busy',
      retryHint
        ? `Magic Mirror is busy right now. Try again in ${retryHint}.`
        : 'Magic Mirror is busy right now. Please wait a minute and tap Try Again.',
      retryHint,
    );
  }

  throw new HfTryOnError(
    'generation_failed',
    'Magic Mirror could not render this look right now. Please try again in a moment.',
  );
}
