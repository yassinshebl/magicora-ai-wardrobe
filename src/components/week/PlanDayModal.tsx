import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Heart, X } from 'lucide-react';
import type {
  OutfitRecord,
  PlannedOutfitSlot,
  ScheduleDateKey,
  TryOnLook,
  WardrobeItem,
} from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import { OCCASION_PRESETS } from '../../utils/weekSchedule';

interface PlanDayModalProps {
  dayKey: ScheduleDateKey | null;
  dayLabel?: string;
  items: WardrobeItem[];
  outfits: OutfitRecord[];
  looks?: TryOnLook[];
  onClose: () => void;
  onAddSlot: (dayKey: ScheduleDateKey, slot: PlannedOutfitSlot) => Promise<void>;
}

interface SavedChoice {
  key: string;
  kind: 'outfit' | 'look';
  name: string;
  itemIds: string[];
  resolvedItems: WardrobeItem[];
  outfitId?: string;
  previewImageUrl?: string;
  isFavorite: boolean;
  createdAt: number;
}

export function PlanDayModal({
  dayKey,
  dayLabel: dayLabelOverride,
  items,
  outfits,
  looks = [],
  onClose,
  onAddSlot,
}: PlanDayModalProps) {
  const { t } = useLanguage();
  const mountedRef = useRef(true);

  const savedChoices = useMemo<SavedChoice[]>(() => {
    const entries: SavedChoice[] = [];

    for (const look of looks) {
      const resolved = look.itemIds
        .map((id) => items.find((it) => it.id === id))
        .filter((it): it is WardrobeItem => Boolean(it));
      if (resolved.length === 0) continue;

      const linkedOutfit = look.outfitId ? outfits.find((o) => o.id === look.outfitId) : undefined;
      const autoName =
        linkedOutfit?.name ||
        resolved
          .slice(0, 2)
          .map((it) => it.name)
          .join(' + ');

      entries.push({
        key: `look:${look.id}`,
        kind: 'look',
        name: autoName.slice(0, 120),
        itemIds: resolved.map((it) => it.id),
        resolvedItems: resolved,
        outfitId: linkedOutfit?.id,
        previewImageUrl: look.resultImageDataUrl,
        isFavorite: look.isFavorite,
        createdAt: look.createdAt,
      });
    }

    for (const outfit of outfits) {
      const resolved = outfit.itemIds
        .map((id) => items.find((it) => it.id === id))
        .filter((it): it is WardrobeItem => Boolean(it));
      if (resolved.length === 0) continue;

      entries.push({
        key: `outfit:${outfit.id}`,
        kind: 'outfit',
        name: outfit.name.slice(0, 120),
        itemIds: resolved.map((it) => it.id),
        resolvedItems: resolved,
        outfitId: outfit.id,
        isFavorite: outfit.isFavorite,
        createdAt: outfit.createdAt,
      });
    }

    return entries.sort((a, b) => {
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
  }, [items, looks, outfits]);

  const savedChoicesRef = useRef(savedChoices);
  savedChoicesRef.current = savedChoices;

  const [sourceTab, setSourceTab] = useState<'outfits' | 'closet'>(
    savedChoices.length > 0 ? 'outfits' : 'closet',
  );
  const [occasion, setOccasion] = useState('');
  const [selectedChoiceKey, setSelectedChoiceKey] = useState<string | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [customLookName, setCustomLookName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Reset form fields ONLY when opening a day (not when background lists refresh)
  useEffect(() => {
    if (!dayKey) return;
    const initialChoices = savedChoicesRef.current;
    setSourceTab(initialChoices.length > 0 ? 'outfits' : 'closet');
    setOccasion('');
    setSelectedChoiceKey(initialChoices[0]?.key ?? null);
    setSelectedItemIds([]);
    setCustomLookName('');
    setSaving(false);
    setError(null);
  }, [dayKey]);

  if (!dayKey) return null;

  const dayLabel = dayLabelOverride || t(`day.${dayKey}` as TranslationKey) || dayKey;

  const toggleItem = (id: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 15
          ? [...prev, id]
          : prev,
    );
  };

  const chosenSaved = savedChoices.find((c) => c.key === selectedChoiceKey) ?? null;
  const canSave =
    !saving &&
    (sourceTab === 'outfits'
      ? Boolean(chosenSaved && chosenSaved.itemIds.length > 0)
      : selectedItemIds.length > 0);

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      const cleanOccasion = occasion.trim().slice(0, 40);
      const slotId = `slot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      let slot: PlannedOutfitSlot;

      if (sourceTab === 'outfits' && chosenSaved) {
        slot = {
          id: slotId,
          outfitName: chosenSaved.name.slice(0, 120),
          itemIds: chosenSaved.itemIds.slice(0, 15),
          ...(chosenSaved.outfitId ? { outfitId: chosenSaved.outfitId } : {}),
          ...(cleanOccasion ? { occasion: cleanOccasion } : {}),
        };
      } else {
        const firstSelectedName = items.find((i) => i.id === selectedItemIds[0])?.name ?? dayLabel;
        const autoName = cleanOccasion
          ? `${cleanOccasion} Look`
          : `${firstSelectedName} Look`;
        slot = {
          id: slotId,
          outfitName: (customLookName.trim() || autoName).slice(0, 120),
          itemIds: selectedItemIds.slice(0, 15),
          ...(cleanOccasion ? { occasion: cleanOccasion } : {}),
        };
      }

      await onAddSlot(dayKey, slot);
      if (mountedRef.current) {
        onClose();
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : t('common.errorGeneric'));
      }
    } finally {
      if (mountedRef.current) {
        setSaving(false);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('week.modalTitle', { day: dayLabel })}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-xs"
    >
      <div className="editorial-card max-h-[90vh] w-full max-w-md overflow-y-auto rounded-b-none sm:rounded-b-[16px] p-5 animate-fade-in">
        <div
          className="flex items-center justify-between border-b pb-3"
          style={{ borderColor: 'var(--border-soft)' }}
        >
          <h2 className="font-editorial text-2xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
            {t('week.modalTitle', { day: dayLabel })}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg px-3 py-2 text-xs font-medium"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-error) 12%, white)',
                color: 'var(--color-error)',
              }}
            >
              {error}
            </div>
          )}

          {/* Occasion quick pills + custom input */}
          <div className="space-y-2">
            <p className="text-xs font-semibold" style={{ color: 'var(--color-burgundy-dark)' }}>
              {t('week.occasionLabel')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {OCCASION_PRESETS.map((preset) => {
                const label = t(`occasion.${preset}` as TranslationKey);
                const active = occasion.trim().toLowerCase() === label.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setOccasion(active ? '' : label)}
                    className="min-h-[34px] rounded-full border px-3 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--color-burgundy)' : 'var(--color-ivory)',
                      borderColor: active ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                      color: active ? '#FFFFFF' : 'var(--color-burgundy-dark)',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              maxLength={40}
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              placeholder={t('week.occasionPlaceholder')}
              className="w-full min-h-[42px] rounded-lg border px-3 text-xs"
              style={{
                backgroundColor: 'var(--color-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          {/* Source Switcher: Saved Outfits & Looks vs Pick from Closet */}
          <div
            className="grid grid-cols-2 gap-1 rounded-xl p-1"
            style={{ backgroundColor: 'var(--color-beige)' }}
          >
            <button
              type="button"
              onClick={() => setSourceTab('outfits')}
              className="min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: sourceTab === 'outfits' ? 'var(--color-burgundy)' : 'transparent',
                color: sourceTab === 'outfits' ? '#FFFFFF' : 'var(--color-burgundy-dark)',
              }}
            >
              {t('week.tabSavedOutfits')}
            </button>
            <button
              type="button"
              onClick={() => setSourceTab('closet')}
              className="min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: sourceTab === 'closet' ? 'var(--color-burgundy)' : 'transparent',
                color: sourceTab === 'closet' ? '#FFFFFF' : 'var(--color-burgundy-dark)',
              }}
            >
              {t('week.tabCloset')}
            </button>
          </div>

          {sourceTab === 'outfits' ? (
            savedChoices.length === 0 ? (
              <p className="rounded-xl p-4 text-center text-xs" style={{ backgroundColor: 'var(--color-ivory)', color: 'var(--text-secondary)' }}>
                {t('week.noSavedOutfits')}
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {savedChoices.map((choice) => {
                  const selected = selectedChoiceKey === choice.key;
                  return (
                    <button
                      key={choice.key}
                      type="button"
                      onClick={() => setSelectedChoiceKey(choice.key)}
                      className="w-full flex items-center justify-between gap-2.5 rounded-xl border-2 p-2.5 text-start cursor-pointer"
                      style={{
                        backgroundColor: selected ? 'var(--color-burgundy-soft)' : 'var(--color-ivory)',
                        borderColor: selected ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                      }}
                    >
                      {choice.previewImageUrl && (
                        <div className="h-14 w-11 shrink-0 overflow-hidden rounded-lg border bg-white" style={{ borderColor: 'var(--border-soft)' }}>
                          <img
                            src={choice.previewImageUrl}
                            alt="Saved try-on look"
                            className="h-full w-full object-contain"
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-xs font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
                            {choice.name}
                          </p>
                          {choice.isFavorite && (
                            <Heart
                              size={12}
                              fill="currentColor"
                              className="shrink-0"
                              style={{ color: 'var(--color-burgundy)' }}
                            />
                          )}
                        </div>
                        <div className="mt-1.5 flex gap-1.5">
                          {choice.resolvedItems.slice(0, 4).map((it) => (
                            <img
                              key={it.id}
                              src={it.imageDataUrl}
                              alt={it.name}
                              className="h-9 w-9 rounded-md object-contain p-0.5"
                              style={{ backgroundColor: '#FFFFFF' }}
                            />
                          ))}
                        </div>
                      </div>
                      {selected && (
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                          style={{ backgroundColor: 'var(--color-burgundy)' }}
                        >
                          <Check size={13} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="space-y-2.5">
              <input
                type="text"
                maxLength={120}
                value={customLookName}
                onChange={(e) => setCustomLookName(e.target.value)}
                placeholder={t('week.lookNamePlaceholder')}
                className="w-full min-h-[40px] rounded-lg border px-3 text-xs"
                style={{
                  backgroundColor: 'var(--color-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <div className="grid grid-cols-3 gap-2 max-h-60 overflow-y-auto p-0.5">
                {items.map((item) => {
                  const selected = selectedItemIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      aria-pressed={selected}
                      className="rounded-xl border-2 p-1.5 text-center cursor-pointer"
                      style={{
                        backgroundColor: '#FFFFFF',
                        borderColor: selected ? 'var(--color-burgundy)' : 'var(--border-soft)',
                      }}
                    >
                      <div className="aspect-square overflow-hidden">
                        <img src={item.imageDataUrl} alt={item.name} className="h-full w-full object-contain p-1" />
                      </div>
                      <p className="mt-1 line-clamp-2 text-[10px] font-semibold leading-tight" style={{ color: 'var(--color-burgundy-dark)' }}>
                        {item.name}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={!canSave}
            onClick={() => void handleSave()}
            className="btn-primary w-full text-xs"
          >
            {saving ? t('common.loading') : t('week.saveToDay')}
          </button>
        </div>
      </div>
    </div>
  );
}
