import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { LanguageProvider, useLanguage } from '../../i18n/LanguageContext';
import { AuthProvider, useAuth } from '../AuthContext';
import {
  getStudioCardWorkerConfig,
  setRuntimeStudioCardWorker,
} from '../../services/settings/settingsStorage';

function AuthLanguageProbe() {
  const { status, signInDemo, signOut, profile } = useAuth();
  const { lang, dir, toggleLang } = useLanguage();

  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="lang">{lang}</span>
      <span data-testid="dir">{dir}</span>
      <span data-testid="profile-lang">{profile?.language ?? ''}</span>
      <button type="button" onClick={() => void signInDemo()}>
        Demo Sign In
      </button>
      <button type="button" onClick={() => void signOut()}>
        Sign Out
      </button>
      <button type="button" onClick={toggleLang}>
        Toggle Language
      </button>
    </div>
  );
}

describe('AuthContext + LanguageContext integration', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/?demo=1');
    document.documentElement.dir = 'ltr';
    document.documentElement.lang = 'en';
  });

  it('keeps Arabic RTL active when toggling language while signed in instead of snapping back', async () => {
    render(
      <LanguageProvider>
        <AuthProvider>
          <AuthLanguageProbe />
        </AuthProvider>
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByText('Demo Sign In'));
    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('lang')).toHaveTextContent('en');

    fireEvent.click(screen.getByText('Toggle Language'));

    await waitFor(() => {
      expect(screen.getByTestId('lang')).toHaveTextContent('ar');
      expect(screen.getByTestId('dir')).toHaveTextContent('rtl');
      expect(screen.getByTestId('profile-lang')).toHaveTextContent('ar');
    });
  });

  it('clears runtime Cloudflare Studio Card Worker URL and key on signOut', async () => {
    render(
      <LanguageProvider>
        <AuthProvider>
          <AuthLanguageProbe />
        </AuthProvider>
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByText('Demo Sign In'));
    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('ready');
    });

    setRuntimeStudioCardWorker({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: 'secret-key',
    });
    expect(getStudioCardWorkerConfig().url).toBe('https://magicora-studio-cards.example.workers.dev');

    fireEvent.click(screen.getByText('Sign Out'));
    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('signed-out');
    });
    expect(getStudioCardWorkerConfig()).toEqual({ url: null, key: null });
  });
});
