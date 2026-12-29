import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { WardrobeItem } from '../../../types/domain';

const createInteractionMock = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    interactions: {
      create: createInteractionMock,
    },
  })),
}));

import {
  describeClothingPiecesFromText,
  detectClosetPiecesFromPhoto,
  generateMagicMoodOutfits,
} from '../geminiClient';
import { setApiKey } from '../../settings/settingsStorage';

const sampleCloset: WardrobeItem[] = [
  {
    id: 'top-1',
    name: 'Cream Shirt',
    category: 'tops',
    color: 'Beige',
    styleTags: ['classic'],
    imageDataUrl: 'data:image/webp;base64,AAA',
    byteSize: 12000,
    isFavorite: false,
    createdAt: 1,
  },
  {
    id: 'pants-1',
    name: 'Burgundy Trousers',
    category: 'pants',
    color: 'Burgundy',
    styleTags: ['classic'],
    imageDataUrl: 'data:image/webp;base64,BBB',
    byteSize: 14000,
    isFavorite: true,
    createdAt: 2,
  },
];

describe('geminiClient resilience and grounding', () => {
  beforeEach(() => {
    localStorage.clear();
    createInteractionMock.mockReset();
    setApiKey('AIzaTestKey123');
  });

  it('retries transient 503 once on primary model before falling back to next model', async () => {
    createInteractionMock
      .mockRejectedValueOnce(Object.assign(new Error('503 Service Unavailable'), { status: 503 }))
      .mockRejectedValueOnce(Object.assign(new Error('503 Service Unavailable'), { status: 503 }))
      .mockResolvedValueOnce({
        output_text: JSON.stringify({
          outfits: [
            {
              name: 'Velvet Morning',
              itemIds: ['top-1', 'hallucinated-id', 'pants-1'],
              explanation: 'Warm cream and burgundy balance elegance.',
            },
          ],
        }),
      });

    const result = await generateMagicMoodOutfits({
      wardrobe: sampleCloset,
      mood: 'elegant',
      preferences: { favoriteColors: ['Burgundy'], preferredStyles: ['classic'], preferredFit: 'tailored' },
      memory: [],
      lang: 'en',
      retryDelayMs: 1,
    });

    expect(createInteractionMock).toHaveBeenCalledTimes(3);
    expect(result.modelUsed).toBe('gemini-3.1-flash-lite');
    expect(result.outfits).toHaveLength(1);
    expect(result.outfits[0].itemIds).toEqual(['top-1', 'pants-1']);
  });

  it('short-circuits immediately without retry or fallback on 400 and 403 errors', async () => {
    createInteractionMock.mockRejectedValue(
      Object.assign(new Error('400 Invalid schema argument Body: {"error":{"code":400}}'), { status: 400 }),
    );

    await expect(
      generateMagicMoodOutfits({
        wardrobe: sampleCloset,
        mood: 'confident',
        preferences: { favoriteColors: [], preferredStyles: [], preferredFit: 'balanced' },
        memory: [],
        lang: 'en',
        retryDelayMs: 1,
      }),
    ).rejects.toThrow(/Invalid/i);
    expect(createInteractionMock).toHaveBeenCalledTimes(1);

    createInteractionMock.mockReset();
    createInteractionMock.mockRejectedValue(
      Object.assign(new Error('403 Permission denied'), { status: 403 }),
    );

    await expect(
      generateMagicMoodOutfits({
        wardrobe: sampleCloset,
        mood: 'confident',
        preferences: { favoriteColors: [], preferredStyles: [], preferredFit: 'balanced' },
        memory: [],
        lang: 'en',
        retryDelayMs: 1,
      }),
    ).rejects.toThrow();
    expect(createInteractionMock).toHaveBeenCalledTimes(1);
  });

  it('clamps overlong AI outfit name and explanation to Firestore schema limits', async () => {
    createInteractionMock.mockResolvedValueOnce({
      output_text: JSON.stringify({
        outfits: [
          {
            name: 'A'.repeat(200),
            itemIds: ['top-1', 'pants-1'],
            explanation: 'B'.repeat(1200),
          },
        ],
      }),
    });

    const result = await generateMagicMoodOutfits({
      wardrobe: sampleCloset,
      mood: 'elegant',
      preferences: { favoriteColors: [], preferredStyles: [], preferredFit: 'balanced' },
      memory: [],
      lang: 'en',
      retryDelayMs: 1,
    });

    expect(result.outfits[0].name.length).toBeLessThanOrEqual(120);
    expect(result.outfits[0].explanation.length).toBeLessThanOrEqual(800);
  });

  it('fails immediately without fallback when API key returns 401 unauthorized', async () => {
    createInteractionMock.mockRejectedValue(
      Object.assign(new Error('401 API key invalid'), { status: 401 }),
    );

    await expect(
      generateMagicMoodOutfits({
        wardrobe: sampleCloset,
        mood: 'confident',
        preferences: { favoriteColors: [], preferredStyles: [], preferredFit: 'balanced' },
        memory: [],
        lang: 'en',
        retryDelayMs: 1,
      }),
    ).rejects.toThrow(/API key/i);

    expect(createInteractionMock).toHaveBeenCalledTimes(1);
  });

  it('detectClosetPiecesFromPhoto detects up to 15 pieces and supports user hints for missed pieces without generating images yet', async () => {
    const sixteen = Array.from({ length: 16 }, (_, i) => ({
      suggestedName: `Piece ${i + 1}`,
      category: 'tops',
      primaryColor: 'Beige',
      styleTags: ['classic'],
      visualDescription: `beige cotton top ${i + 1}`,
    }));
    createInteractionMock.mockResolvedValueOnce({
      output_text: JSON.stringify({ items: sixteen }),
    });

    const detected = await detectClosetPiecesFromPhoto(
      'data:image/jpeg;base64,CLOSET_PHOTO',
      'en',
      { hint: 'the beige cardigan on the left' },
    );

    expect(detected).toHaveLength(15);
    expect(detected[0]).toEqual({
      suggestedName: 'Piece 1',
      category: 'tops',
      primaryColor: 'Beige',
      styleTags: ['classic'],
      visualDescription: 'beige cotton top 1',
    });
    const callArg = createInteractionMock.mock.calls[0][0] as { input: Array<{ text?: string }> };
    expect(callArg.input[0].text).toContain('the beige cardigan on the left');
  });

  it('describeClothingPiecesFromText parses one or multiple user-typed clothing pieces into structured studio descriptions', async () => {
    createInteractionMock.mockResolvedValueOnce({
      output_text: JSON.stringify({
        items: [
          {
            suggestedName: 'Oversized White Tee',
            category: 'tops',
            primaryColor: 'White',
            styleTags: ['casual', 'minimal'],
            visualDescription: 'oversized white heavyweight cotton crewneck t-shirt with dropped shoulders',
          },
          {
            suggestedName: 'Black Straight Jeans',
            category: 'pants',
            primaryColor: 'Black',
            styleTags: ['casual'],
            visualDescription: 'washed black high-waisted straight-leg denim jeans with five pockets',
          },
        ],
      }),
    });

    const pieces = await describeClothingPiecesFromText(
      'oversized white tee and black straight jeans',
      'en',
    );
    expect(pieces).toHaveLength(2);
    expect(pieces[0].suggestedName).toBe('Oversized White Tee');
    expect(pieces[1].category).toBe('pants');
  });

  it('preserves rich 30-to-50-word visualDescription up to 400 chars and deduplicates styleTags', async () => {
    const richDesc =
      'Deep dusty rose relaxed-fit heavyweight brushed cotton crewneck sweatshirt with dropped shoulders, wide ribbed collar, ribbed cuffs, straight waist hem, soft matte fleece finish, subtle tonal double-needle seam stitching, and clean minimalist silhouette without logos, pockets, or graphic prints.';
    expect(richDesc.length).toBeGreaterThan(270);

    createInteractionMock.mockResolvedValueOnce({
      output_text: JSON.stringify({
        items: [
          {
            suggestedName: 'Dusty Rose Sweatshirt',
            category: 'tops',
            primaryColor: 'Dusty Rose',
            styleTags: ['casual', 'casual', 'minimal', 'chic', 'classic'],
            visualDescription: richDesc,
          },
        ],
      }),
    });

    const pieces = await describeClothingPiecesFromText('dusty rose sweatshirt', 'en');
    expect(pieces[0].visualDescription).toBe(richDesc);
    expect(pieces[0].styleTags).toEqual(['casual', 'minimal', 'chic']);
  });
});
