import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  calculateProportionalSize,
  compressImageFile,
  estimateBase64ByteSize,
  validateImageFile,
} from '../imageCompression';

describe('imageCompression', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('scales large images proportionally without upscaling small images', () => {
    expect(calculateProportionalSize(3000, 4000, 900)).toEqual({ width: 675, height: 900 });
    expect(calculateProportionalSize(4000, 2000, 1000)).toEqual({ width: 1000, height: 500 });
    expect(calculateProportionalSize(400, 500, 900)).toEqual({ width: 400, height: 500 });
  });

  it('validates image MIME types and rejects non-images or empty files', () => {
    const pdf = new File(['abc'], 'doc.pdf', { type: 'application/pdf' });
    const empty = new File([], 'empty.jpg', { type: 'image/jpeg' });
    const jpg = new File(['abc'], 'shirt.jpg', { type: 'image/jpeg' });

    expect(validateImageFile(pdf)).toEqual({ valid: false, reason: 'type' });
    expect(validateImageFile(empty)).toEqual({ valid: false, reason: 'empty' });
    expect(validateImageFile(jpg)).toEqual({ valid: true });
  });

  it('estimates decoded binary size from base64 data URLs accurately', () => {
    const base64ThreeBytes = btoa('abc');
    expect(estimateBase64ByteSize(`data:image/jpeg;base64,${base64ThreeBytes}`)).toBe(3);

    const base64TenBytes = btoa('0123456789');
    expect(estimateBase64ByteSize(`data:image/webp;base64,${base64TenBytes}`)).toBe(10);
  });

  it('steps down quality iteratively until the compressed output fits under maxBytes', async () => {
    const drawImage = vi.fn();
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ({ drawImage })),
      toDataURL: vi.fn((mime: string, quality?: number) => {
        // Simulate large output at high quality and compact output at lower quality
        const payload = (quality ?? 0.8) > 0.65 ? 'A'.repeat(450_000) : 'A'.repeat(120_000);
        return `data:${mime};base64,${payload}`;
      }),
    };

    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') return fakeCanvas as unknown as HTMLCanvasElement;
      return origCreate(tag);
    });

    const originalImage = globalThis.Image;
    class MockImage {
      naturalWidth = 2400;
      naturalHeight = 3200;
      width = 2400;
      height = 3200;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_val: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', MockImage);

    const file = new File(['raw-bytes'], 'coat.jpg', { type: 'image/jpeg' });
    try {
      const result = await compressImageFile(file, { maxDimension: 900, maxBytes: 300_000 });
      expect(result.byteSize).toBeLessThanOrEqual(300_000);
      expect(result.width).toBe(675);
      expect(result.height).toBe(900);
      expect(result.dataUrl.startsWith('data:image/')).toBe(true);
    } finally {
      vi.stubGlobal('Image', originalImage);
    }
  });
});
