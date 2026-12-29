import type { WardrobeItem } from '../../types/domain';

export function buildFallbackChain(primary: string, defaults: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const candidate of [primary, ...defaults]) {
    const trimmed = candidate.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
}

export function validateGroundedItemIds(
  candidateIds: unknown,
  wardrobe: WardrobeItem[],
): string[] {
  if (!Array.isArray(candidateIds)) return [];
  const allowed = new Set(wardrobe.map((item) => item.id));
  const seen = new Set<string>();
  const valid: string[] = [];

  for (const raw of candidateIds) {
    if (typeof raw !== 'string') continue;
    const id = raw.trim();
    if (allowed.has(id) && !seen.has(id)) {
      seen.add(id);
      valid.push(id);
    }
  }
  return valid;
}

export function parseDataUrlBase64(dataUrl: string): { mimeType: string; data: string } {
  const match = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl.trim());
  if (!match) {
    throw new Error('Invalid image data URL.');
  }
  return {
    mimeType: match[1],
    data: match[2],
  };
}

export function extractStatusCode(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const direct = (err as { status?: unknown; statusCode?: unknown }).status ??
    (err as { statusCode?: unknown }).statusCode;
  if (typeof direct === 'number') return direct;
  const message = String((err as { message?: unknown }).message ?? '');
  const codeMatch = /\b(400|401|403|404|429|500|502|503|504)\b/.exec(message);
  return codeMatch ? Number(codeMatch[1]) : null;
}

export function isNonRetryableAuthError(err: unknown): boolean {
  const status = extractStatusCode(err);
  const msg = String((err as { message?: unknown })?.message ?? '').toLowerCase();
  if (status === 401 || msg.includes('api key') || msg.includes('unauthenticated')) {
    return true;
  }
  return false;
}

export function isNonRetryableClientError(err: unknown): boolean {
  const status = extractStatusCode(err);
  return isNonRetryableAuthError(err) || status === 400 || status === 403;
}

export function sanitizeAiErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const withoutBody = raw.split(/\bBody:\s*/i)[0].trim();
  const compact = withoutBody.replace(/\s+/g, ' ').slice(0, 220).trim();
  return compact || fallback;
}
