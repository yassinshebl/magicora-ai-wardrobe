import { GoogleGenAI } from '@google/genai';
import {
  CLOTHING_CATEGORIES,
  STYLE_TAGS,
  type ClothingCategory,
  type Language,
  type StyleMemoryEvent,
  type UserPreferences,
  type WardrobeItem,
} from '../../types/domain';
import {
  TEXT_MODEL_FALLBACKS,
  getActiveTextModel,
  getApiKey,
  incrementSessionUsage,
} from '../settings/settingsStorage';
import {
  buildFallbackChain,
  isNonRetryableAuthError,
  isNonRetryableClientError,
  parseDataUrlBase64,
  sanitizeAiErrorMessage,
  validateGroundedItemIds,
} from './grounding';
import { STYLIST_RESPONSE_SCHEMA_V1, buildStylistPromptV1 } from './prompts/stylist.v1';
import { RECREATE_RESPONSE_SCHEMA_V1, buildRecreatePromptV1 } from './prompts/recreate.v1';
import {
  CLOSET_SCAN_RESPONSE_SCHEMA_V1,
  buildClosetPhotoScanPromptV1,
  buildTextToClothingPromptV1,
} from './prompts/closetScan.v1';

const TEXT_TIMEOUT_MS = 35_000;

export interface GeneratedOutfitSuggestion {
  name: string;
  itemIds: string[];
  explanation: string;
}

export interface MagicMoodResult {
  outfits: GeneratedOutfitSuggestion[];
  modelUsed: string;
}

export interface RecreateLookResult {
  lookName: string;
  summary: string;
  matchedItemIds: string[];
  alternativeItemIds: string[];
  missingPieces: string[];
  modelUsed: string;
}

export interface DetectedClosetPiece {
  suggestedName: string;
  category: ClothingCategory;
  primaryColor: string;
  styleTags: string[];
  visualDescription: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseJsonSafe<T>(raw: string | null | undefined): T {
  const text = (raw ?? '').trim();
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned) as T;
}

async function runTextInteractionWithFallback<T>(params: {
  apiKey?: string;
  input: unknown;
  schema?: Record<string, unknown>;
  retryDelayMs?: number;
}): Promise<{ data: T; modelUsed: string }> {
  const apiKey = params.apiKey?.trim() || getApiKey();
  if (!apiKey) {
    throw new Error('Missing Gemini API key. Please check your studio configuration.');
  }

  const models = buildFallbackChain(getActiveTextModel(), TEXT_MODEL_FALLBACKS);
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: TEXT_TIMEOUT_MS },
  });

  let lastError: unknown = null;
  const baseDelay = params.retryDelayMs ?? 600;

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const request: Record<string, unknown> = {
          model,
          input: params.input,
        };
        if (params.schema) {
          request.response_format = {
            type: 'text',
            mime_type: 'application/json',
            schema: params.schema,
          };
        }

        const interaction = await ai.interactions.create(
          request as Parameters<typeof ai.interactions.create>[0],
        );
        incrementSessionUsage('text');

        const rawText = (interaction as { output_text?: string | null }).output_text;
        const parsed = params.schema ? parseJsonSafe<T>(rawText) : (rawText as T);
        return { data: parsed, modelUsed: model };
      } catch (err) {
        lastError = err;
        if (isNonRetryableAuthError(err)) {
          throw new Error('Invalid Gemini API key. Please check your studio configuration.');
        }
        if (isNonRetryableClientError(err)) {
          throw new Error(
            sanitizeAiErrorMessage(err, 'Request rejected by Gemini API. Please try again.'),
          );
        }
        if (attempt === 0) {
          await sleep(baseDelay * (attempt + 1));
        }
      }
    }
  }

  throw new Error(
    sanitizeAiErrorMessage(
      lastError,
      'Gemini models are currently busy. Please try again in a moment.',
    ),
  );
}

export async function generateMagicMoodOutfits(params: {
  wardrobe: WardrobeItem[];
  mood: string;
  style?: string;
  occasion?: string;
  preferences: UserPreferences;
  memory: StyleMemoryEvent[];
  lang: Language;
  retryDelayMs?: number;
}): Promise<MagicMoodResult> {
  const prompt = buildStylistPromptV1(params);
  const { data, modelUsed } = await runTextInteractionWithFallback<{
    outfits?: Array<{ name?: string; itemIds?: unknown; explanation?: string }>;
  }>({
    input: prompt,
    schema: STYLIST_RESPONSE_SCHEMA_V1,
    retryDelayMs: params.retryDelayMs,
  });

  const rawOutfits = Array.isArray(data?.outfits) ? data.outfits : [];
  const grounded: GeneratedOutfitSuggestion[] = rawOutfits
    .map((entry, idx) => ({
      name: (String(entry.name ?? '').trim() || `Look ${idx + 1}`).slice(0, 120),
      itemIds: validateGroundedItemIds(entry.itemIds, params.wardrobe).slice(0, 15),
      explanation: String(entry.explanation ?? '').trim().slice(0, 800),
    }))
    .filter((entry) => entry.itemIds.length > 0)
    .slice(0, 3);

  return { outfits: grounded, modelUsed };
}

