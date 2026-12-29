import { Heart } from 'lucide-react';
import type { WardrobeItem } from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';

interface WardrobeCardProps {
  item: WardrobeItem;
  onSelect: (item: WardrobeItem) => void;
  onToggleFavorite: (itemId: string) => void;
}

export function WardrobeCard({ item, onSelect, onToggleFavorite }: WardrobeCardProps) {
  const { t } = useLanguage();

  return (
    <article className="editorial-card overflow-hidden flex flex-col">
      <div
        className="relative aspect-square w-full overflow-hidden border-b"
        style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--border-soft)' }}
      >
        <button
          type="button"
          onClick={() => onSelect(item)}
          className="h-full w-full block cursor-pointer"
          aria-label={item.name}
        >
          <img
            src={item.imageDataUrl}
            alt={item.name}
            loading="lazy"
            className="h-full w-full object-contain p-2.5"
          />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(item.id);
          }}
          aria-label={item.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          className="absolute top-2 end-2 flex h-9 w-9 items-center justify-center rounded-full shadow-xs transition-transform active:scale-90 cursor-pointer"
          style={{
            backgroundColor: item.isFavorite ? 'var(--color-burgundy)' : 'rgba(255, 255, 255, 0.92)',
            color: item.isFavorite ? '#FFFFFF' : 'var(--color-burgundy)',
          }}
        >
          <Heart size={16} fill={item.isFavorite ? 'currentColor' : 'none'} strokeWidth={1.75} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onSelect(item)}
        className="p-2.5 text-start cursor-pointer"
      >
        <p
          className="text-[10px] font-semibold uppercase tracking-wider"
          style={{ color: 'var(--color-gold)' }}
        >
          {t(`cat.${item.category}` as TranslationKey)}
          {item.color ? ` · ${item.color}` : ''}
        </p>
        <p
          className="mt-0.5 truncate text-xs font-semibold"
          style={{ color: 'var(--color-burgundy-dark)' }}
        >
          {item.name}
        </p>
      </button>
    </article>
  );
}
