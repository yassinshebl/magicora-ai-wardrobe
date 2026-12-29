import type { Language, WardrobeItem } from '../../../types/domain';

export function buildRecreatePromptV1(wardrobe: WardrobeItem[], lang: Language): string {
  const catalog = wardrobe.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    color: item.color,
    styleTags: item.styleTags,
  }));

  const langInstruction =
    lang === 'ar'
      ? 'Write lookName, summary, and missingPieces in warm, natural Arabic.'
      : 'Write lookName, summary, and missingPieces in warm, natural English.';

  return [
    'You are MAGiCORA, an intelligent personal fashion stylist.',
    'Inspect the inspiration outfit image carefully: identify its garments, colors, silhouette, and vibe.',
    'Then recreate the closest possible version using ONLY item IDs that exist in the user wardrobe catalog below.',
    'STRICT RULE: Never invent item IDs. matchedItemIds and alternativeItemIds MUST contain only exact ids from the catalog.',
    'List any important piece from the inspiration image that is missing from the user catalog under missingPieces.',
    langInstruction,
    '',
    `User Wardrobe Catalog: ${JSON.stringify(catalog)}`,
  ].join('\n');
}

export const RECREATE_RESPONSE_SCHEMA_V1 = {
  type: 'object',
  properties: {
    lookName: { type: 'string' },
    summary: { type: 'string' },
    matchedItemIds: {
      type: 'array',
      items: { type: 'string' },
    },
    alternativeItemIds: {
      type: 'array',
      items: { type: 'string' },
    },
    missingPieces: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['lookName', 'summary', 'matchedItemIds', 'alternativeItemIds', 'missingPieces'],
};
