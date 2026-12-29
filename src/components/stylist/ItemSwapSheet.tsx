import { X } from 'lucide-react';
import type { WardrobeItem } from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';

interface ItemSwapSheetProps {
  targetItem: WardrobeItem | null;
  candidates: WardrobeItem[];
  onClose: () => void;
  onSelectReplacement: (replacement: WardrobeItem) => void;
}

export function ItemSwapSheet({
  targetItem,
  candidates,
  onClose,
  onSelectReplacement,
}: ItemSwapSheetProps) {
  const { t } = useLanguage();
  if (!targetItem) return null;

  const alternatives = candidates.filter(
    (c) => c.category === targetItem.category && c.id !== targetItem.id,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('stylist.swapTitle')}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-xs"
    >
      <div className="editorial-card max-h-[82vh] w-full max-w-md overflow-y-auto rounded-b-none sm:rounded-b-[16px] p-5 animate-fade-in">
        <div
          className="flex items-center justify-between border-b pb-3"
          style={{ borderColor: 'var(--border-soft)' }}
        >
          <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
            {t('stylist.swapTitle')}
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

        <div className="mt-4">
          {alternatives.length === 0 ? (
            <p className="py-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t('stylist.noSwapOptions')}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {alternatives.map((alt) => (
                <button
                  key={alt.id}
                  type="button"
                  onClick={() => {
                    onSelectReplacement(alt);
                    onClose();
                  }}
                  className="editorial-card overflow-hidden text-start transition-transform active:scale-98 cursor-pointer"
                >
                  <div className="aspect-[3/4]" style={{ backgroundColor: 'var(--color-beige)' }}>
                    <img
                      src={alt.imageDataUrl}
                      alt={alt.name}
                      className="h-full w-full object-contain p-2"
                    />
                  </div>
                  <div className="p-2">
                    <p className="truncate text-xs font-semibold" style={{ color: 'var(--color-burgundy-dark)' }}>
                      {alt.name}
                    </p>
                    {alt.color && (
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {alt.color}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
