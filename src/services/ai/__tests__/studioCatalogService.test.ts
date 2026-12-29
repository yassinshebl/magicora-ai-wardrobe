import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../../utils/imageCompression', () => ({
  compressDataUrl: vi.fn(async (dataUrl: string) => ({
    dataUrl,
    mimeType: 'image/webp',
    byteSize: 72_000,
    width: 768,
    height: 768,
  })),
}));

import { compressDataUrl } from '../../../utils/imageCompression';
import { setRuntimeStudioCardWorker } from '../../settings/settingsStorage';
import { buildTextToClothingPromptV1 } from '../prompts/closetScan.v1';
import {
  buildCatalogFlatLayPrompt,
  generateCloudflareImageCard,
  generateStudioCatalogCard,
} from '../studioCatalogService';

describe('studioCatalogService', () => {
  beforeEach(() => {
    setRuntimeStudioCardWorker({ url: null, key: null });
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds a clean square flat-lay catalog prompt from visualDescription', () => {
    const prompt = buildCatalogFlatLayPrompt(
      'deep burgundy faux leather cropped biker jacket with silver zipper',
      'jackets',
    );
    expect(prompt.toLowerCase()).toContain('deep burgundy faux leather cropped biker jacket');
    expect(prompt.toLowerCase()).toContain('flat-lay');
    expect(prompt.toLowerCase()).toContain('pure white');
    expect(prompt.toLowerCase()).toContain('no mannequin');
  });

  it('returns null immediately without network calls when Worker URL is not configured', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const res = await generateStudioCatalogCard({
      visualDescription: 'white oversized cotton crewneck t-shirt',
      category: 'tops',
    });

    expect(res).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts prompt with X-Magicora-Key header, parses JSON base64 response, and compresses result', async () => {
    setRuntimeStudioCardWorker({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: 'secret-123',
    });

    const fetchMock = vi.fn(async () => ({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ image: 'QUJD', mimeType: 'image/jpeg' }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await generateStudioCatalogCard({
      visualDescription: 'black and grey plaid pleated midi skirt',
      category: 'skirts',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://magicora-studio-cards.example.workers.dev',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          'X-Magicora-Key': 'secret-123',
        }),
      }),
    );
    expect(res).toEqual({
      dataUrl: 'data:image/jpeg;base64,QUJD',
      byteSize: 72_000,
    });
  });

  it('supports raw binary image/jpeg responses from the Worker', async () => {
    setRuntimeStudioCardWorker({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: null,
    });

    const fetchMock = vi.fn(async () => ({
      ok: true,
      headers: new Headers({ 'content-type': 'image/jpeg' }),
      blob: async () => new Blob(['fake-jpg'], { type: 'image/jpeg' }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await generateStudioCatalogCard({
      visualDescription: 'beige linen wide-leg trousers',
      category: 'pants',
    });

    expect(res).not.toBeNull();
    expect(res?.dataUrl.startsWith('data:image/')).toBe(true);
    expect(res?.byteSize).toBe(72_000);
  });

  it('returns null cleanly on HTTP errors, bad payloads, or timeouts without throwing', async () => {
    setRuntimeStudioCardWorker({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: 'secret-123',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 401,
        headers: new Headers({ 'content-type': 'application/json' }),
      })),
    );

    await expect(
      generateStudioCatalogCard({
        visualDescription: 'white tee',
        category: 'tops',
      }),
    ).resolves.toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        });
      }),
    );

    await expect(
      generateStudioCatalogCard({
        visualDescription: 'white tee',
        category: 'tops',
        timeoutMs: 25,
      }),
    ).resolves.toBeNull();
  });

  it('logs a secret-free diagnostic warning on HTTP 401 without ever printing the worker key', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setRuntimeStudioCardWorker({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: 'super-secret-worker-key-xyz',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 401,
        headers: new Headers({ 'content-type': 'application/json' }),
      })),
    );

    await generateStudioCatalogCard({
      visualDescription: 'white tee',
      category: 'tops',
    });

    expect(warnSpy).toHaveBeenCalled();
    const loggedText = warnSpy.mock.calls.flat().map((v) => JSON.stringify(v)).join(' ');
    expect(loggedText).toContain('401');
    expect(loggedText).not.toContain('super-secret-worker-key-xyz');
  });

  it('enforces strictly upright 0-degree framing for pants and garments with even margins and avoids negative tilt tokens', () => {
    const prompt = buildCatalogFlatLayPrompt(
      'grey wide-leg tailored denim jeans with straight legs and five pockets',
      'pants',
      0,
      { color: 'Charcoal Grey', colorHex: '#4A4D52' },
    ).toLowerCase();

    expect(prompt).toContain('waistband horizontal');
    expect(prompt).toContain('vertical');
    expect(prompt).toContain('even white margin');
    expect(prompt).toContain('#4a4d52');
    expect(prompt).not.toContain('tilted');
    expect(prompt).not.toContain('slanted');
  });

  it('sends resized inputImage to the Cloudflare Worker when sourceImageDataUrl is provided for photo-to-studio-card extraction', async () => {
    setRuntimeStudioCardWorker({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: 'secret-123',
    });

    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ image: 'U1RVRElP', mimeType: 'image/jpeg' }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await generateStudioCatalogCard({
      visualDescription: 'white leather low-top basketball sneakers with perforated toe box',
      category: 'shoes',
      sourceImageDataUrl: 'data:image/jpeg;base64,UkVBTF9TSE9F',
    });

    expect(res).not.toBeNull();
    const sentBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)) as {
      prompt: string;
      inputImage?: string;
    };
    expect(sentBody.inputImage).toBe('data:image/jpeg;base64,UkVBTF9TSE9F');
    expect(sentBody.prompt.toLowerCase()).toContain('image 0');
  });

  it('uses eyewear-specific non-fabric rules with no strap or headband for glasses', () => {
    const prompt = buildCatalogFlatLayPrompt(
      'matte black slim rectangular optical glasses with clear lenses',
      'accessories',
      0,
      { color: 'Jet Black', colorHex: '#1E1D1E' },
    ).toLowerCase();

    expect(prompt).toContain('no strap');
    expect(prompt).toContain('no headband');
    expect(prompt).toContain('no cord');
    expect(prompt).not.toContain('fabric detail');
  });

  it('matches singular optical frame/spectacle eyewear and preserves full 380-char descriptions without truncating tail details', () => {
    const eyewearPrompt = buildCatalogFlatLayPrompt(
      'tortoiseshell slim optical frame with clear lenses',
      'accessories',
    ).toLowerCase();
    expect(eyewearPrompt).toContain('no strap');
    expect(eyewearPrompt).not.toContain('fabric detail');

    const longDesc =
      'relaxed oversized heavyweight brushed cotton crewneck sweatshirt with dropped shoulders, wide ribbed collar, ribbed cuffs, clean straight waist hem, double-needle seam stitching, soft matte fleece finish, subtle tonal topstitching along armholes, generous boxy drape through the torso, medium-weight all-season fleece interior, and minimalist pearl-stitch neckline trim detail';
    expect(longDesc.length).toBeGreaterThan(350);
    const garmentPrompt = buildCatalogFlatLayPrompt(longDesc, 'tops');
    expect(garmentPrompt).toContain('pearl-stitch neckline trim detail');
  });

  it('aborts and returns null without calling fetch when inputImageDataUrl fails resizing or is not a valid image data URL', async () => {
    setRuntimeStudioCardWorker({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: 'secret-123',
    });

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    // Case 1: compressDataUrl throws while preparing reference image
    vi.mocked(compressDataUrl).mockRejectedValueOnce(new Error('Canvas decode failed'));
    const failedResize = await generateCloudflareImageCard({
      prompt: 'Dress the person in image 0 in a white tee.',
      inputImageDataUrl: 'data:image/jpeg;base64,Q09SUlVQVA==',
    });
    expect(failedResize).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    // Case 2: non-image data URL passed as inputImageDataUrl
    const invalidInput = await generateCloudflareImageCard({
      prompt: 'Dress the person in image 0 in a white tee.',
      inputImageDataUrl: 'https://example.com/not-a-data-url.jpg',
    });
    expect(invalidInput).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps denim jeans uncreased and prevents fur/plush hallucinations on boots in both Gemini text prompt and Studio Card prompt', () => {
    const geminiPrompt = buildTextToClothingPromptV1(
      'black wide leg jeans and timberland beige boots',
      'en',
    ).toLowerCase();
    expect(geminiPrompt).toContain('jeans');
    expect(geminiPrompt).toContain('timberland');
    expect(geminiPrompt).toContain('fur');

    const jeansPrompt = buildCatalogFlatLayPrompt(
      'washed black wide-leg heavyweight denim jeans with five pockets and belt loops',
      'pants',
    ).toLowerCase();
    expect(jeansPrompt).toContain('uncreased');

    const bootsPrompt = buildCatalogFlatLayPrompt(
      'wheat beige nubuck leather Timberland 6-inch lace-up work boots with thick rubber lug sole',
      'shoes',
    ).toLowerCase();
    expect(bootsPrompt).toContain('no fur');
    expect(bootsPrompt).toContain('no plush');
    expect(bootsPrompt).toContain('no slipper');
  });

  it('attaches an exact solid-color swatch image reference (image 0 or image 1) whenever colorHex is set', async () => {
    setRuntimeStudioCardWorker({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: 'secret-123',
    });

    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ image: 'U1dBVENI', mimeType: 'image/jpeg' }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    // Case 1: Text-only / recolored piece with colorHex -> colorSwatchImage sent, prompt references image 0
    await generateStudioCatalogCard({
      visualDescription: 'oversized cotton crewneck sweatshirt with dropped shoulders',
      category: 'tops',
      color: 'Dusty Rose',
      colorHex: '#C99297',
    });

    const bodyTextOnly = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)) as {
      prompt: string;
      inputImage?: string;
      colorSwatchImage?: string;
    };
    expect(bodyTextOnly.inputImage).toBeUndefined();
    expect(bodyTextOnly.colorSwatchImage?.startsWith('data:image/png;base64,')).toBe(true);
    expect(bodyTextOnly.prompt.toLowerCase()).toContain('color sample shown in image 0');

    // Case 2: Source photo + colorHex -> both inputImage and colorSwatchImage sent, swatch is image 1
    await generateStudioCatalogCard({
      visualDescription: 'oversized cotton crewneck sweatshirt with dropped shoulders',
      category: 'tops',
      color: 'Dusty Rose',
      colorHex: '#C99297',
      sourceImageDataUrl: 'data:image/jpeg;base64,UEhPVE8=',
    });

    const bodyWithPhoto = JSON.parse(String(fetchMock.mock.calls[1][1]?.body)) as {
      prompt: string;
      inputImage?: string;
      colorSwatchImage?: string;
    };
    expect(bodyWithPhoto.inputImage).toBe('data:image/jpeg;base64,UEhPVE8=');
    expect(bodyWithPhoto.colorSwatchImage?.startsWith('data:image/png;base64,')).toBe(true);
    expect(bodyWithPhoto.prompt.toLowerCase()).toContain('image 0');
    expect(bodyWithPhoto.prompt.toLowerCase()).toContain('color sample shown in image 1');
  });
});
