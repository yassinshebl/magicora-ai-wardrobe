import { useRef, useState } from 'react';
import { ImagePlus, Sparkles } from 'lucide-react';
import type { NewOutfitRecord, WardrobeItem } from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import { getApiKey } from '../../services/settings/settingsStorage';
import { compressImageFile, validateImageFile } from '../../utils/imageCompression';
import { recreateLookFromImage, type RecreateLookResult } from '../../services/ai/geminiClient';
import { OutfitCompositionCard } from './OutfitCompositionCard';
import { ItemSwapSheet } from './ItemSwapSheet';

interface RecreateLookPanelProps {
  items: WardrobeItem[];
  onSaveOutfit: (outfit: NewOutfitRecord) => Promise<void>;
  onSendToTryOn: (itemIds: string[], outfitName?: string) => void;
  recreateFn?: typeof recreateLookFromImage;
}

export function RecreateLookPanel({
  items,
  onSaveOutfit,
  onSendToTryOn,
  recreateFn = recreateLookFromImage,
}: RecreateLookPanelProps) {
  const { lang, t } = useLanguage();
  const fileRef = useRef<HTMLInputElement>(null);
  const inFlightRef = useRef(false);

  const [inspoDataUrl, setInspoDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecreateLookResult | null>(null);
  const [activeItemIds, setActiveItemIds] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [swapItem, setSwapItem] = useState<WardrobeItem | null>(null);

  const hasApiKey = Boolean(getApiKey());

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

  const handleUploadInspo = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const check = validateImageFile(file);
    if (!check.valid) {
      setError(t('wardrobe.invalidFile'));
      return;
    }
    try {
      const compressed = await compressImageFile(file, { maxDimension: 900, maxBytes: 300_000 });
      setInspoDataUrl(compressed.dataUrl);
      setResult(null);
      setSaved(false);
    } catch {
      setError(t('wardrobe.invalidFile'));
    }
  };

  const handleMatch = async () => {
    if (!inspoDataUrl || inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setError(null);
    setSaved(false);

    try {
      const res = await recreateFn({
        inspirationDataUrl: inspoDataUrl,
        wardrobe: items,
        lang,
      });
      setResult(res);
      setActiveItemIds(res.matchedItemIds);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.errorGeneric'));
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const resolvedMatched = activeItemIds
    .map((id) => items.find((i) => i.id === id))
    .filter((i): i is WardrobeItem => Boolean(i));

  const resolvedAlternatives = (result?.alternativeItemIds ?? [])
    .map((id) => items.find((i) => i.id === id))
    .filter((i): i is WardrobeItem => Boolean(i));

  return (
    <div className="space-y-4">
      <div className="editorial-card p-4 space-y-3.5">
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {t('stylist.recreateDesc')}
        </p>
        <p
          className="rounded-lg px-3 py-2 text-[11px] leading-relaxed"
          style={{ backgroundColor: 'var(--color-ivory)', color: 'var(--text-secondary)' }}
        >
          {t('stylist.recreateTip')}
        </p>

        {inspoDataUrl && (
          <div
            className="mx-auto aspect-[3/4] w-44 overflow-hidden rounded-xl border"
            style={{ backgroundColor: 'var(--color-beige)', borderColor: 'var(--border-subtle)' }}
          >
            <img src={inspoDataUrl} alt="Inspiration outfit" className="h-full w-full object-cover" />
          </div>
        )}

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="btn-secondary w-full text-xs"
          >
            <ImagePlus size={16} />
            <span>{t('stylist.uploadInspo')}</span>
          </button>

          {inspoDataUrl && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleMatch()}
              className="btn-magic w-full"
            >
              <Sparkles size={16} />
              <span>{loading ? t('stylist.generating') : t('stylist.matchWardrobe')}</span>
            </button>
          )}
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void handleUploadInspo(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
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

      {result && resolvedMatched.length > 0 && (
        <OutfitCompositionCard
          title={result.lookName}
          explanation={result.summary}
          items={resolvedMatched}
          saved={saved}
          onSwapItem={setSwapItem}
          onRemoveItem={(id) => {
            setSaved(false);
            setActiveItemIds((prev) => prev.filter((x) => x !== id));
          }}
          onSave={async () => {
            if (saved || saving) return;
            setSaving(true);
            try {
              await onSaveOutfit({
                name: result.lookName.slice(0, 120),
                itemIds: activeItemIds.slice(0, 15),
                source: 'recreate',
                explanation: result.summary.slice(0, 800),
                isFavorite: false,
              });
              setSaved(true);
            } catch (err) {
              setError(err instanceof Error ? err.message : t('common.errorGeneric'));
            } finally {
              setSaving(false);
            }
          }}
          onTryOn={() => onSendToTryOn(activeItemIds, result.lookName)}
        />
      )}

      {result && resolvedAlternatives.length > 0 && (
        <div className="editorial-card p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-gold)' }}>
            {t('stylist.alternatives')}
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {resolvedAlternatives.map((alt) => (
              <button
                key={alt.id}
                type="button"
                onClick={() => {
                  setSaved(false);
                  setActiveItemIds((prev) => (prev.includes(alt.id) ? prev : [...prev, alt.id]));
                }}
                className="w-24 shrink-0 rounded-lg border overflow-hidden text-start cursor-pointer"
                style={{ backgroundColor: 'var(--color-ivory)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="aspect-[3/4]" style={{ backgroundColor: 'var(--color-beige)' }}>
                  <img src={alt.imageDataUrl} alt={alt.name} className="h-full w-full object-contain p-1" />
                </div>
                <p className="truncate px-1.5 py-1 text-[10px] font-semibold">{alt.name}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {result && result.missingPieces.length > 0 && (
        <div className="editorial-card p-4 space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-gold)' }}>
            {t('stylist.missingPieces')}
          </p>
          <ul className="list-disc ps-4 text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
            {result.missingPieces.map((piece) => (
              <li key={piece}>{piece}</li>
            ))}
          </ul>
        </div>
      )}

      <ItemSwapSheet
        targetItem={swapItem}
        candidates={items}
        onClose={() => setSwapItem(null)}
        onSelectReplacement={(replacement) => {
          if (!swapItem) return;
          setSaved(false);
          setActiveItemIds((prev) => prev.map((id) => (id === swapItem.id ? replacement.id : id)));
        }}
      />
    </div>
  );
}
