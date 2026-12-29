import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { StylistScreen } from '../StylistScreen';
import { setApiKey } from '../../../services/settings/settingsStorage';
import type { WardrobeItem } from '../../../types/domain';

const sampleCloset: WardrobeItem[] = [
  {
    id: 'top-1',
    name: 'Ivory Blouse',
    category: 'tops',
    color: 'Ivory',
    styleTags: ['classic'],
    imageDataUrl: 'data:image/webp;base64,AAA',
    byteSize: 10000,
    isFavorite: false,
    createdAt: 1,
  },
  {
    id: 'pants-1',
    name: 'Burgundy Pants',
    category: 'pants',
    color: 'Burgundy',
    styleTags: ['classic'],
    imageDataUrl: 'data:image/webp;base64,BBB',
    byteSize: 10000,
    isFavorite: true,
    createdAt: 2,
  },
];

describe('StylistScreen', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('builds a manual outfit, saves it, and sends selected itemIds to Try-On', async () => {
    const onSaveOutfit = vi.fn().mockResolvedValue(undefined);
    const onSendToTryOn = vi.fn();

    render(
      <LanguageProvider>
        <StylistScreen
          items={sampleCloset}
          preferences={{ favoriteColors: ['Burgundy'], preferredStyles: ['classic'], preferredFit: 'balanced' }}
          styleMemory={[]}
          onSaveOutfit={onSaveOutfit}
          onRecordMemory={vi.fn()}
          onSendToTryOn={onSendToTryOn}
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByText('Ivory Blouse'));
    fireEvent.click(screen.getByText('Burgundy Pants'));
    fireEvent.click(screen.getByRole('button', { name: /Save Look/i }));

    await waitFor(() => {
      expect(onSaveOutfit).toHaveBeenCalledWith(
        expect.objectContaining({
          itemIds: ['top-1', 'pants-1'],
          source: 'manual',
        }),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Try This Look/i }));
    expect(onSendToTryOn).toHaveBeenCalledWith(['top-1', 'pants-1'], expect.any(String));
  });

  it('generates Magic Mood outfits with an in-flight lock and auto-saves as favorite when tapping Love it', async () => {
    setApiKey('AIzaMockKey');
    const onSaveOutfit = vi.fn().mockResolvedValue(undefined);
    const onRecordMemory = vi.fn().mockResolvedValue(undefined);
    const generateMoodMock = vi.fn().mockResolvedValue({
      modelUsed: 'gemini-3.5-flash-lite',
      outfits: [
        {
          name: 'Confident Silk',
          itemIds: ['top-1', 'pants-1'],
          explanation: 'Sharp contrast brings quiet confidence.',
        },
      ],
    });

    render(
      <LanguageProvider>
        <StylistScreen
          initialSubMode="mood"
          items={sampleCloset}
          preferences={{ favoriteColors: [], preferredStyles: [], preferredFit: 'balanced' }}
          styleMemory={[]}
          onSaveOutfit={onSaveOutfit}
          onRecordMemory={onRecordMemory}
          onSendToTryOn={vi.fn()}
          generateMoodFn={generateMoodMock}
        />
      </LanguageProvider>,
    );

    const genBtn = screen.getByRole('button', { name: /Generate 3 Looks/i });
    fireEvent.click(genBtn);
    fireEvent.click(genBtn); // Rapid double-click must not fire twice

    await waitFor(() => {
      expect(screen.getByText('Confident Silk')).toBeInTheDocument();
    });
    expect(generateMoodMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Love it/i }));
    await waitFor(() => {
      expect(onRecordMemory).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'love',
          itemIds: ['top-1', 'pants-1'],
        }),
      );
      expect(onSaveOutfit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Confident Silk',
          itemIds: ['top-1', 'pants-1'],
          isFavorite: true,
        }),
      );
    });
  });

  it('auto-runs Magic Mood exactly once when autoRunToken is passed from Home', async () => {
    setApiKey('AIzaMockKey');
    const onConsumeAutoRunToken = vi.fn();
    const generateMoodMock = vi.fn().mockResolvedValue({
      modelUsed: 'gemini-3.5-flash-lite',
      outfits: [
        {
          name: 'One-Tap Elegance',
          itemIds: ['top-1', 'pants-1'],
          explanation: 'Effortless look.',
        },
      ],
    });

    const { rerender } = render(
      <LanguageProvider>
        <StylistScreen
          initialSubMode="mood"
          initialMood="elegant"
          autoRunToken={42}
          onConsumeAutoRunToken={onConsumeAutoRunToken}
          items={sampleCloset}
          preferences={{ favoriteColors: [], preferredStyles: [], preferredFit: 'balanced' }}
          styleMemory={[]}
          onSaveOutfit={vi.fn()}
          onRecordMemory={vi.fn()}
          onSendToTryOn={vi.fn()}
          generateMoodFn={generateMoodMock}
        />
      </LanguageProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('One-Tap Elegance')).toBeInTheDocument();
    });
    expect(generateMoodMock).toHaveBeenCalledTimes(1);
    expect(onConsumeAutoRunToken).toHaveBeenCalledTimes(1);

    // Same token re-render must not trigger a duplicate call
    rerender(
      <LanguageProvider>
        <StylistScreen
          initialSubMode="mood"
          initialMood="elegant"
          autoRunToken={42}
          items={sampleCloset}
          preferences={{ favoriteColors: [], preferredStyles: [], preferredFit: 'balanced' }}
          styleMemory={[]}
          onSaveOutfit={vi.fn()}
          onRecordMemory={vi.fn()}
          onSendToTryOn={vi.fn()}
          generateMoodFn={generateMoodMock}
        />
      </LanguageProvider>,
    );

    expect(generateMoodMock).toHaveBeenCalledTimes(1);
  });
});
