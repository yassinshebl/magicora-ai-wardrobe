import { CalendarDays, Home, Shirt, Sparkles, UserRound } from 'lucide-react';
import type { TabId } from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
}

const NAV_ITEMS: Array<{
  id: TabId;
  labelKey: TranslationKey;
  Icon: typeof Home;
  featured?: boolean;
}> = [
  { id: 'home', labelKey: 'nav.home', Icon: Home },
  { id: 'wardrobe', labelKey: 'nav.wardrobe', Icon: Shirt },
  { id: 'stylist', labelKey: 'nav.stylist', Icon: Sparkles, featured: true },
  { id: 'week', labelKey: 'nav.week', Icon: CalendarDays },
  { id: 'profile', labelKey: 'nav.profile', Icon: UserRound },
];

export function BottomNav({ activeTab, onSelectTab }: BottomNavProps) {
  const { t } = useLanguage();

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 inset-x-0 z-30 border-t safe-pb"
      style={{
        backgroundColor: 'var(--color-card)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="mx-auto grid max-w-3xl grid-cols-5 px-2 pt-1.5">
        {NAV_ITEMS.map(({ id, labelKey, Icon, featured }) => {
          const isActive = activeTab === id;
          const label = t(labelKey);

          return (
            <button
              key={id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectTab(id)}
              className="relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 transition-colors cursor-pointer"
              style={{
                color: isActive ? 'var(--color-burgundy)' : 'var(--text-muted)',
              }}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-[2.5px] w-7 rounded-full"
                  style={{ backgroundColor: 'var(--color-gold)' }}
                />
              )}
              <span
                className="flex h-7 w-7 items-center justify-center rounded-lg transition-colors"
                style={
                  featured && isActive
                    ? {
                        backgroundColor: 'var(--color-burgundy)',
                        color: '#FFFFFF',
                      }
                    : featured
                      ? {
                          backgroundColor: 'var(--color-burgundy-soft)',
                          color: 'var(--color-burgundy)',
                        }
                      : undefined
                }
              >
                <Icon size={20} strokeWidth={1.75} />
              </span>
              <span className={`text-[11px] leading-none ${isActive ? 'font-semibold' : 'font-medium'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
