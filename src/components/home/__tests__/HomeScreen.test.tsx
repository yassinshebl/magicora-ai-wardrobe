import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { HomeScreen } from '../HomeScreen';
import { getTodayDateKey } from '../../../utils/weekSchedule';

const todayKey = getTodayDateKey();

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'u1', displayName: 'Yassin Shebl', email: 'yassin@example.com' },
    profile: {
      uid: 'u1',
      firstName: 'Yassin',
      lastName: 'Shebl',
      displayName: 'Yassin Shebl',
      email: 'yassin@example.com',
      language: 'en',
      onboardingCompleted: true,
      preferences: {
        favoriteColors: ['Burgundy'],
        preferredStyles: ['classic'],
        preferredFit: 'balanced',
      },
      updatedAt: 1,
    },
  }),
}));

let mockWeekSchedule = [
  {
    dayKey: todayKey,
    slots: [
      {
        id: 'slot-today',
        outfitName: 'Campus Fit',
        itemIds: ['top-1'],
        occasion: 'University',
      },
    ],
    updatedAt: 100,
  },
];

vi.mock('../../../context/WardrobeContext', () => ({
  useWardrobe: () => ({
    items: [
      {
        id: 'top-1',
        name: 'White Oversized Tee',
        category: 'tops',
        color: 'Pure White',
        styleTags: ['casual'],
        imageDataUrl: 'data:image/webp;base64,VE9QMQ==',
        byteSize: 20_000,
        isFavorite: false,
        createdAt: 1,
      },
    ],
    outfits: [],
    looks: [],
    weekSchedule: mockWeekSchedule,
    toggleOutfitFavorite: vi.fn(),
  }),
}));

describe('HomeScreen (v1.5B Clean Home with Today Planned Look)', () => {
  beforeEach(() => {
    localStorage.clear();
    mockWeekSchedule = [
      {
        dayKey: todayKey,
        slots: [
          {
            id: 'slot-today',
            outfitName: 'Campus Fit',
            itemIds: ['top-1'],
            occasion: 'University',
          },
        ],
        updatedAt: 100,
      },
    ];
  });

  it('greets by first name only, shows Today Planned Look from Week Schedule, and removes duplicate Next Step banner and 2x2 action grid', () => {
    const onNavigateTab = vi.fn();
    const onStartMood = vi.fn();
    const onTryOnOutfit = vi.fn();

    render(
      <LanguageProvider>
        <HomeScreen
          onNavigateTab={onNavigateTab}
          onStartMood={onStartMood}
          onTryOnOutfit={onTryOnOutfit}
        />
      </LanguageProvider>,
    );

    // First name only (not "Yassin Shebl")
    expect(screen.getByText(/Good day, Yassin$/i)).toBeInTheDocument();
    expect(screen.queryByText(/Yassin Shebl/i)).not.toBeInTheDocument();

    // No duplicate burgundy "NEXT STEP" banner or "Launch Magic Mood" CTA
    expect(screen.queryByText(/NEXT STEP/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Launch Magic Mood/i })).not.toBeInTheDocument();

    // Today's Planned Look card is shown with occasion + Try On action
    expect(screen.getByText(/Today's Planned Look/i)).toBeInTheDocument();
    expect(screen.getByText('Campus Fit')).toBeInTheDocument();
    expect(screen.getByText('University')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Try On/i }));
    expect(onTryOnOutfit).toHaveBeenCalledWith(['top-1'], undefined);

    // Single Magic Mood row still triggers mood flow
    fireEvent.click(screen.getByRole('button', { name: /^Confident$/i }));
    expect(onStartMood).toHaveBeenCalledWith('confident');

    // Exact section order: Hero -> Stats (Pieces/Outfits/Try-Ons) -> Magic Mood -> Today's Planned Look
    const heroEl = screen.getByText(/Good day, Yassin$/i);
    const statsEl = screen.getByText(/^Pieces$/i);
    const moodEl = screen.getByText(/How do you want to feel today\?/i);
    const plannedEl = screen.getByText(/Today's Planned Look/i);
    expect(heroEl.compareDocumentPosition(statsEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(statsEl.compareDocumentPosition(moodEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(moodEl.compareDocumentPosition(plannedEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows removedPiecesNote and a link to Week tab when all closet pieces in Today Planned Look were deleted', () => {
    mockWeekSchedule = [
      {
        dayKey: todayKey,
        slots: [
          {
            id: 'slot-deleted',
            outfitName: 'Old Deleted Fit',
            itemIds: ['deleted-item-1'],
            occasion: 'Work',
          },
        ],
        updatedAt: 200,
      },
    ];
    const onNavigateTab = vi.fn();

    render(
      <LanguageProvider>
        <HomeScreen
          onNavigateTab={onNavigateTab}
          onStartMood={vi.fn()}
          onTryOnOutfit={vi.fn()}
        />
      </LanguageProvider>,
    );

    expect(screen.getByText(/Some pieces were removed from your closet/i)).toBeInTheDocument();
    const updateBtn = screen.getByRole('button', { name: /Plan Look/i });
    fireEvent.click(updateBtn);
    expect(onNavigateTab).toHaveBeenCalledWith('week');
  });
});
