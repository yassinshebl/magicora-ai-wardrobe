import { describe, it, expect } from 'vitest';
import { CLOTHING_CATEGORIES } from '../../types/domain';
import {
  createCategoryPlaceholder,
  isCategoryPlaceholderDataUrl,
} from '../categoryPlaceholder';

describe('categoryPlaceholder', () => {
  it('generates a valid lightweight Firestore-safe SVG data URL for every clothing category', () => {
    for (const category of CLOTHING_CATEGORIES) {
      const placeholder = createCategoryPlaceholder(category);
      expect(placeholder.dataUrl.startsWith('data:image/svg+xml;base64,')).toBe(true);
      expect(placeholder.byteSize).toBeGreaterThan(0);
      expect(placeholder.byteSize).toBeLessThan(10_000);
      expect(isCategoryPlaceholderDataUrl(placeholder.dataUrl)).toBe(true);
    }
  });

  it('returns false for real generated WebP/JPEG wardrobe images', () => {
    expect(isCategoryPlaceholderDataUrl('data:image/webp;base64,UklGRh4AAABXRUJQ')).toBe(false);
    expect(isCategoryPlaceholderDataUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==')).toBe(false);
    expect(isCategoryPlaceholderDataUrl('')).toBe(false);
  });
});