export async function recreateLookFromImage(params: {
  inspirationDataUrl: string;
  wardrobe: WardrobeItem[];
  lang: Language;
  retryDelayMs?: number;
}): Promise<RecreateLookResult> {
  const { mimeType, data } = parseDataUrlBase64(params.inspirationDataUrl);
  const { data: parsed, modelUsed } = await runTextInteractionWithFallback<{
    lookName?: string;
    summary?: string;
    matchedItemIds?: unknown;
    alternativeItemIds?: unknown;
    missingPieces?: unknown;
  }>({
    input: [
      { type: 'text', text: buildRecreatePromptV1(params.wardrobe, params.lang) },
      { type: 'image', mime_type: mimeType, data },
    ],
    schema: RECREATE_RESPONSE_SCHEMA_V1,
    retryDelayMs: params.retryDelayMs,
  });

  return {
    lookName: (String(parsed?.lookName ?? '').trim() || 'Recreated Look').slice(0, 120),
    summary: String(parsed?.summary ?? '').trim().slice(0, 800),
    matchedItemIds: validateGroundedItemIds(parsed?.matchedItemIds, params.wardrobe).slice(0, 15),
    alternativeItemIds: validateGroundedItemIds(parsed?.alternativeItemIds, params.wardrobe).slice(0, 15),
    missingPieces: Array.isArray(parsed?.missingPieces)
      ? parsed.missingPieces.map((s) => String(s).trim()).filter(Boolean).slice(0, 15)
      : [],
    modelUsed,
  };
}

function normalizeDetectedItems(
  rawItems: Array<{
    suggestedName?: unknown;
    category?: unknown;
    primaryColor?: unknown;
    styleTags?: unknown;
    visualDescription?: unknown;
  }>,
  maxItems = 15,
): DetectedClosetPiece[] {
  return rawItems.slice(0, maxItems).map((raw) => {
    const validCategory: ClothingCategory = CLOTHING_CATEGORIES.includes(
      raw?.category as ClothingCategory,
    )
      ? (raw.category as ClothingCategory)
      : 'tops';
    const validTags = Array.isArray(raw?.styleTags)
      ? Array.from(
          new Set(
            raw.styleTags.filter((tag): tag is string =>
              (STYLE_TAGS as readonly string[]).includes(String(tag)),
            ),
          ),
        )
      : [];
    const suggestedName = (String(raw?.suggestedName ?? '').trim() || 'Wardrobe Piece').slice(
      0,
      120,
    );
    const primaryColor = String(raw?.primaryColor ?? '').trim().slice(0, 60);
    const rawDesc = String(raw?.visualDescription ?? '').trim();
    const visualDescription = (
      rawDesc || `${primaryColor ? `${primaryColor} ` : ''}${suggestedName} (${validCategory})`
    ).slice(0, 400);

    return {
      suggestedName,
      category: validCategory,
      primaryColor,
      styleTags: validTags.length > 0 ? validTags.slice(0, 3) : ['classic'],
      visualDescription,
    };
  });
}

export async function detectClosetPiecesFromPhoto(
  imageDataUrl: string,
  lang: Language,
  options: { hint?: string; retryDelayMs?: number } = {},
): Promise<DetectedClosetPiece[]> {
  const { mimeType, data } = parseDataUrlBase64(imageDataUrl);
  const { data: parsed } = await runTextInteractionWithFallback<{
    items?: Array<{
      suggestedName?: unknown;
      category?: unknown;
      primaryColor?: unknown;
      styleTags?: unknown;
      visualDescription?: unknown;
    }>;
  }>({
    input: [
      { type: 'text', text: buildClosetPhotoScanPromptV1(lang, options.hint) },
      { type: 'image', mime_type: mimeType, data },
    ],
    schema: CLOSET_SCAN_RESPONSE_SCHEMA_V1,
    retryDelayMs: options.retryDelayMs,
  });

  return normalizeDetectedItems(Array.isArray(parsed?.items) ? parsed.items : [], 15);
}

export async function describeClothingPiecesFromText(
  userText: string,
  lang: Language,
  options: { retryDelayMs?: number } = {},
): Promise<DetectedClosetPiece[]> {
  const trimmed = userText.trim();
  if (!trimmed) return [];

  const { data: parsed } = await runTextInteractionWithFallback<{
    items?: Array<{
      suggestedName?: unknown;
      category?: unknown;
      primaryColor?: unknown;
      styleTags?: unknown;
      visualDescription?: unknown;
    }>;
  }>({
    input: buildTextToClothingPromptV1(trimmed, lang),
    schema: CLOSET_SCAN_RESPONSE_SCHEMA_V1,
    retryDelayMs: options.retryDelayMs,
  });

  return normalizeDetectedItems(Array.isArray(parsed?.items) ? parsed.items : [], 15);
}
