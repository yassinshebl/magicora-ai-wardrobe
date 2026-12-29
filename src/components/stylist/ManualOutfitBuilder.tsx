import { useMemo, useState } from 'react';
import { CLOTHING_CATEGORIES, type ClothingCategory, type NewOutfitRecord, type WardrobeItem } from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import { OutfitCompositionCard } from './OutfitCompositionCard';

interface ManualOutfitBuilderProps {
  items: WardrobeItem[];
  onSaveOutfit: (outfit: NewOutfitRecord) => Promise<void>;
  onSendToTryOn: (itemIds: string[], outfitName?: string) => void;
}

export function ManualOutfitBuilder({
  items,
  onSaveOutfit,
  onSendToTryOn,
}: ManualOutfitBuilderProps) {
  const { t } = useLanguage();
  const [selectedByCat, setSelectedByCat] = useState<Partial<Record<ClothingCategory, string>>>({});
  const [outfitName, setOutfitName] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedItems = useMemo(
    () =>
      CLOTHING_CATEGORIES.map((cat) => selectedByCat[cat])
        .map((id) => items.find((i) => i.id === id))
        .filter((i): i is WardrobeItem => Boolean(i)),
    [items, selectedByCat],
  );

  const toggleItem = (item: WardrobeItem) => {
    setSaved(false);
    setSelectedByCat((prev) => ({
      ...prev,
      [item.category]: prev[item.category] === item.id ? undefined : item.id,
    }));
  };

  const handleSave = async () => {
    if (selectedItems.length === 0 || saving || saved) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveOutfit({
        name: (outfitName.trim() || 'My Curated Look').slice(0, 120),
        itemIds: selectedItems.map((i) => i.id).slice(0, 15),
        source: 'manual',
        isFavorite: false,
      });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.errorGeneric'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <p
        className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
        style={{
          backgroundColor: 'var(--color-card)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-secondary)',
        }}
      >
        {t('stylist.manualHint')}
      </p>

      {items.length === 0 && (
        <div className="editorial-card p-6 text-center">
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {t('stylist.manualEmpty')}
          </p>
        </div>
      )}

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

      {selectedItems.length > 0 && (
        <div className="space-y-2.5">
          <input
            type="text"
            maxLength={120}
            value={outfitName}
            onChange={(e) => {
              setSaved(false);
              setOutfitName(e.target.value);
            }}
            placeholder={t('stylist.outfitNamePlaceholder')}
            className="w-full min-h-[44px] rounded-lg border px-3 text-sm"
            style={{
              backgroundColor: 'var(--color-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />

          <OutfitCompositionCard
            title={outfitName.trim() || t('stylist.tabManual')}
            items={selectedItems}
            saved={saved}
            onRemoveItem={(id) => {
              const target = items.find((i) => i.id === id);
              if (!target) return;
              setSaved(false);
              setSelectedByCat((prev) => ({ ...prev, [target.category]: undefined }));
            }}
            onSave={() => void handleSave()}
            onTryOn={() =>
              onSendToTryOn(
                selectedItems.map((i) => i.id),
                outfitName.trim() || 'My Curated Look',
              )
            }
          />
        </div>
      )}

      <div className="space-y-4">
        {CLOTHING_CATEGORIES.map((category) => {
          const catItems = items.filter((i) => i.category === category);
          if (catItems.length === 0) return null;

          return (
            <section key={category} className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-gold)' }}>
                {t(`cat.${category}` as TranslationKey)}
              </h3>
              <div className="flex gap-2.5 overflow-x-auto px-1.5 py-2 -mx-1.5 no-scrollbar">
                {catItems.map((item) => {
                  const active = selectedByCat[category] === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItem(item)}
                      className="w-28 shrink-0 overflow-hidden rounded-xl border-2 text-start transition-all cursor-pointer flex flex-col"
                      style={{
                        backgroundColor: 'var(--color-card)',
                        borderColor: active ? 'var(--color-burgundy)' : 'var(--border-subtle)',
                        boxShadow: active
                          ? '0 4px 12px -2px color-mix(in srgb, var(--color-burgundy) 28%, transparent)'
                          : undefined,
                      }}
                    >
                      <div
                        className="aspect-square w-full border-b"
                        style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--border-soft)' }}
                      >
                        <img
                          src={item.imageDataUrl}
                          alt={item.name}
                          className="h-full w-full object-contain p-2"
                        />
                      </div>
                      <p
                        className="line-clamp-2 min-h-[2.35rem] px-2 py-1.5 text-[11px] font-semibold leading-snug"
                        style={{ color: 'var(--color-burgundy-dark)' }}
                      >
                        {item.name}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
