import { ArrowLeft, ArrowRight, CalendarDays, Heart, Sparkles } from 'lucide-react';
import { MAGIC_MOODS, type MagicMood, type TabId, type WardrobeItem } from '../../types/domain';
import { useAuth } from '../../context/AuthContext';
import { useWardrobe } from '../../context/WardrobeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import { getFirstName } from '../../utils/colorShades';
import {
  formatShortDateLabel,
  getTodayDateKey,
  getTodayWeekDayKey,
} from '../../utils/weekSchedule';

interface HomeScreenProps {
  onNavigateTab: (tab: TabId) => void;
  onOpenPieces?: () => void;
  onOpenSavedLooks?: () => void;
  onStartMood: (mood: MagicMood) => void;
  onTryOnOutfit: (itemIds: string[], outfitId?: string) => void;
}

export function HomeScreen({
  onNavigateTab,
  onOpenPieces,
  onOpenSavedLooks,
  onStartMood,
  onTryOnOutfit,
}: HomeScreenProps) {
  const { user, profile } = useAuth();
  const { items, outfits, looks, weekSchedule, toggleOutfitFavorite } = useWardrobe();
  const { lang, dir, t } = useLanguage();

  const firstName = getFirstName(profile, user?.displayName);
  const favoriteOutfits = outfits.filter((o) => o.isFavorite);
  const ForwardArrow = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const now = new Date();
  const todayDateKey = getTodayDateKey(now);
  const todayKey = getTodayWeekDayKey(now);
  const todayLabel = `${t(`day.${todayKey}` as TranslationKey)} · ${formatShortDateLabel(now, lang)}`;
  const todaySlots =
    weekSchedule.find((d) => d.dayKey === todayDateKey)?.slots ??
    weekSchedule.find((d) => d.dayKey === todayKey)?.slots ??
    [];

  return (
    <div className="space-y-6">
      {/* 1. Bold Minimal Editorial Hero Greeting (First Name Only) */}
      <section className="pt-1">
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.22em]"
          style={{ color: 'var(--color-gold)' }}
        >
          {t('brand.tagline')}
        </p>
        <h1
          className="font-editorial mt-1.5 text-4xl font-bold leading-[1.04] tracking-tight text-balance"
          style={{ color: 'var(--color-burgundy-dark)' }}
        >
          {t('home.greeting', { name: firstName })}
        </h1>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
          {t('home.subtitle')}
        </p>
      </section>

      {/* 2. Slim Compact Stats Strip (Pieces | Outfits | Try-Ons) */}
      <section
        className="editorial-card grid grid-cols-3 divide-x py-2.5"
        style={{ borderColor: 'var(--border-soft)' }}
      >
        {[
          {
            value: items.length,
            label: t('home.statPieces'),
            onClick: () => (onOpenPieces ? onOpenPieces() : onNavigateTab('wardrobe')),
          },
          { value: outfits.length, label: t('home.statOutfits'), onClick: () => onNavigateTab('profile') },
          {
            value: looks.length,
            label: t('home.statLooks'),
            onClick: () => (onOpenSavedLooks ? onOpenSavedLooks() : onNavigateTab('wardrobe')),
          },
        ].map((stat) => (
          <button
            key={stat.label}
            type="button"
            onClick={stat.onClick}
            className="flex flex-col items-center justify-center px-2 cursor-pointer"
            style={{ borderColor: 'var(--border-soft)' }}
          >
            <span className="font-editorial text-2xl font-bold leading-none" style={{ color: 'var(--color-burgundy)' }}>
              {stat.value}
            </span>
            <span className="mt-1 text-[10px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
              {stat.label}
            </span>
          </button>
        ))}
      </section>

      {/* 3. Single Clean Magic Mood Row */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-2xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
            {t('home.magicMoodHeading')}
          </h2>
          <Sparkles size={16} style={{ color: 'var(--color-gold)' }} />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {MAGIC_MOODS.map((mood) => (
            <button
              key={mood}
              type="button"
              onClick={() => onStartMood(mood)}
              className="shrink-0 min-h-[42px] rounded-full border px-4 text-xs font-semibold transition-colors hover:border-[#631722] cursor-pointer"
              style={{
                backgroundColor: 'var(--color-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--color-burgundy-dark)',
              }}
            >
              {t(`mood.${mood}` as TranslationKey)}
            </button>
          ))}
        </div>
      </section>

      {/* 4. Today's Planned Look Card (synced live from Weekly Schedule) */}
      <section className="editorial-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays size={16} style={{ color: 'var(--color-gold)' }} />
            <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-burgundy-dark)' }}>
              {t('home.todayTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('week')}
            className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
            style={{ color: 'var(--color-burgundy)' }}
          >
            <span>{todayLabel} · {t('home.openWeekBtn')}</span>
            <ForwardArrow size={12} />
          </button>
        </div>

        {todaySlots.length === 0 ? (
          <div className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-3" style={{ backgroundColor: 'var(--color-ivory)' }}>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {t('home.todayEmpty')}
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('week')}
              className="btn-primary min-h-[36px] shrink-0 px-3 text-xs"
            >
              {t('home.planTodayBtn')}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {todaySlots.map((slot) => {
              const resolved = slot.itemIds
                .map((id) => items.find((it) => it.id === id))
                .filter((it): it is WardrobeItem => Boolean(it));
              const validIds = resolved.map((it) => it.id);

              return (
                <div
                  key={slot.id}
                  className="rounded-xl border p-3 space-y-2"
                  style={{ backgroundColor: 'var(--color-ivory)', borderColor: 'var(--border-soft)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      {slot.occasion && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{
                            backgroundColor: 'var(--color-burgundy-soft)',
                            color: 'var(--color-burgundy)',
                          }}
                        >
                          {slot.occasion}
                        </span>
                      )}
                      <p className="truncate text-sm font-semibold" style={{ color: 'var(--color-burgundy-dark)' }}>
                        {slot.outfitName}
                      </p>
                    </div>
                    {validIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onTryOnOutfit(validIds, slot.outfitId)}
                        className="btn-primary min-h-[34px] shrink-0 px-3 text-xs"
                      >
                        {t('home.tryOnAction')}
                      </button>
                    )}
                  </div>
                  {resolved.length > 0 ? (
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                      {resolved.slice(0, 5).map((it) => (
                        <div
                          key={it.id}
                          className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border p-1"
                          style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--border-soft)' }}
                        >
                          <img src={it.imageDataUrl} alt={it.name} className="h-full w-full object-contain" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {t('week.removedPiecesNote')}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigateTab('week')}
                        className="btn-secondary min-h-[34px] shrink-0 px-2.5 text-[11px]"
                      >
                        {t('week.planLookBtn')}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Favorite Outfits */}
      {favoriteOutfits.length > 0 && (
        <section className="space-y-3">
          <div className="editorial-divider">
            <h2 className="font-editorial text-2xl font-bold">{t('home.favoriteLooks')}</h2>
          </div>

          <div className="space-y-3">
            {favoriteOutfits.map((outfit) => {
              const validIds = outfit.itemIds.filter((id) => items.some((it) => it.id === id));
              return (
                <div key={outfit.id} className="editorial-card p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold" style={{ color: 'var(--color-burgundy-dark)' }}>
                      {outfit.name}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {validIds.length > 0
                        ? `${validIds.length} ${t('home.statPieces')}`
                        : t('week.removedPiecesNote')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void toggleOutfitFavorite(outfit.id)}
                      aria-label="Unfavorite outfit"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border cursor-pointer"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--color-burgundy)' }}
                    >
                      <Heart size={15} fill="currentColor" />
                    </button>
                    {validIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onTryOnOutfit(validIds, outfit.id)}
                        className="btn-primary min-h-[36px] px-3 text-xs"
                      >
                        {t('home.tryOnAction')}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
