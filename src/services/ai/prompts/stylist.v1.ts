import type { Language, StyleMemoryEvent, UserPreferences, WardrobeItem } from '../../../types/domain';

export function buildStylistPromptV1(params: {
  wardrobe: WardrobeItem[];
  mood: string;
  style?: string;
  occasion?: string;
  preferences: UserPreferences;
  memory: StyleMemoryEvent[];
  lang: Language;
}): string {
  const { wardrobe, mood, style, occasion, preferences, memory, lang } = params;
  const catalog = wardrobe.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    color: item.color,
    styleTags: item.styleTags,
    favorite: item.isFavorite,
  }));

  const recentMemory = memory.slice(0, 15).map((m) => ({
    action: m.action,
    itemIds: m.itemIds,
    mood: m.mood,
    style: m.style,
  }));

  const langInstruction =
    lang === 'ar'
      ? 'Write every outfit name and explanation in warm, fashion-aware Arabic.'
      : 'Write every outfit name and explanation in warm, fashion-aware English.';

  return [
    'You are MAGiCORA, a personal luxury fashion stylist.',
    'Create exactly 3 distinct, wearable outfit combinations using ONLY item IDs from the provided wardrobe catalog.',
    'STRICT RULE: Never invent item IDs. Every itemId MUST exactly match an id in the catalog below.',
    'Avoid repeating combinations recently marked as "dislike" in styleMemory, and favor preferences/items marked "love".',
    langInstruction,
    'Keep each explanation warm, encouraging, and 1 to 2 sentences explaining why it fits the mood.',
    '',
    `Requested feeling (Magic Mood): ${mood}`,
    style ? `Requested style direction: ${style}` : '',
    occasion ? `Occasion: ${occasion}` : '',
    preferences.gender && preferences.gender !== 'unspecified'
      ? `User styling profile: ${preferences.gender === 'female' ? 'Womenswear' : 'Menswear'}`
      : '',
    preferences.heightCm || preferences.weightKg
      ? `User proportions (optional): ${preferences.heightCm ? `${preferences.heightCm} cm` : ''}${preferences.heightCm && preferences.weightKg ? ', ' : ''}${preferences.weightKg ? `${preferences.weightKg} kg` : ''} (favor flattering garment lengths and cuts)`
      : '',
    `User Magic DNA preferences: ${JSON.stringify(preferences)}`,
    `Recent Style Memory: ${JSON.stringify(recentMemory)}`,
    `User Wardrobe Catalog: ${JSON.stringify(catalog)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export const STYLIST_RESPONSE_SCHEMA_V1 = {
  type: 'object',
  properties: {
    outfits: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          itemIds: {
            type: 'array',
            items: { type: 'string' },
          },
          explanation: { type: 'string' },
        },
        required: ['name', 'itemIds', 'explanation'],
      },
    },
  },
  required: ['outfits'],
};
