import { describe, it, expect } from 'vitest';
import {
  buildFallbackChain,
  parseDataUrlBase64,
  validateGroundedItemIds,
} from '../grounding';
import type { WardrobeItem } from '../../../types/domain';

const closet: WardrobeItem[] = [
  {
    id: 'w1',
    name: 'Beige Blouse',
    category: 'tops',
    color: 'Beige',
    styleTags: ['classic'],
    imageDataUrl: 'data:image/webp;base64,AAA',
    byteSize: 1000,
    isFavorite: false,
    createdAt: 1,
  },
  {
    id: 'w2',
    name: 'Burgundy Skirt',
    category: 'pants',
    color: 'Burgundy',
    styleTags: ['classic'],
    imageDataUrl: 'data:image/webp;base64,BBB',
    byteSize: 1000,
    isFavorite: true,
    createdAt: 2,
  },
];

describe('AI grounding & fallback utilities', () => {
  it('strips hallucinated IDs and deduplicates valid wardrobe IDs', () => {
    expect(validateGroundedItemIds(['w1', 'hallucinated-99', 'w2', 'w1'], closet)).toEqual([
      'w1',
      'w2',
    ]);
    expect(validateGroundedItemIds(['fake-only'], closet)).toEqual([]);
  });

  it('builds a deduplicated ordered fallback chain starting with primary model', () => {
    expect(
      buildFallbackChain('gemini-4-hydrogen', [
        'gemini-3.5-flash-lite',
        'gemini-3.1-flash-lite',
        'gemini-4-hydrogen',
      ]),
    ).toEqual(['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
  });

  it('extracts mimeType and raw base64 data cleanly from data URLs', () => {
    expect(parseDataUrlBase64('data:image/webp;base64,QUJDRA==')).toEqual({
      mimeType: 'image/webp',
      data: 'QUJDRA==',
    });
  });
});
