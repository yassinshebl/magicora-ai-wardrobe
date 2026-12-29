import { useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  FASHION_COLOR_SHADES,
  describeHexShade,
  findPresetShadeByName,
  normalizeHex,
} from '../../utils/colorShades';

interface ColorShadePickerProps {
  color: string;
  colorHex?: string;
  onChange: (next: { color: string; colorHex?: string }) => void;
  compact?: boolean;
  defaultOpen?: boolean;
}

export function ColorShadePicker({
  color,
  colorHex,
  onChange,
  compact = false,
  defaultOpen = false,
}: ColorShadePickerProps) {
  const { lang, t } = useLanguage();
  const [open, setOpen] = useState(defaultOpen);

  const matchedPreset = !colorHex ? findPresetShadeByName(color) : null;
  const activeHex = normalizeHex(colorHex) ?? matchedPreset?.hex ?? '#DECBB7';

  const handleSelectPreset = (hex: string, en: string, ar: string) => {
    onChange({
      color: lang === 'ar' ? ar : en,
      colorHex: hex,
    });
  };

  const handleCustomHexChange = (rawHex: string) => {
    const normalized = normalizeHex(rawHex);
    if (!normalized) return;
    const described = describeHexShade(normalized);
    onChange({
      color: lang === 'ar' ? described.ar : described.en,
      colorHex: normalized,
    });
  };

  const handleTextChange = (rawText: string) => {
    const sanitized = rawText.replace(/#[0-9a-fA-F]{3,6}/g, '').slice(0, 60);
    const preset = findPresetShadeByName(sanitized);
    onChange({
      color: sanitized,
      colorHex: preset ? preset.hex : undefined,
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="h-7 w-7 shrink-0 rounded-full border border-black/15"
          style={{ backgroundColor: activeHex }}
        />
        <input
          type="text"
          maxLength={60}
          value={color}
          onChange={(e) => handleTextChange(e.target.value)}
          placeholder={t('wardrobe.colorPlaceholder')}
          aria-label={t('wardrobe.color')}
          className={`min-w-0 flex-1 rounded-lg border px-2.5 text-xs ${compact ? 'min-h-[38px]' : 'min-h-[42px]'}`}
          style={{
            backgroundColor: 'var(--color-card)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        />
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label={lang === 'ar' ? 'اختيار درجة اللون' : 'Pick shade'}
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold cursor-pointer ${compact ? 'min-h-[38px]' : 'min-h-[42px]'}`}
          style={{
            backgroundColor: open ? 'var(--color-burgundy-soft)' : 'var(--color-card)',
            borderColor: open ? 'var(--color-burgundy)' : 'var(--border-subtle)',
            color: open ? 'var(--color-burgundy)' : 'var(--text-secondary)',
          }}
        >
          <Palette size={13} />
          <span>{lang === 'ar' ? 'الألوان' : 'Shades'}</span>
        </button>
      </div>

      {open && (
        <div
          className="rounded-xl border p-2.5 space-y-2.5"
          style={{ backgroundColor: 'var(--color-card)', borderColor: 'var(--border-soft)' }}
        >
          <div className="grid grid-cols-6 gap-1.5">
            {FASHION_COLOR_SHADES.map((shade) => {
              const selected = activeHex.toUpperCase() === shade.hex.toUpperCase();
              const label = lang === 'ar' ? shade.ar : shade.en;
              const isLight =
                shade.hex === '#FFFFFF' ||
                shade.hex === '#F9F5F0' ||
                shade.hex === '#EFE6D5' ||
                shade.hex === '#DECBB7' ||
                shade.hex === '#E8C5C8' ||
                shade.hex === '#C6C8CC';
              return (
                <button
                  key={shade.id}
                  type="button"
                  title={label}
                  aria-label={label}
                  aria-pressed={selected}
                  onClick={() => handleSelectPreset(shade.hex, shade.en, shade.ar)}
                  className="flex h-9 w-full items-center justify-center rounded-lg border transition-transform active:scale-95 cursor-pointer"
                  style={{
                    backgroundColor: shade.hex,
                    borderColor: selected ? 'var(--color-burgundy)' : 'rgba(0,0,0,0.14)',
                    boxShadow: selected ? '0 0 0 2px var(--color-burgundy)' : undefined,
                  }}
                >
                  {selected && <Check size={14} color={isLight ? '#4B1019' : '#FFFFFF'} />}
                </button>
              );
            })}
          </div>

          <label
            className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--color-ivory)',
              borderColor: 'var(--border-soft)',
              color: 'var(--text-secondary)',
            }}
          >
            <span>{lang === 'ar' ? 'اختر درجة مخصصة بدقة' : 'Pick exact custom shade'}</span>
            <input
              type="color"
              aria-label="Custom color"
              value={activeHex}
              onChange={(e) => handleCustomHexChange(e.target.value)}
              className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
            />
          </label>
        </div>
      )}
    </div>
  );
}
