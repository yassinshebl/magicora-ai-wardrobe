import { ArrowLeftRight, Bookmark, Check, Heart, ScanFace, ThumbsDown, X } from 'lucide-react';
import type { WardrobeItem } from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import { findPresetShadeByName } from '../../utils/colorShades';

interface OutfitCompositionCardProps {
  title: string;
  explanation?: string;
  items: WardrobeItem[];
  saved?: boolean;
  feedbackState?: 'love' | 'dislike' | null;
  onSwapItem?: (item: WardrobeItem) => void;
  onRemoveItem?: (itemId: string) => void;
  onLove?: () => void;
  onDislike?: () => void;
  onSave?: () => void;
  onTryOn?: () => void;
}

function resolveItemSwatchHex(item: WardrobeItem): string {
  if (item.colorHex) return item.colorHex;
  const preset = findPresetShadeByName(item.color);
  if (preset) return preset.hex;
  const lower = item.color.toLowerCase();
  if (lower.includes('burgundy') || lower.includes('wine') || lower.includes('عنابي')) return '#631722';
  if (lower.includes('red') || lower.includes('أحمر')) return '#9E2A2B';
  if (lower.includes('beige') || lower.includes('cream') || lower.includes('ivory') || lower.includes('بيج')) return '#DFD1C0';
  if (lower.includes('white') || lower.includes('أبيض')) return '#F7F5F2';
  if (lower.includes('black') || lower.includes('أسود')) return '#221E1F';
  if (lower.includes('navy') || lower.includes('blue') || lower.includes('كحلي') || lower.includes('أزرق')) return '#283B5B';
  if (lower.includes('green') || lower.includes('olive') || lower.includes('أخضر') || lower.includes('زيتي')) return '#566C52';
  if (lower.includes('brown') || lower.includes('camel') || lower.includes('بني')) return '#9C6F49';
  if (lower.includes('gold') || lower.includes('ذهبي')) return '#C5A36B';
  if (lower.includes('pink') || lower.includes('blush') || lower.includes('وردي')) return '#D6A4A4';
  if (lower.includes('grey') || lower.includes('gray') || lower.includes('رمادي')) return '#8C8987';
  return '#C5A36B';
}

export function OutfitCompositionCard({
  title,
  explanation,
  items,
  saved = false,
  feedbackState = null,
  onSwapItem,
  onRemoveItem,
  onLove,
  onDislike,
  onSave,
  onTryOn,
}: OutfitCompositionCardProps) {
  const { t } = useLanguage();
  const distinctSwatches = Array.from(
    new Map(
      items
        .filter((i) => i.color.trim() || i.colorHex)
        .map((i) => [resolveItemSwatchHex(i), i.color.trim() || i.name]),
    ).entries(),
  ).slice(0, 5);

  return (
    <article className="editorial-card p-4 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-editorial text-2xl font-bold leading-tight" style={{ color: 'var(--color-burgundy-dark)' }}>
          {title}
        </h3>
        {distinctSwatches.length > 0 && (
          <div className="flex items-center gap-1 pt-1 shrink-0" aria-label={t('stylist.paletteHarmony')}>
            {distinctSwatches.map(([hex, label]) => (
              <span
                key={hex}
                title={label}
                className="h-3.5 w-3.5 rounded-full border border-black/15"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        )}
      </div>

      {explanation && (
        <blockquote
          className="rounded-xl border-s-2 px-3 py-2 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--color-ivory)',
            borderColor: 'var(--color-gold)',
            color: 'var(--text-secondary)',
          }}
        >
          <span
            className="block text-[10px] font-bold uppercase tracking-wider mb-0.5"
            style={{ color: 'var(--color-gold)' }}
          >
            {t('stylist.whyItWorks')}
          </span>
          {explanation}
        </blockquote>
      )}

      {/* Outfit Visual Collage */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-xl border overflow-hidden flex flex-col"
            style={{ backgroundColor: 'var(--color-ivory)', borderColor: 'var(--border-soft)' }}
          >
            <div
              className="relative aspect-[3/4] w-full"
              style={{ backgroundColor: 'var(--color-beige)' }}
            >
              <img
                src={item.imageDataUrl}
                alt={item.name}
                className="h-full w-full object-contain p-1.5"
              />
              {onRemoveItem && items.length > 1 && (
                <button
                  type="button"
                  onClick={() => onRemoveItem(item.id)}
                  aria-label={`${t('stylist.actionRemove')} ${item.name}`}
                  className="absolute top-1.5 end-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-xs cursor-pointer"
                  style={{ color: 'var(--color-burgundy)' }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
            <div className="p-2 flex items-center justify-between gap-1">
              <div className="min-w-0">
                <p
                  className="text-[9px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--color-gold)' }}
                >
                  {t(`cat.${item.category}` as TranslationKey)}
                </p>
                <p className="truncate text-[11px] font-semibold" style={{ color: 'var(--color-burgundy-dark)' }}>
                  {item.name}
                </p>
              </div>
              {onSwapItem && (
                <button
                  type="button"
                  onClick={() => onSwapItem(item)}
                  aria-label={`${t('stylist.actionSwap')} ${item.name}`}
                  className="shrink-0 flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
                  style={{
                    backgroundColor: 'var(--color-card)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--color-burgundy)',
                  }}
                >
                  <ArrowLeftRight size={13} />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Shared Reusable Action Bar */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {onLove && (
          <button
            type="button"
            onClick={onLove}
            className="btn-secondary min-h-[40px] px-3 text-xs"
            style={
              feedbackState === 'love'
                ? {
                    backgroundColor: 'var(--color-burgundy-soft)',
                    borderColor: 'var(--color-burgundy)',
                    color: 'var(--color-burgundy)',
                  }
                : undefined
            }
          >
            <Heart size={14} fill={feedbackState === 'love' ? 'currentColor' : 'none'} />
            <span>{t('stylist.actionLove')}</span>
          </button>
        )}

        {onDislike && (
          <button
            type="button"
            onClick={onDislike}
            className="btn-secondary min-h-[40px] px-3 text-xs"
            style={
              feedbackState === 'dislike'
                ? {
                    backgroundColor: 'color-mix(in srgb, var(--color-error) 12%, white)',
                    borderColor: 'var(--color-error)',
                    color: 'var(--color-error)',
                  }
                : undefined
            }
          >
            <ThumbsDown size={14} />
            <span>{t('stylist.actionDislike')}</span>
          </button>
        )}

        {onSave && (
          <button
            type="button"
            onClick={onSave}
            disabled={saved}
            className="btn-secondary min-h-[40px] px-3 text-xs"
          >
            {saved ? <Check size={14} /> : <Bookmark size={14} />}
            <span>{saved ? t('stylist.actionSaved') : t('stylist.actionSave')}</span>
          </button>
        )}

        {onTryOn && (
          <button
            type="button"
            onClick={onTryOn}
            className="btn-magic min-h-[42px] flex-1 px-4 text-xs"
          >
            <ScanFace size={15} />
            <span>{t('stylist.actionTryOn')}</span>
          </button>
        )}
      </div>
    </article>
  );
}
