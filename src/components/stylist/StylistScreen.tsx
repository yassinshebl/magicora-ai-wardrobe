import { useEffect, useState } from 'react';
import type {
  MagicMood,
  NewOutfitRecord,
  NewStyleMemoryEvent,
  StyleMemoryEvent,
  UserPreferences,
  WardrobeItem,
} from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { generateMagicMoodOutfits, recreateLookFromImage } from '../../services/ai/geminiClient';
import { ManualOutfitBuilder } from './ManualOutfitBuilder';
import { MagicMoodPanel } from './MagicMoodPanel';
import { RecreateLookPanel } from './RecreateLookPanel';

export type StylistSubMode = 'manual' | 'mood' | 'recreate';

interface StylistScreenProps {
  initialSubMode?: StylistSubMode;
  initialMood?: MagicMood;
  autoRunToken?: number;
  onConsumeAutoRunToken?: () => void;
  items: WardrobeItem[];
  preferences: UserPreferences;
  styleMemory: StyleMemoryEvent[];
  onSaveOutfit: (outfit: NewOutfitRecord) => Promise<void>;
  onRecordMemory: (event: NewStyleMemoryEvent) => Promise<void>;
  onSendToTryOn: (itemIds: string[], outfitName?: string) => void;
  generateMoodFn?: typeof generateMagicMoodOutfits;
  recreateFn?: typeof recreateLookFromImage;
}

export function StylistScreen({
  initialSubMode = 'manual',
  initialMood,
  autoRunToken,
  onConsumeAutoRunToken,
  items,
  preferences,
  styleMemory,
  onSaveOutfit,
  onRecordMemory,
  onSendToTryOn,
  generateMoodFn,
  recreateFn,
}: StylistScreenProps) {
  const { t } = useLanguage();
  const [subMode, setSubMode] = useState<StylistSubMode>(initialSubMode);

  useEffect(() => {
    setSubMode(initialSubMode);
  }, [initialSubMode]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-editorial text-3xl font-bold leading-tight" style={{ color: 'var(--color-burgundy-dark)' }}>
          {t('stylist.title')}
        </h1>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
          {t('stylist.subtitle')}
        </p>
      </div>

      {/* 3-Mode Segmented Control */}
      <div
        className="grid grid-cols-3 gap-1 rounded-xl p-1"
        style={{ backgroundColor: 'var(--color-beige)' }}
      >
        {(
          [
            { id: 'manual', label: t('stylist.tabManual') },
            { id: 'mood', label: t('stylist.tabMood') },
            { id: 'recreate', label: t('stylist.tabRecreate') },
          ] as const
        ).map((tab) => {
          const active = subMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubMode(tab.id)}
              className="min-h-[42px] rounded-lg text-xs font-semibold transition-all cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--color-burgundy)' : 'transparent',
                color: active ? '#FFFFFF' : 'var(--color-burgundy-dark)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {subMode === 'manual' && (
        <ManualOutfitBuilder
          items={items}
          onSaveOutfit={onSaveOutfit}
          onSendToTryOn={onSendToTryOn}
        />
      )}

      {subMode === 'mood' && (
        <MagicMoodPanel
          initialMood={initialMood}
          autoRunToken={autoRunToken}
          onConsumeAutoRunToken={onConsumeAutoRunToken}
          items={items}
          preferences={preferences}
          styleMemory={styleMemory}
          onSaveOutfit={onSaveOutfit}
          onRecordMemory={onRecordMemory}
          onSendToTryOn={onSendToTryOn}
          generateMoodFn={generateMoodFn}
        />
      )}

      {subMode === 'recreate' && (
        <RecreateLookPanel
          items={items}
          onSaveOutfit={onSaveOutfit}
          onSendToTryOn={onSendToTryOn}
          recreateFn={recreateFn}
        />
      )}
    </div>
  );
}
