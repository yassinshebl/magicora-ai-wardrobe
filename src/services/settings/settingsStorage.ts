const API_KEY_STORAGE = 'magicora_gemini_api_key';
const MODEL_PREFS_STORAGE = 'magicora_model_prefs';

export const DEFAULT_TEXT_MODEL = 'gemini-3.5-flash-lite';

export const TEXT_MODEL_FALLBACKS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
] as const;

export interface ModelPrefs {
  textModel: string;
  customTextModel: string;
}

export interface SessionUsage {
  textCalls: number;
  imageCalls: number;
}

const DEFAULT_MODEL_PREFS: ModelPrefs = {
  textModel: DEFAULT_TEXT_MODEL,
  customTextModel: '',
};

let sessionUsage: SessionUsage = { textCalls: 0, imageCalls: 0 };
let runtimeSharedApiKey: string | null = null;
let runtimeHfToken: string | null = null;
let runtimeStudioCardWorkerUrl: string | null = null;
let runtimeStudioCardWorkerKey: string | null = null;

export function setRuntimeSharedApiKey(key: string | null): void {
  const trimmed = key?.trim();
  runtimeSharedApiKey = trimmed ? trimmed : null;
}

export function setRuntimeHfToken(token: string | null): void {
  const trimmed = token?.trim();
  runtimeHfToken = trimmed ? trimmed : null;
}

export function getHfToken(): string | null {
  return runtimeHfToken;
}

export function normalizeWorkerUrl(rawUrl: string | null | undefined): string | null {
  const trimmed = rawUrl?.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function setRuntimeStudioCardWorker(config: {
  url: string | null;
  key: string | null;
}): void {
  const trimmedKey = config.key?.trim();
  runtimeStudioCardWorkerUrl = normalizeWorkerUrl(config.url);
  runtimeStudioCardWorkerKey = trimmedKey ? trimmedKey : null;
}

export function getStudioCardWorkerConfig(): {
  url: string | null;
  key: string | null;
} {
  return {
    url: runtimeStudioCardWorkerUrl,
    key: runtimeStudioCardWorkerKey,
  };
}

export function hasSharedApiKey(): boolean {
  return Boolean(runtimeSharedApiKey);
}

export function hasLocalApiKeyOverride(): boolean {
  try {
    return Boolean(localStorage.getItem(API_KEY_STORAGE)?.trim());
  } catch {
    return false;
  }
}

export function getApiKey(): string | null {
  try {
    const raw = localStorage.getItem(API_KEY_STORAGE);
    const trimmed = raw?.trim();
    if (trimmed) return trimmed;
  } catch {
    // Fall back to runtime shared key.
  }
  return runtimeSharedApiKey;
}

export function setApiKey(rawKey: string): { ok: true } | { ok: false; error: 'empty' } {
  const trimmed = rawKey.trim();
  if (!trimmed) {
    return { ok: false, error: 'empty' };
  }
  try {
    localStorage.setItem(API_KEY_STORAGE, trimmed);
  } catch {
    // Ignore storage quota errors.
  }
  return { ok: true };
}

export function clearApiKey(): void {
  try {
    localStorage.removeItem(API_KEY_STORAGE);
  } catch {
    // Ignore storage errors.
  }
}

export function getModelPrefs(): ModelPrefs {
  try {
    const raw = localStorage.getItem(MODEL_PREFS_STORAGE);
    if (!raw) return { ...DEFAULT_MODEL_PREFS };
    const parsed = JSON.parse(raw) as Partial<ModelPrefs>;
    return {
      textModel: typeof parsed.textModel === 'string' && parsed.textModel.trim()
        ? parsed.textModel.trim()
        : DEFAULT_TEXT_MODEL,
      customTextModel: typeof parsed.customTextModel === 'string' ? parsed.customTextModel.trim() : '',
    };
  } catch {
    return { ...DEFAULT_MODEL_PREFS };
  }
}

export function setModelPrefs(next: Partial<ModelPrefs>): ModelPrefs {
  const merged: ModelPrefs = {
    ...getModelPrefs(),
    ...next,
  };
  merged.textModel = merged.textModel.trim() || DEFAULT_TEXT_MODEL;
  merged.customTextModel = merged.customTextModel.trim();
  try {
    localStorage.setItem(MODEL_PREFS_STORAGE, JSON.stringify(merged));
  } catch {
    // Ignore storage errors.
  }
  return merged;
}

export function getActiveTextModel(): string {
  const prefs = getModelPrefs();
  return prefs.customTextModel || prefs.textModel || DEFAULT_TEXT_MODEL;
}

export function getSessionUsage(): SessionUsage {
  return { ...sessionUsage };
}

export function incrementSessionUsage(kind: 'text' | 'image'): SessionUsage {
  if (kind === 'text') {
    sessionUsage = { ...sessionUsage, textCalls: sessionUsage.textCalls + 1 };
  } else {
    sessionUsage = { ...sessionUsage, imageCalls: sessionUsage.imageCalls + 1 };
  }
  return getSessionUsage();
}
