import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import {
  MAGIC_MOODS,
  STYLE_TAGS,
  type MagicMood,
  type NewOutfitRecord,
  type NewStyleMemoryEvent,
  type StyleMemoryEvent,
  type UserPreferences,
  type WardrobeItem,
} from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import { getApiKey } from '../../services/settings/settingsStorage';
import {
  generateMagicMoodOutfits,
  type GeneratedOutfitSuggestion,
  type MagicMoodResult,
} from '../../services/ai/geminiClient';
import { OutfitCompositionCard } from './OutfitCompositionCard';
import { ItemSwapSheet } from './ItemSwapSheet';

interface MagicMoodPanelProps {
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
}

export function MagicMoodPanel({
  initialMood,
  autoRunToken,
  onConsumeAutoRunToken,
  items,
  preferences,
  styleMemory,
  onSaveOutfit,
  onRecordMemory,
  onSendToTryOn,
  generateMoodFn = generateMagicMoodOutfits,
}: MagicMoodPanelProps) {
  const { lang, t } = useLanguage();
  const inFlightRef = useRef(false);
  const lastAutoRunTokenRef = useRef<number | undefined>(undefined);

  const [mood, setMood] = useState<MagicMood>(initialMood ?? 'confident');
  const [style, setStyle] = useState<string>('');
  const [occasion, setOccasion] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState<0 | 1 | 2>(0);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<GeneratedOutfitSuggestion[]>([]);
  const [savedIndexes, setSavedIndexes] = useState<Record<number, boolean>>({});
  const [savingIndexes, setSavingIndexes] = useState<Record<number, boolean>>({});
  const [feedbackByIndex, setFeedbackByIndex] = useState<Record<number, 'love' | 'dislike'>>({});
  const [swapContext, setSwapContext] = useState<{ outfitIndex: number; item: WardrobeItem } | null>(
    null,
  );

  const hasApiKey = Boolean(getApiKey());

  const handleGenerate = useCallback(
    async (moodOverride?: MagicMood) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setLoading(true);
      setLoadingStage(0);
      setError(null);
      setSavedIndexes({});
      setFeedbackByIndex({});

      const stageTimer1 = window.setTimeout(() => setLoadingStage(1), 900);
      const stageTimer2 = window.setTimeout(() => setLoadingStage(2), 2100);

      try {
        const response: MagicMoodResult = await generateMoodFn({
          wardrobe: items,
          mood: moodOverride ?? mood,
          style: style || undefined,
          occasion: occasion.trim() || undefined,
          preferences,
          memory: styleMemory,
          lang,
        });
        setResults(response.outfits);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('common.errorGeneric'));
      } finally {
        window.clearTimeout(stageTimer1);
        window.clearTimeout(stageTimer2);
        inFlightRef.current = false;
        setLoading(false);
      }
    },
    [generateMoodFn, items, lang, mood, occasion, preferences, style, styleMemory, t],
  );

  useEffect(() => {
    if (initialMood) {
      setMood(initialMood);
    }
  }, [initialMood]);

  // 1-tap auto-run when arriving from a Home Mood chip (consumed once so tab switches never double-fire)
  useEffect(() => {
    if (autoRunToken === undefined) return;
    if (lastAutoRunTokenRef.current === autoRunToken) return;
    if (items.length < 2 || !hasApiKey) return;

    lastAutoRunTokenRef.current = autoRunToken;
    onConsumeAutoRunToken?.();
    const targetMood = initialMood ?? mood;
    setMood(targetMood);
    void handleGenerate(targetMood);
  }, [autoRunToken, handleGenerate, hasApiKey, initialMood, items.length, mood, onConsumeAutoRunToken]);

  const loadingStageCopy =
    loadingStage === 0
      ? t('stylist.stageReading')
      : loadingStage === 1
        ? t('stylist.stageDna')
        : t('stylist.stageCurating');

  if (items.length < 2) {
    return (
      <div className="editorial-card p-6 text-center">
        <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
          {t('stylist.needItems')}
        </p>
      </div>
    );
  }

  if (!hasApiKey) {
    return (
      <div className="editorial-card p-6 text-center space-y-2">
        <Sparkles size={24} className="mx-auto" style={{ color: 'var(--color-burgundy)' }} />
        <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
          {t('stylist.needApiKey')}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="editorial-card p-4 space-y-3.5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-gold)' }}>
            {t('stylist.moodSelectLabel')}
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {MAGIC_MOODS.map((m) => {
              const active = mood === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMood(m)}
                  className="min-h-[52px] rounded-xl border px-3 py-2 text-start transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--color-burgundy)' : 'var(--color-ivory)',
                    borderColor: active ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                    color: active ? '#FFFFFF' : 'var(--color-burgundy-dark)',
                  }}
                >
                  <span className="block text-xs font-bold">{t(`mood.${m}` as TranslationKey)}</span>
                  <span
                    className="block mt-0.5 text-[10px] leading-tight"
                    style={{ color: active ? 'rgba(249,245,240,0.82)' : 'var(--text-muted)' }}
                  >
                    {t(`mood.${m}Desc` as TranslationKey)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            {t('stylist.styleOptional')}
          </p>
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {STYLE_TAGS.map((tag) => {
              const active = style === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setStyle((prev) => (prev === tag ? '' : tag))}
                  className="shrink-0 rounded-full border px-3 py-1 text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--color-burgundy-soft)' : 'var(--color-card)',
                    borderColor: active ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                    color: active ? 'var(--color-burgundy)' : 'var(--text-secondary)',
                  }}
                >
                  {t(`style.${tag}` as TranslationKey)}
                </button>
              );
            })}
          </div>
        </div>

        <input
          type="text"
          value={occasion}
          onChange={(e) => setOccasion(e.target.value)}
          placeholder={t('stylist.occasionPlaceholder')}
          className="w-full min-h-[44px] rounded-lg border px-3 text-sm"
          style={{
            backgroundColor: 'var(--color-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleGenerate()}
          className="btn-magic w-full"
        >
          {results.length > 0 ? <RefreshCw size={16} /> : <Sparkles size={16} />}
          <span>
            {loading
              ? loadingStageCopy
              : results.length > 0
                ? t('stylist.actionRegenerate')
                : t('stylist.generateMood')}
          </span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl px-4 py-3 text-xs font-medium"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-error) 12%, white)',
            color: 'var(--color-error)',
          }}
        >
          {error}
        </div>
      )}

      <div className="space-y-4">
        {results.map((suggestion, idx) => {
          const resolvedItems = suggestion.itemIds
            .map((id) => items.find((i) => i.id === id))
            .filter((i): i is WardrobeItem => Boolean(i));
          if (resolvedItems.length === 0) return null;

          return (
            <OutfitCompositionCard
              key={`${suggestion.name}-${idx}`}
              title={suggestion.name}
              explanation={suggestion.explanation}
              items={resolvedItems}
              saved={Boolean(savedIndexes[idx])}
              feedbackState={feedbackByIndex[idx] ?? null}
              onSwapItem={(item) => setSwapContext({ outfitIndex: idx, item })}
              onRemoveItem={(itemId) => {
                setResults((prev) =>
                  prev.map((entry, i) =>
                    i === idx
                      ? { ...entry, itemIds: entry.itemIds.filter((id) => id !== itemId) }
                      : entry,
                  ),
                );
              }}
              onLove={async () => {
                setFeedbackByIndex((prev) => ({ ...prev, [idx]: 'love' }));
                void onRecordMemory({
                  action: 'love',
                  itemIds: suggestion.itemIds,
                  mood,
                  style: style || undefined,
                });
                if (!savedIndexes[idx] && !savingIndexes[idx]) {
                  setSavingIndexes((prev) => ({ ...prev, [idx]: true }));
                  try {
                    await onSaveOutfit({
                      name: suggestion.name.slice(0, 120),
                      itemIds: suggestion.itemIds.slice(0, 15),
                      source: 'magic-mood',
                      mood,
                      style: style || undefined,
                      occasion: occasion.trim().slice(0, 120) || undefined,
                      explanation: suggestion.explanation.slice(0, 800),
                      isFavorite: true,
                    });
                    setSavedIndexes((prev) => ({ ...prev, [idx]: true }));
                  } catch (err) {
                    setError(err instanceof Error ? err.message : t('common.errorGeneric'));
                  } finally {
                    setSavingIndexes((prev) => ({ ...prev, [idx]: false }));
                  }
                }
              }}
              onDislike={() => {
                setFeedbackByIndex((prev) => ({ ...prev, [idx]: 'dislike' }));
                void onRecordMemory({
                  action: 'dislike',
                  itemIds: suggestion.itemIds,
                  mood,
                  style: style || undefined,
                });
              }}
              onSave={async () => {
                if (savedIndexes[idx] || savingIndexes[idx]) return;
                setSavingIndexes((prev) => ({ ...prev, [idx]: true }));
                try {
                  await onSaveOutfit({
                    name: suggestion.name.slice(0, 120),
                    itemIds: suggestion.itemIds.slice(0, 15),
                    source: 'magic-mood',
                    mood,
                    style: style || undefined,
                    occasion: occasion.trim().slice(0, 120) || undefined,
                    explanation: suggestion.explanation.slice(0, 800),
                    isFavorite: false,
                  });
                  setSavedIndexes((prev) => ({ ...prev, [idx]: true }));
                  void onRecordMemory({
                    action: 'save',
                    itemIds: suggestion.itemIds.slice(0, 15),
                    mood,
                    style: style || undefined,
                  });
                } catch (err) {
                  setError(err instanceof Error ? err.message : t('common.errorGeneric'));
                } finally {
                  setSavingIndexes((prev) => ({ ...prev, [idx]: false }));
                }
              }}
              onTryOn={() => onSendToTryOn(suggestion.itemIds, suggestion.name)}
            />
          );
        })}
      </div>

      <ItemSwapSheet
        targetItem={swapContext?.item ?? null}
        candidates={items}
        onClose={() => setSwapContext(null)}
        onSelectReplacement={(replacement) => {
          if (!swapContext) return;
          setResults((prev) =>
            prev.map((entry, i) =>
              i === swapContext.outfitIndex
                ? {
                    ...entry,
                    itemIds: entry.itemIds.map((id) =>
                      id === swapContext.item.id ? replacement.id : id,
                    ),
                  }
                : entry,
            ),
          );
          void onRecordMemory({
            action: 'swap',
            itemIds: [replacement.id],
            mood,
            note: `Swapped ${swapContext.item.name} for ${replacement.name}`,
          });
        }}
      />
    </div>
  );
}
