import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { WeekPlannerScreen } from '../WeekPlannerScreen';
import type { DayScheduleRecord, OutfitRecord, WardrobeItem } from '../../../types/domain';

const sampleItems: WardrobeItem[] = [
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
  {
    id: 'pants-1',
    name: 'Black Wide Leg Jeans',
    category: 'pants',
    color: 'Jet Black',
    styleTags: ['classic'],
    imageDataUrl: 'data:image/webp;base64,UEFOVFMx',
    byteSize: 22_000,
    isFavorite: false,
    createdAt: 2,
  },
  {
    id: 'gym-1',
    name: 'Grey Gym Hoodie',
    category: 'activewear',
    color: 'Light Grey',
    styleTags: ['sport-chic'],
    imageDataUrl: 'data:image/webp;base64,R1lNMQ==',
    byteSize: 24_000,
    isFavorite: false,
    createdAt: 3,
  },
];

const sampleOutfits: OutfitRecord[] = [
  {
    id: 'outfit-1',
    name: 'Clean Office Look',
    itemIds: ['top-1', 'pants-1'],
    source: 'manual',
    isFavorite: true,
    createdAt: 10,
  },
];

describe('WeekPlannerScreen (Real-Date Weekly Outfit Calendar)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('displays real dates for the week, navigates Prev/Next week, jumps by date picker, and preserves saved history', () => {
    const onChangeWeekStartDay = vi.fn().mockResolvedValue(undefined);
    // Anchor on Tue 2026-12-29 -> Sat week is 2026-12-26 .. 2027-01-01
    // Previous week Mon is 2026-12-21
    const schedule: DayScheduleRecord[] = [
      {
        dayKey: '2026-12-28',
        slots: [
          {
            id: 'slot-this-mon',
            outfitName: 'Clean Office Look',
            itemIds: ['top-1', 'pants-1'],
            outfitId: 'outfit-1',
            occasion: 'Work',
          },
        ],
        updatedAt: 100,
      },
      {
        dayKey: '2026-12-21',
        slots: [
          {
            id: 'slot-last-mon',
            outfitName: 'Last Week Fit',
            itemIds: ['gym-1'],
            occasion: 'Gym',
          },
        ],
        updatedAt: 90,
      },
    ];

    render(
      <LanguageProvider>
        <WeekPlannerScreen
          items={sampleItems}
          outfits={sampleOutfits}
          weekSchedule={schedule}
          weekStartDay="sat"
          initialDateKey="2026-12-29"
          onChangeWeekStartDay={onChangeWeekStartDay}
          onSaveDaySchedule={vi.fn()}
          onClearWeek={vi.fn()}
          onTryOnOutfit={vi.fn()}
        />
      </LanguageProvider>,
    );

    const dayHeadings = screen.getAllByTestId('week-day-title').map((el) => el.textContent);
    expect(dayHeadings[0]).toMatch(/Saturday/i);
    expect(screen.getByTestId('week-range-label').textContent).toBe('26/12/2026 - 01/01/2027');
    expect(screen.getByText('Clean Office Look')).toBeInTheDocument();
    expect(screen.queryByText('Last Week Fit')).not.toBeInTheDocument();

    // Navigate to Previous Week -> sees outfit history from Dec 21!
    fireEvent.click(screen.getByRole('button', { name: /Previous week/i }));
    expect(screen.getByText('Last Week Fit')).toBeInTheDocument();
    expect(screen.queryByText('Clean Office Look')).not.toBeInTheDocument();

    // Jump straight back using date picker
    fireEvent.change(screen.getByLabelText(/Jump to date/i), { target: { value: '2026-12-29' } });
    expect(screen.getByText('Clean Office Look')).toBeInTheDocument();

    // Change Week Starts On to Monday
    fireEvent.change(screen.getByLabelText(/Week starts on/i), { target: { value: 'mon' } });
    expect(onChangeWeekStartDay).toHaveBeenCalledWith('mon');
  });

  it('saves planned slots under exact YYYY-MM-DD date keys and copies last week in 1 tap', async () => {
    const onSaveDaySchedule = vi.fn().mockResolvedValue(undefined);
    const onTryOnOutfit = vi.fn();

    // Anchor on Tue 2026-12-29 -> Sat is 2026-12-26; previous Sat is 2026-12-19
    render(
      <LanguageProvider>
        <WeekPlannerScreen
          items={sampleItems}
          outfits={sampleOutfits}
          weekSchedule={[
            {
              dayKey: '2026-12-19',
              slots: [
                {
                  id: 'slot-prev-sat',
                  outfitName: 'Last Saturday Gym',
                  itemIds: ['gym-1'],
                  occasion: 'Gym',
                },
              ],
              updatedAt: 50,
            },
            {
              dayKey: '2026-12-28',
              slots: [
                {
                  id: 'slot-existing',
                  outfitName: 'Clean Office Look',
                  itemIds: ['top-1', 'pants-1'],
                  outfitId: 'outfit-1',
                  occasion: 'Work',
                },
              ],
              updatedAt: 100,
            },
          ]}
          weekStartDay="sat"
          initialDateKey="2026-12-29"
          onChangeWeekStartDay={vi.fn()}
          onSaveDaySchedule={onSaveDaySchedule}
          onClearWeek={vi.fn()}
          onTryOnOutfit={onTryOnOutfit}
        />
      </LanguageProvider>,
    );

    // Tap Try On on existing planned slot
    fireEvent.click(screen.getByRole('button', { name: /Try On/i }));
    expect(onTryOnOutfit).toHaveBeenCalledWith(['top-1', 'pants-1'], 'outfit-1');

    // Tap Copy Last Week -> copies 2026-12-19 (prev Sat) into 2026-12-26 (current Sat)!
    fireEvent.click(screen.getByRole('button', { name: /Copy Last Week/i }));
    await waitFor(() => {
      expect(onSaveDaySchedule).toHaveBeenCalledWith(
        '2026-12-26',
        [
          expect.objectContaining({
            outfitName: 'Last Saturday Gym',
            itemIds: ['gym-1'],
            occasion: 'Gym',
          }),
        ],
      );
    });
  });

  it('clears ONLY the 7 displayed date keys (preserving history), resets confirmClear when empty, and alerts on failure', async () => {
    const onClearWeek = vi.fn().mockRejectedValue(new Error('Network error'));
    const initialSchedule: DayScheduleRecord[] = [
      {
        dayKey: '2026-12-26',
        slots: [
          {
            id: 'slot-1',
            outfitName: 'Clean Office Look',
            itemIds: ['top-1'],
            occasion: 'Work',
          },
        ],
        updatedAt: 100,
      },
    ];

    const { rerender } = render(
      <LanguageProvider>
        <WeekPlannerScreen
          items={sampleItems}
          outfits={sampleOutfits}
          weekSchedule={initialSchedule}
          weekStartDay="sat"
          initialDateKey="2026-12-29"
          onChangeWeekStartDay={vi.fn()}
          onSaveDaySchedule={vi.fn()}
          onClearWeek={onClearWeek}
          onTryOnOutfit={vi.fn()}
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Clear This Week/i }));
    expect(screen.getByRole('button', { name: /Confirm Clear/i })).toBeInTheDocument();

    rerender(
      <LanguageProvider>
        <WeekPlannerScreen
          items={sampleItems}
          outfits={sampleOutfits}
          weekSchedule={[]}
          weekStartDay="sat"
          initialDateKey="2026-12-29"
          onChangeWeekStartDay={vi.fn()}
          onSaveDaySchedule={vi.fn()}
          onClearWeek={onClearWeek}
          onTryOnOutfit={vi.fn()}
        />
      </LanguageProvider>,
    );
    rerender(
      <LanguageProvider>
        <WeekPlannerScreen
          items={sampleItems}
          outfits={sampleOutfits}
          weekSchedule={initialSchedule}
          weekStartDay="sat"
          initialDateKey="2026-12-29"
          onChangeWeekStartDay={vi.fn()}
          onSaveDaySchedule={vi.fn()}
          onClearWeek={onClearWeek}
          onTryOnOutfit={vi.fn()}
        />
      </LanguageProvider>,
    );
    expect(screen.getByRole('button', { name: /^Clear This Week$/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Clear This Week$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Clear/i }));
    await waitFor(() => {
      expect(onClearWeek).toHaveBeenCalledWith([
        '2026-12-26',
        '2026-12-27',
        '2026-12-28',
        '2026-12-29',
        '2026-12-30',
        '2026-12-31',
        '2027-01-01',
      ]);
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });

  it('lets user schedule a saved or favorited Try-On Look onto an exact date even when Saved Outfits list is empty', async () => {
    const onSaveDaySchedule = vi.fn().mockResolvedValue(undefined);

    render(
      <LanguageProvider>
        <WeekPlannerScreen
          items={sampleItems}
          outfits={[]}
          looks={[
            {
              id: 'look-fav-1',
              itemIds: ['top-1', 'pants-1'],
              resultImageDataUrl: 'data:image/webp;base64,FAV_TRYON',
              byteSize: 75_000,
              modelUsed: 'MAGiCORA Mirror (FLUX.2)',
              isFavorite: true,
              createdAt: 500,
            },
          ]}
          weekSchedule={[]}
          weekStartDay="sat"
          initialDateKey="2026-12-29"
          onChangeWeekStartDay={vi.fn()}
          onSaveDaySchedule={onSaveDaySchedule}
          onClearWeek={vi.fn()}
          onTryOnOutfit={vi.fn()}
        />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getAllByRole('button', { name: /Plan Look/i })[0]);
    expect(screen.queryByText(/No saved outfits yet/i)).not.toBeInTheDocument();
    expect(screen.getByAltText(/Saved try-on look/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Work$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save to Day/i }));

    await waitFor(() => {
      expect(onSaveDaySchedule).toHaveBeenCalledWith('2026-12-26', [
        expect.objectContaining({
          occasion: 'Work',
          itemIds: ['top-1', 'pants-1'],
        }),
      ]);
    });
  });
});
