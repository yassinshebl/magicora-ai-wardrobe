import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  WEEK_DAY_KEYS,
  type DayScheduleRecord,
  type OutfitRecord,
  type PlannedOutfitSlot,
  type ScheduleDateKey,
  type TryOnLook,
  type WardrobeItem,
  type WeekDayKey,
} from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';
import {
  addDaysToDateKey,
  formatShortDateLabel,
  formatWeekRangeLabel,
  getTodayDateKey,
  getWeekDates,
  parseDateKey,
} from '../../utils/weekSchedule';
import { PlanDayModal } from './PlanDayModal';

interface WeekPlannerScreenProps {
  items: WardrobeItem[];
  outfits: OutfitRecord[];
  looks?: TryOnLook[];
  weekSchedule: DayScheduleRecord[];
  weekStartDay?: WeekDayKey;
  initialDateKey?: ScheduleDateKey;
  onChangeWeekStartDay: (day: WeekDayKey) => Promise<void>;
  onSaveDaySchedule: (dayKey: ScheduleDateKey, slots: PlannedOutfitSlot[]) => Promise<void>;
  onClearWeek: (dayKeys?: ScheduleDateKey[]) => Promise<void>;
  onTryOnOutfit: (itemIds: string[], outfitId?: string) => void;
}

export function WeekPlannerScreen({
  items,
  outfits,
  looks = [],
  weekSchedule,
  weekStartDay = 'sat',
  initialDateKey,
  onChangeWeekStartDay,
  onSaveDaySchedule,
  onClearWeek,
  onTryOnOutfit,
}: WeekPlannerScreenProps) {
  const { lang, dir, t } = useLanguage();
  const todayDateKey = getTodayDateKey();
  const [anchorDateKey, setAnchorDateKey] = useState<string>(
    () => (initialDateKey && parseDateKey(initialDateKey) ? initialDateKey : todayDateKey),
  );
  const [planningTarget, setPlanningTarget] = useState<{
    dateKey: ScheduleDateKey;
    label: string;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copyingWeek, setCopyingWeek] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const weekDates = useMemo(
    () => getWeekDates(anchorDateKey, weekStartDay),
    [anchorDateKey, weekStartDay],
  );
  const prevWeekDates = useMemo(
    () => getWeekDates(addDaysToDateKey(weekDates[0].dateKey, -7), weekStartDay),
    [weekDates, weekStartDay],
  );

  const scheduleByKey = useMemo(() => {
    const map = new Map<string, DayScheduleRecord>();
    for (const record of weekSchedule) {
      map.set(record.dayKey, record);
    }
    return map;
  }, [weekSchedule]);

  const currentWeekDateKeys = useMemo(() => weekDates.map((d) => d.dateKey), [weekDates]);
  const isViewingCurrentWeek = currentWeekDateKeys.includes(todayDateKey);
  const hasPlansInCurrentWeek = currentWeekDateKeys.some(
    (k) => (scheduleByKey.get(k)?.slots.length ?? 0) > 0,
  );
  const hasPlansInPrevWeek = prevWeekDates.some(
    (d) => (scheduleByKey.get(d.dateKey)?.slots.length ?? 0) > 0,
  );

  const weekRangeLabel = formatWeekRangeLabel(weekDates[0].date, weekDates[6].date, lang);
  const PrevIcon = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  useEffect(() => {
    if (!hasPlansInCurrentWeek && confirmClear) {
      setConfirmClear(false);
    }
  }, [hasPlansInCurrentWeek, confirmClear]);

  useEffect(() => {
    setConfirmClear(false);
  }, [anchorDateKey]);

  useEffect(() => {
    if (!confirmClear) return;
    const timer = setTimeout(() => setConfirmClear(false), 4000);
    return () => clearTimeout(timer);
  }, [confirmClear]);

  const handleAddSlot = async (dayKey: ScheduleDateKey, slot: PlannedOutfitSlot) => {
    const existing = scheduleByKey.get(dayKey)?.slots ?? [];
    if (existing.length >= 3) return;
    setScheduleError(null);
    try {
      await onSaveDaySchedule(dayKey, [...existing, slot]);
    } catch {
      setScheduleError(t('common.errorGeneric'));
    }
  };

  const handleRemoveSlot = async (dayKey: ScheduleDateKey, slotId: string) => {
    const existing = scheduleByKey.get(dayKey)?.slots ?? [];
    setScheduleError(null);
    try {
      await onSaveDaySchedule(
        dayKey,
        existing.filter((s) => s.id !== slotId),
      );
    } catch {
      setScheduleError(t('common.errorGeneric'));
    }
  };

  const handleChangeStartDay = async (day: WeekDayKey) => {
    setScheduleError(null);
    try {
      await onChangeWeekStartDay(day);
    } catch {
      setScheduleError(t('common.errorGeneric'));
    }
  };

  const handleConfirmClearWeek = async () => {
    setConfirmClear(false);
    setScheduleError(null);
    try {
      await onClearWeek(currentWeekDateKeys);
    } catch {
      setScheduleError(t('common.errorGeneric'));
    }
  };

  const handleCopyLastWeek = async () => {
    if (copyingWeek || !hasPlansInPrevWeek) return;
    setCopyingWeek(true);
    setScheduleError(null);
    try {
      for (let i = 0; i < 7; i++) {
        const prevSlots = scheduleByKey.get(prevWeekDates[i].dateKey)?.slots ?? [];
        if (prevSlots.length === 0) continue;
        const targetKey = weekDates[i].dateKey;
        const existingSlots = scheduleByKey.get(targetKey)?.slots ?? [];
        if (existingSlots.length >= 3) continue;

        const room = 3 - existingSlots.length;
        const cloned = prevSlots.slice(0, room).map((slot, idx) => ({
          ...slot,
          id: `slot_${Date.now().toString(36)}_${i}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        }));
        await onSaveDaySchedule(targetKey, [...existingSlots, ...cloned]);
      }
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2400);
    } catch {
      setScheduleError(t('common.errorGeneric'));
    } finally {
      setCopyingWeek(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-editorial text-3xl font-bold leading-tight" style={{ color: 'var(--color-burgundy-dark)' }}>
            {t('week.title')}
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {t('week.subtitle')}
          </p>
        </div>

        {hasPlansInCurrentWeek && (
          <button
            type="button"
            onClick={() => {
              if (!confirmClear) {
                setConfirmClear(true);
                return;
              }
              void handleConfirmClearWeek();
            }}
            className="btn-secondary min-h-[38px] shrink-0 px-3 text-[11px]"
            style={{ color: confirmClear ? 'var(--color-error)' : 'var(--text-secondary)' }}
          >
            {confirmClear ? t('week.clearWeekConfirm') : t('week.clearWeek')}
          </button>
        )}
      </div>

      {scheduleError && (
        <div
          role="alert"
          className="rounded-xl border px-3.5 py-2.5 text-xs font-medium"
          style={{
            backgroundColor: '#FFF5F5',
            borderColor: 'var(--color-error)',
            color: 'var(--color-error)',
          }}
        >
          {scheduleError}
        </div>
      )}

      {/* Real-Date Week Navigator + Jump to Date + Copy Last Week */}
      <div className="editorial-card p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setAnchorDateKey((cur) => addDaysToDateKey(cur, -7))}
            aria-label={t('week.prevWeek')}
            className="flex h-10 w-10 items-center justify-center rounded-xl border cursor-pointer"
            style={{
              backgroundColor: 'var(--color-ivory)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--color-burgundy)',
            }}
          >
            <PrevIcon size={18} />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <p
              data-testid="week-range-label"
              className="font-editorial text-lg font-bold leading-tight"
              style={{ color: 'var(--color-burgundy-dark)' }}
            >
              {weekRangeLabel}
            </p>
            {!isViewingCurrentWeek && (
              <button
                type="button"
                onClick={() => setAnchorDateKey(todayDateKey)}
                className="mt-0.5 text-[11px] font-semibold underline cursor-pointer"
                style={{ color: 'var(--color-burgundy)' }}
              >
                {t('week.todayBadge')}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setAnchorDateKey((cur) => addDaysToDateKey(cur, 7))}
            aria-label={t('week.nextWeek')}
            className="flex h-10 w-10 items-center justify-center rounded-xl border cursor-pointer"
            style={{
              backgroundColor: 'var(--color-ivory)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--color-burgundy)',
            }}
          >
            <NextIcon size={18} />
          </button>
        </div>

        {/* Date Picker Jump (displays DD/MM/YYYY cleanly) + Week Starts On + Copy Last Week */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5"
          style={{ borderColor: 'var(--border-soft)' }}
        >
          <div
            className="relative inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--color-ivory)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--color-burgundy-dark)',
            }}
          >
            <CalendarDays size={14} style={{ color: 'var(--color-gold)' }} />
            <span dir="ltr">
              {formatShortDateLabel(parseDateKey(anchorDateKey) ?? new Date(), lang)}
            </span>
            <input
              type="date"
              aria-label={t('week.jumpToDate')}
              value={anchorDateKey}
              onChange={(e) => {
                if (e.target.value && parseDateKey(e.target.value)) {
                  setAnchorDateKey(e.target.value);
                }
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="week-start-day-select"
              className="text-[11px] font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              {t('week.startsOn')}
            </label>
            <select
              id="week-start-day-select"
              value={weekStartDay}
              onChange={(e) => void handleChangeStartDay(e.target.value as WeekDayKey)}
              className="min-h-[36px] rounded-lg border px-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--color-ivory)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--color-burgundy-dark)',
              }}
            >
              {WEEK_DAY_KEYS.map((day) => (
                <option key={day} value={day}>
                  {t(`day.${day}` as TranslationKey)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasPlansInPrevWeek && (
          <button
            type="button"
            disabled={copyingWeek}
            onClick={() => void handleCopyLastWeek()}
            className="btn-secondary min-h-[38px] w-full text-xs"
          >
            <Copy size={14} />
            <span>
              {copyingWeek
                ? t('common.loading')
                : copiedNotice
                  ? t('week.copiedLastWeek')
                  : t('week.copyLastWeek')}
            </span>
          </button>
        )}
      </div>

      {/* 7 Real-Date Schedule Cards */}
      <div className="space-y-3">
        {weekDates.map((day) => {
          const isToday = day.dateKey === todayDateKey;
          const weekdayLabel = t(`day.${day.weekdayKey}` as TranslationKey);
          const dateShort = formatShortDateLabel(day.date, lang);
          const fullLabel = `${weekdayLabel} · ${dateShort}`;
          const slots = scheduleByKey.get(day.dateKey)?.slots ?? [];

          return (
            <section
              key={day.dateKey}
              className="editorial-card p-4 space-y-3"
              style={{
                borderColor: isToday ? 'var(--color-burgundy)' : undefined,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    data-testid="week-day-title"
                    className="font-editorial text-xl font-bold"
                    style={{ color: 'var(--color-burgundy-dark)' }}
                  >
                    {weekdayLabel}
                  </h2>
                  <span
                    className="text-xs font-semibold"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {dateShort}
                  </span>
                  {isToday && (
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
                      style={{ backgroundColor: 'var(--color-burgundy)' }}
                    >
                      {t('week.todayBadge')}
                    </span>
                  )}
                </div>

                {slots.length < 3 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPlanningTarget({ dateKey: day.dateKey, label: fullLabel })
                    }
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-full border px-3 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-ivory)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--color-burgundy)',
                    }}
                  >
                    <Plus size={14} />
                    <span>{slots.length === 0 ? t('week.planLookBtn') : t('week.addAnotherBtn')}</span>
                  </button>
                )}
              </div>

              {slots.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {t('week.emptyDay')}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {slots.map((slot) => {
                    const resolvedItems = slot.itemIds
                      .map((id) => items.find((it) => it.id === id))
                      .filter((it): it is WardrobeItem => Boolean(it));
                    const validIds = resolvedItems.map((it) => it.id);

                    return (
                      <div
                        key={slot.id}
                        className="rounded-xl border p-3 space-y-2.5"
                        style={{
                          backgroundColor: 'var(--color-ivory)',
                          borderColor: 'var(--border-soft)',
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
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
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {validIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => onTryOnOutfit(validIds, slot.outfitId)}
                                className="btn-primary min-h-[34px] px-2.5 text-[11px]"
                              >
                                <Sparkles size={12} />
                                <span>{t('home.tryOnAction')}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleRemoveSlot(day.dateKey, slot.id)}
                              aria-label={t('common.delete')}
                              className="flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer"
                              style={{ color: 'var(--color-error)' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {resolvedItems.length > 0 ? (
                          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                            {resolvedItems.map((it) => (
                              <div
                                key={it.id}
                                className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border p-1"
                                style={{ backgroundColor: '#FFFFFF', borderColor: 'var(--border-soft)' }}
                                title={it.name}
                              >
                                <img src={it.imageDataUrl} alt={it.name} className="h-full w-full object-contain" />
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {t('week.removedPiecesNote')}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <PlanDayModal
        dayKey={planningTarget?.dateKey ?? null}
        dayLabel={planningTarget?.label}
        items={items}
        outfits={outfits}
        looks={looks}
        onClose={() => setPlanningTarget(null)}
        onAddSlot={handleAddSlot}
      />
    </div>
  );
}
