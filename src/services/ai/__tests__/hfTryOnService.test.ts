import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { WardrobeItem } from '../../../types/domain';

const predictMock = vi.fn();
const connectMock = vi.fn();

vi.mock('@gradio/client', () => ({
  Client: {
    connect: (...args: unknown[]) => connectMock(...args),
  },
}));

vi.mock('../../../utils/imageCompression', () => ({
  compressDataUrl: vi.fn(async (dataUrl: string) => ({
    dataUrl,
    mimeType: 'image/webp',
    byteSize: 95_000,
    width: 768,
    height: 1024,
  })),
}));

import {
  HfTryOnError,
  extractCooldownHint,
  generateHfVirtualTryOn,
} from '../hfTryOnService';
import { setRuntimeHfToken, setRuntimeStudioCardWorker } from '../../settings/settingsStorage';
import { createCategoryPlaceholder } from '../../../utils/categoryPlaceholder';

const topItem: WardrobeItem = {
  id: 'top-1',
  name: 'Sage Crewneck Sweatshirt',
  category: 'tops',
  color: 'Sage Olive',
  colorHex: '#6F7F5C',
  visualDescription:
    'relaxed-fit heavyweight brushed cotton crewneck sweatshirt in muted sage olive green with dropped shoulders, ribbed collar, and clean straight hem',
  styleTags: ['casual'],
  imageDataUrl: 'data:image/jpeg;base64,VE9Q',
  byteSize: 10_000,
  isFavorite: false,
  createdAt: 1,
};

const pantsItem: WardrobeItem = {
  id: 'pants-1',
  name: 'Black Wide Leg Jeans',
  category: 'pants',
  color: 'Jet Black',
  colorHex: '#1E1D1E',
  visualDescription:
    'high-waisted jet black wide-leg denim jeans with straight full-length legs, five pockets, and matte silver button closure',
  styleTags: ['classic'],
  imageDataUrl: 'data:image/jpeg;base64,UEFOVFM=',
  byteSize: 10_000,
  isFavorite: false,
  createdAt: 2,
};

const legacyGlassesItem: WardrobeItem = {
  id: 'acc-1',
  name: 'Black Optical Glasses',
  category: 'accessories',
  color: 'Black',
  styleTags: ['minimal'],
  imageDataUrl: createCategoryPlaceholder('accessories').dataUrl,
  byteSize: 800,
  isFavorite: false,
  createdAt: 3,
};

