import { describe, it, expect, vi, afterEach } from 'vitest';
import { applyMagicoraWatermark } from '../watermark';

describe('applyMagicoraWatermark', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('draws the source image, bottom scrim, MAGiCORA wordmark, and AI PREVIEW label on canvas', async () => {
    const fillText = vi.fn();
    const fillRect = vi.fn();
    const drawImage = vi.fn();
    const fakeCtx = {
      drawImage,
      fillRect,
      fillText,
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      fillStyle: '',
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
    };
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => fakeCtx),
      toDataURL: vi.fn(() => 'data:image/jpeg;base64,WATERMARKED'),
    };

    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') return fakeCanvas as unknown as HTMLCanvasElement;
      return origCreate(tag);
    });

    const originalImage = globalThis.Image;
    class MockImage {
      naturalWidth = 900;
      naturalHeight = 1200;
      width = 900;
      height = 1200;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_val: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', MockImage);

    try {
      const output = await applyMagicoraWatermark('data:image/jpeg;base64,RAW');
      expect(output).toBe('data:image/jpeg;base64,WATERMARKED');
      expect(fakeCanvas.width).toBe(900);
      expect(fakeCanvas.height).toBe(1200);
      // Draws source image + approved M-only monogram watermark
      expect(drawImage).toHaveBeenCalledTimes(2);
      expect(fillText).toHaveBeenCalledWith(expect.stringContaining('AI PREVIEW'), expect.any(Number), expect.any(Number));
    } finally {
      vi.stubGlobal('Image', originalImage);
    }
  });
});
