import type { ReactNode } from 'react';
import type { TabId } from '../../types/domain';
import { useLanguage } from '../../i18n/LanguageContext';
import { MagicoraLogo } from '../brand/MagicoraLogo';
import { BottomNav } from './BottomNav';

interface AppShellProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  demoMode?: boolean;
  children: ReactNode;
}

export function AppShell({
  activeTab,
  onSelectTab,
  demoMode = false,
  children,
}: AppShellProps) {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--color-ivory)' }}>
      <header
        className="sticky top-0 z-20 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--color-ivory) 92%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2.5">
          <MagicoraLogo variant="horizontal" />

          {demoMode && (
            <span
              className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--color-beige)',
                color: 'var(--color-burgundy-dark)',
              }}
            >
              {t('common.demoBadge')}
            </span>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-4 pb-24 animate-fade-in">
        {children}
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={onSelectTab} />
    </div>
  );
}
