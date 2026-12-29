import type { ClothingCategory } from '../types/domain';

const PLACEHOLDER_MARKER = '<!--magicora-placeholder:v1-->';

const CATEGORY_ICON_PATHS: Record<ClothingCategory, string> = {
  tops: '<path d="M108 82 L134 68 C144 82 176 82 186 68 L212 82 L248 118 L224 146 L206 132 L206 242 L114 242 L114 132 L96 146 L72 118 Z" />',
  jackets:
    '<path d="M104 80 L136 68 L160 112 L184 68 L216 80 L250 124 L224 152 L208 138 L208 244 L166 244 L166 130 L154 130 L154 244 L112 244 L112 138 L96 152 L70 124 Z" />',
  pants:
    '<path d="M114 72 L206 72 L214 248 L174 248 L160 146 L146 248 L106 248 Z" />',
  skirts:
    '<path d="M122 82 L198 82 L232 238 L88 238 Z" /><line x1="142" y1="82" x2="128" y2="238" /><line x1="178" y1="82" x2="192" y2="238" />',
  dresses:
    '<path d="M132 72 L146 72 C152 84 168 84 174 72 L188 72 L202 128 L234 244 L86 244 L118 128 Z" />',
  abayas:
    '<path d="M118 72 L202 72 L242 130 L220 152 L204 136 L224 248 L96 248 L116 136 L100 152 L78 130 Z" /><line x1="160" y1="72" x2="160" y2="248" />',
  sets:
    '<path d="M112 72 L208 72 L228 106 L210 124 L198 114 L198 158 L122 158 L122 114 L110 124 L92 106 Z" /><path d="M122 172 L198 172 L206 248 L172 248 L160 202 L148 248 L114 248 Z" />',
  activewear:
    '<path d="M118 76 L142 76 L146 104 L174 104 L178 76 L202 76 L208 152 L112 152 Z" /><path d="M118 168 L202 168 L208 244 L172 244 L160 198 L148 244 L112 244 Z" />',
  shoes:
    '<path d="M84 198 L124 148 L158 176 L228 186 C238 188 242 198 240 212 L84 212 Z" /><line x1="84" y1="220" x2="240" y2="220" />',
  bags:
    '<path d="M104 122 L216 122 L226 238 L94 238 Z" /><path d="M132 122 C132 82 188 82 188 122" fill="none" />',
  scarves:
    '<path d="M108 92 C108 74 212 74 212 92 L208 156 L192 242 L156 242 L162 160 L124 160 L118 228 L92 228 Z" />',
  jewelry:
    '<circle cx="160" cy="146" r="54" fill="none" /><polygon points="160,192 178,218 160,244 142,218" />',
  accessories:
    '<circle cx="122" cy="160" r="34" fill="none" /><circle cx="198" cy="160" r="34" fill="none" /><line x1="156" y1="160" x2="164" y2="160" />',
};

function toBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64Utf8(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function createCategoryPlaceholder(category: ClothingCategory): {
  dataUrl: string;
  byteSize: number;
} {
  const iconSvg = CATEGORY_ICON_PATHS[category] ?? CATEGORY_ICON_PATHS.tops;
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320">`,
    PLACEHOLDER_MARKER,
    `<rect width="320" height="320" fill="#FAF7F2"/>`,
    `<rect x="18" y="18" width="284" height="284" rx="24" fill="#FFFFFF" stroke="#EADFD6" stroke-width="2"/>`,
    `<g fill="#F4EBE4" stroke="#631722" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${iconSvg}</g>`,
    `<circle cx="256" cy="64" r="6" fill="#C5A36B"/>`,
    `</svg>`,
  ].join('');

  const b64 = toBase64Utf8(svg);
  const dataUrl = `data:image/svg+xml;base64,${b64}`;
  return {
    dataUrl,
    byteSize: new TextEncoder().encode(svg).length,
  };
}

export function isCategoryPlaceholderDataUrl(dataUrl: string): boolean {
  if (!dataUrl || !dataUrl.startsWith('data:image/svg+xml;base64,')) {
    return false;
  }
  try {
    const b64 = dataUrl.slice('data:image/svg+xml;base64,'.length);
    return fromBase64Utf8(b64).includes(PLACEHOLDER_MARKER);
  } catch {
    return false;
  }
}
