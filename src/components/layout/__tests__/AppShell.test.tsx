import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { AppShell } from '../AppShell';

describe('AppShell and BottomNav (v1.5B Week Tab Replaces Try-On)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows logo-only top header and 5 tabs (Home | Wardrobe | Style Me | Week | Profile) with no Try-On tab', () => {
    const onSelectTab = vi.fn();

    render(
      <LanguageProvider>
        <AppShell activeTab="wardrobe" onSelectTab={onSelectTab}>
          <div>Main Content</div>
        </AppShell>
      </LanguageProvider>,
    );

    expect(screen.queryByRole('button', { name: /Settings/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Switch language/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try-On' })).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Home' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Wardrobe' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Style Me' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Week' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Profile' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Week' }));
    expect(onSelectTab).toHaveBeenCalledWith('week');
  });

  it('renders Arabic navigation labels including نسّق لي and أسبوعي when Arabic language is active', () => {
    localStorage.setItem('magicora_lang', 'ar');
    render(
      <LanguageProvider>
        <AppShell activeTab="home" onSelectTab={vi.fn()}>
          <div>Main Content</div>
        </AppShell>
      </LanguageProvider>,
    );

    expect(screen.getByRole('button', { name: 'الرئيسية' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'دولابي' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'نسّق لي' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'أسبوعي' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حسابي' })).toBeInTheDocument();
  });
});
