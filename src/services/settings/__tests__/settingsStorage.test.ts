import { describe, it, expect, beforeEach } from 'vitest';
import {
  DEFAULT_TEXT_MODEL,
  TEXT_MODEL_FALLBACKS,
  clearApiKey,
  getApiKey,
  getModelPrefs,
  getSessionUsage,
  getStudioCardWorkerConfig,
  hasLocalApiKeyOverride,
  hasSharedApiKey,
  incrementSessionUsage,
  setApiKey,
  setModelPrefs,
  setRuntimeSharedApiKey,
  setRuntimeStudioCardWorker,
} from '../settingsStorage';

describe('settingsStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    setRuntimeSharedApiKey(null);
    setRuntimeStudioCardWorker({ url: null, key: null });
  });

  it('rejects empty or whitespace-only API keys without overwriting an existing key', () => {
    expect(setApiKey('AIzaValidKey123')).toEqual({ ok: true });
    expect(getApiKey()).toBe('AIzaValidKey123');

    const bad = setApiKey('    ');
    expect(bad.ok).toBe(false);
    expect(getApiKey()).toBe('AIzaValidKey123');
  });

  it('trims valid API keys and clears cleanly on remove', () => {
    setApiKey('  AIzaTrimmedKey  ');
    expect(getApiKey()).toBe('AIzaTrimmedKey');

    clearApiKey();
    expect(getApiKey()).toBeNull();
  });

  it('returns timeout-resilient default text models and supports custom overrides', () => {
    const defaults = getModelPrefs();
    expect(defaults.textModel).toBe(DEFAULT_TEXT_MODEL);
    expect(defaults.textModel).toBe('gemini-3.5-flash-lite');
    expect(TEXT_MODEL_FALLBACKS).toContain('gemini-3.1-flash-lite');

    setModelPrefs({
      textModel: 'gemini-3.1-flash-lite',
      customTextModel: 'gemini-custom-text',
    });

    expect(getModelPrefs()).toEqual({
      textModel: 'gemini-3.1-flash-lite',
      customTextModel: 'gemini-custom-text',
    });
  });

  it('tracks session text and image API call counters', () => {
    expect(getSessionUsage()).toEqual({ textCalls: 0, imageCalls: 0 });
    incrementSessionUsage('text');
    incrementSessionUsage('text');
    incrementSessionUsage('image');
    expect(getSessionUsage()).toEqual({ textCalls: 2, imageCalls: 1 });
  });

  it('uses runtime shared API key from Firestore when no local override is set, without writing it to localStorage', () => {
    setRuntimeSharedApiKey('AQ.SharedMemoryOnlyKey');
    expect(hasSharedApiKey()).toBe(true);
    expect(hasLocalApiKeyOverride()).toBe(false);
    expect(getApiKey()).toBe('AQ.SharedMemoryOnlyKey');
    expect(localStorage.getItem('magicora_gemini_api_key')).toBeNull();

    setApiKey('AQ.LocalOverrideKey');
    expect(hasLocalApiKeyOverride()).toBe(true);
    expect(getApiKey()).toBe('AQ.LocalOverrideKey');

    clearApiKey();
    expect(getApiKey()).toBe('AQ.SharedMemoryOnlyKey');
  });

  it('stores and trims runtime Cloudflare Studio Card Worker URL and key without persisting to localStorage', () => {
    expect(getStudioCardWorkerConfig()).toEqual({ url: null, key: null });

    setRuntimeStudioCardWorker({
      url: '  https://magicora-studio-cards.example.workers.dev/  ',
      key: '  my-secret-key  ',
    });
    expect(getStudioCardWorkerConfig()).toEqual({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: 'my-secret-key',
    });

    setRuntimeStudioCardWorker({
      url: '  magicora-studio-cards.example.workers.dev/  ',
      key: 'my-secret-key',
    });
    expect(getStudioCardWorkerConfig()).toEqual({
      url: 'https://magicora-studio-cards.example.workers.dev',
      key: 'my-secret-key',
    });

    setRuntimeStudioCardWorker({ url: '   ', key: '' });
    expect(getStudioCardWorkerConfig()).toEqual({ url: null, key: null });
  });
});