describe('hfTryOnService (v1.5A 1-Image Text-Only FLUX.2-klein)', () => {
  beforeEach(() => {
    setRuntimeHfToken(null);
    setRuntimeStudioCardWorker({ url: null, key: null });
    connectMock.mockReset();
    predictMock.mockReset();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        blob: async () => new Blob(['img-bytes'], { type: 'image/webp' }),
      })),
    );
  });

  it('sends ONLY 1 image (mannequin) + rich backend visualDescriptions in studio mode with zero garment image blobs', async () => {
    setRuntimeHfToken('hf_test_token_123');
    connectMock.mockResolvedValue({ predict: predictMock });
    predictMock.mockResolvedValueOnce({
      data: [{ url: 'https://black-forest-labs-flux-2-klein-9b.hf.space/file=out.webp' }, 42],
    });

    const result = await generateHfVirtualTryOn({
      avatarDataUrl: 'data:image/jpeg;base64,TUFOTkVRVUlO',
      items: [topItem, pantsItem, legacyGlassesItem],
      baseMode: 'studio',
      preferences: {
        favoriteColors: [],
        preferredStyles: ['classic'],
        preferredFit: 'balanced',
        gender: 'male',
      },
    });

    expect(connectMock).toHaveBeenCalledWith('black-forest-labs/FLUX.2-klein-9B', {
      token: 'hf_test_token_123',
      headers: {
        'X-HF-Authorization': 'Bearer hf_test_token_123',
      },
    });
    expect(predictMock).toHaveBeenCalledTimes(1);
    const [endpoint, payload] = predictMock.mock.calls[0] as [string, Record<string, unknown>];
    expect(endpoint).toBe('/generate');
    const inputImages = payload.input_images as Array<{ image: Blob; caption: null }>;
    // Strictly 1 base image (the mannequin), zero garment images!
    expect(inputImages).toHaveLength(1);
    expect(inputImages[0].image.type).toBe('image/jpeg');

    const prompt = String(payload.prompt);
    expect(prompt.toLowerCase()).toContain('mannequin');
    expect(prompt).toContain('brushed cotton crewneck sweatshirt');
    expect(prompt).toContain('#6F7F5C');
    expect(prompt).toContain('wide-leg denim jeans');
    // Legacy item without visualDescription falls back cleanly
    expect(prompt).toContain('Black Optical Glasses');
    expect(prompt).not.toContain('from image 2');
    expect(result.modelUsed).toBe('MAGiCORA Mirror (FLUX.2)');
  });

  it('sends ONLY 1 image (close-up face portrait) in user mode, falls back 9B -> 4B, and preserves strict facial likeness + body proportions', async () => {
    setRuntimeHfToken('hf_test_token_123');
    connectMock
      .mockResolvedValueOnce({
        predict: vi.fn().mockRejectedValueOnce(new Error('The requested GPU duration (190s) is larger than allowed')),
      })
      .mockResolvedValueOnce({ predict: predictMock });

    predictMock.mockResolvedValueOnce({
      data: [{ url: 'https://black-forest-labs-flux-2-klein-4b.hf.space/file=face-out.webp' }, 42],
    });

    const result = await generateHfVirtualTryOn({
      avatarDataUrl: 'data:image/jpeg;base64,RkFDRV9TRUxGSUU=',
      items: [topItem, pantsItem],
      baseMode: 'user',
      preferences: {
        favoriteColors: [],
        preferredStyles: ['modest'],
        preferredFit: 'balanced',
        gender: 'female',
        heightCm: 165,
        weightKg: 60,
        hijab: true,
      },
    });

    expect(connectMock).toHaveBeenNthCalledWith(1, 'black-forest-labs/FLUX.2-klein-9B', expect.any(Object));
    expect(connectMock).toHaveBeenNthCalledWith(2, 'black-forest-labs/FLUX.2-klein-4B', expect.any(Object));
    const [endpoint, payload] = predictMock.mock.calls[0] as [string, Record<string, unknown>];
    expect(endpoint).toBe('/infer');
    const inputImages = payload.input_images as Array<{ image: Blob; caption: null }>;
    expect(inputImages).toHaveLength(1);

    const prompt = String(payload.prompt).toLowerCase();
    expect(prompt).toContain('exact face');
    expect(prompt).toContain('165cm');
    expect(prompt).toContain('60kg');
    expect(prompt).toContain('hijab');
    expect(prompt).toContain('brushed cotton crewneck sweatshirt');
    expect(result.modelUsed).toBe('MAGiCORA Mirror (FLUX.2)');
  });

  it('never falls back to legacy 2D garment-warping Spaces (Leffa/OOTDiffusion) when FLUX.2 fails', async () => {
    connectMock.mockRejectedValue(new Error('FLUX.2-klein-4B temporarily unavailable'));

    await expect(
      generateHfVirtualTryOn({
        avatarDataUrl: 'data:image/jpeg;base64,QVZBVEFS',
        items: [topItem, pantsItem],
      }),
    ).rejects.toMatchObject({
      name: 'HfTryOnError',
      code: 'generation_failed',
    } satisfies Partial<HfTryOnError>);

    expect(connectMock).toHaveBeenCalledTimes(1);
    expect(connectMock).toHaveBeenCalledWith('black-forest-labs/FLUX.2-klein-4B', {});
  });

  it('maps ZeroGPU 0s left to daily_limit and cooldown timers to quota_busy', async () => {
    connectMock.mockRejectedValueOnce(
      new Error('You have exceeded your free ZeroGPU quota (95s requested vs. 0s left). Try again in 0:00:00.'),
    );
    await expect(
      generateHfVirtualTryOn({
        avatarDataUrl: 'data:image/jpeg;base64,QVZBVEFS',
        items: [topItem],
      }),
    ).rejects.toMatchObject({ code: 'daily_limit' });

    connectMock.mockRejectedValueOnce(
      new Error('You have exceeded your free ZeroGPU quota (95s requested vs. 0s left). Try again in 0:14:40.'),
    );
    await expect(
      generateHfVirtualTryOn({
        avatarDataUrl: 'data:image/jpeg;base64,QVZBVEFS',
        items: [topItem],
      }),
    ).rejects.toMatchObject({ code: 'quota_busy', retryHint: '15 min' });
  });

  it('throws no_clothing_garment error when zero items are selected and extracts cooldown hints accurately', async () => {
    await expect(
      generateHfVirtualTryOn({
        avatarDataUrl: 'data:image/jpeg;base64,QVZBVEFS',
        items: [],
      }),
    ).rejects.toMatchObject({ code: 'no_clothing_garment' });

    expect(extractCooldownHint(new Error('Retry in 0:14:40'))).toBe('15 min');
    expect(extractCooldownHint(new Error('Retry in 1:20:00'))).toBe('1h 20m');
    expect(extractCooldownHint(new Error('Try again in 0:00:00.'))).toBeNull();
  });

  it('falls back seamlessly to Cloudflare FLUX.2-klein-4B Worker when Hugging Face ZeroGPU hits daily limit or fails', async () => {
    setRuntimeStudioCardWorker({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: 'cf-key',
    });
    connectMock.mockRejectedValueOnce(
      new Error('You have exceeded your free ZeroGPU quota (95s requested vs. 0s left). Try again in 0:00:00.'),
    );

    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ image: 'Q0ZfVFJZT04=', mimeType: 'image/jpeg' }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateHfVirtualTryOn({
      avatarDataUrl: 'data:image/jpeg;base64,RkFDRV9TRUxGSUU=',
      items: [topItem, pantsItem],
      baseMode: 'user',
    });

    expect(result.modelUsed).toBe('MAGiCORA Mirror (Cloudflare FLUX.2)');
    expect(result.imageDataUrl).toBe('data:image/jpeg;base64,Q0ZfVFJZT04=');
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)) as {
      prompt: string;
      inputImage?: string;
      width?: number;
      height?: number;
      quality?: string;
    };
    expect(body.inputImage).toBe('data:image/jpeg;base64,RkFDRV9TRUxGSUU=');
    expect(body.width).toBe(768);
    expect(body.height).toBe(1024);
    expect(body.quality).toBe('high');
    expect(body.prompt.toLowerCase()).toContain('85mm');
    expect(body.prompt.toLowerCase()).toContain('skin texture');
  });

  it('uses higher 832x1152 portrait resolution, randomized seed, and prefers Cloudflare 9B high-quality fallback before HF 4B in user face mode', async () => {
    setRuntimeHfToken('hf_test_token_123');
    setRuntimeStudioCardWorker({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: 'cf-key',
    });

    // HF 9B succeeds first -> verify 832x1152 and randomize_seed: true
    connectMock.mockResolvedValueOnce({ predict: predictMock });
    predictMock.mockResolvedValueOnce({
      data: [{ url: 'https://black-forest-labs-flux-2-klein-9b.hf.space/file=sharp-face.webp' }, 77],
    });

    await generateHfVirtualTryOn({
      avatarDataUrl: 'data:image/jpeg;base64,RkFDRV9TRUxGSUU=',
      items: [topItem, pantsItem],
      baseMode: 'user',
    });

    const [, payload] = predictMock.mock.calls[0] as [string, Record<string, unknown>];
    expect(payload.width).toBe(832);
    expect(payload.height).toBe(1152);
    expect(payload.randomize_seed).toBe(true);

    // Now HF 9B fails -> user mode should prefer Cloudflare 9B (quality: 'high') BEFORE calling HF 4B
    connectMock.mockReset();
    connectMock.mockRejectedValueOnce(new Error('ZeroGPU quota busy'));
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ image: 'Q0ZfOUI=', mimeType: 'image/jpeg', model: 'flux-2-klein-9b' }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await generateHfVirtualTryOn({
      avatarDataUrl: 'data:image/jpeg;base64,RkFDRV9TRUxGSUU=',
      items: [topItem, pantsItem],
      baseMode: 'user',
    });

    expect(connectMock).toHaveBeenCalledTimes(1);
    expect(connectMock).toHaveBeenCalledWith('black-forest-labs/FLUX.2-klein-9B', expect.any(Object));
    expect(res.modelUsed).toBe('MAGiCORA Mirror (Cloudflare FLUX.2)');
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)) as { quality?: string };
    expect(sent.quality).toBe('high');
  });
});
