# MAGiCORA - Design Document (Demo v1)

**Date:** 2026-12-27
**Status:** Approved (2026-12-27)
**Product:** MAGiCORA - AI Virtual Wardrobe & Try-On (Mobile-First PWA)
**Primary Viewport:** 360 x 800 px (responsive for desktop)
**Target Users (v1):** 2 private users (allowlisted by email)
**Launch Languages:** English (LTR) + Arabic (RTL)

---

## 1. Intent and the Why

MAGiCORA is a personal luxury fashion studio built as a mobile-first PWA. The goal of Demo v1 is to create a real, daily-usable digital wardrobe and AI Virtual Try-On experience for 2 private users on Firebase's free Spark plan, with zero paid backend infrastructure, while establishing a clean visual and technical foundation that can later evolve into a public fashion-tech product in Egypt.

Instead of feeling like a generic AI dashboard or a disconnected collection of mini-tools, MAGiCORA should feel like a calm, high-editorial boutique stylist that knows what is in your closet, understands how you want to feel, helps you recreate inspiration looks from clothes you already own, and lets you preview outfits on yourself before getting dressed.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals (Demo v1)
- Authenticate strictly 2 allowed Google accounts via Firebase Google Sign-In and enforce complete per-user privacy in Firestore Security Rules.
- Store all user avatars, clothing items, saved outfits, try-on renders, and style memory strictly in Firestore (no Firebase Storage) by compressing every image client-side under 350 KB.
- Deliver the Burgundy and Warm Beige editorial visual identity inspired by `inspirations/` with a clean CSS design-token system so logo and brand updates can be swapped without rewriting components.
- Support full bilingual English (LTR) and Arabic (RTL) across UI copy and AI explanations.
- Unify **Manual Outfit Builder**, **Magic Mood** (3 outfits per request), and **Recreate This Look** (Pinterest/Instagram screenshot matching) on top of one shared Wardrobe + Style Memory + Gemini intelligence layer.
- Render **Magic Mirror Virtual Try-On** using `@google/genai` (`gemini-nano-banana-2.1`) with favorite/save to Firestore and client-side **MAGiCORA watermarked** image download.
- Store the user's Gemini API key strictly in browser `localStorage` via a Settings modal (no backend server required).
- Verify the upload flow, responsive layout, and zero console errors locally in Chrome DevTools mobile emulation (360 x 800).

### Non-Goals (Deferred to v1.5+ in `IDEAS.md`)
- Cross-user Partner Styling ("Style My Partner" via invite/referral code) -> deferred to v1.5 so v1 Firestore rules remain strictly single-owner private.
- Magic Suitcase (travel weather API + packing checklist) -> deferred to v1.5.
- Smart Shopping ("Before You Buy" product URL scraping + duplicate detector + wishlist) -> deferred to v1.5.
- Color Lab / interactive color wheel, Outfit Calendar, Dark Mode, Community features, and paid subscription billing -> deferred to v1.5 / Future Launch.
- Server-side API proxy or paid Cloud Functions -> deferred to Public Launch phase.

### Anti-Goals (Failure Modes to Avoid)
- Recommending clothing items the user does not actually own.
- Repeatedly suggesting the exact same outfit combinations while ignoring user dislikes/likes.
- Cluttered AI-dashboard styling, neon colors, oversized pill buttons, or heavy glassmorphism.
- Hard dependency on any local machine or local server (for example, local n8n must remain strictly optional so the hosted PWA works 24/7 from phones).
- Saving uncompressed images that break Firestore's 1 MiB document limit or leaking API keys into Git, logs, or Firestore.

---

## 3. Approaches Considered

We evaluated three approaches for Demo v1:

1. **Approach 1: Lean Core Demo**
   - Auth, Wardrobe gallery, Manual + basic AI Stylist, Virtual Try-On, English-only.
   - *Trade-off:* Fastest to ship, but omits the signature emotional features (Magic Mood, Recreate This Look, Style Memory) and confirmed Arabic/English bilingual requirement.

2. **Approach 2: MAGiCORA "Signature Magic" Demo (Selected)**
   - React + Vite + TypeScript + Tailwind CSS + `vite-plugin-pwa` on Firebase Hosting Spark + Firestore + client-side `@google/genai`.
   - Includes all 5 core requirements PLUS Magic Mood (3 looks), Recreate This Look (screenshot upload), lightweight Style Memory, bilingual EN/AR (LTR/RTL), favorite looks, and MAGiCORA-watermarked downloads, all sharing one reusable Outfit Composition and Gemini service layer.
   - *Trade-off:* Slightly broader than Approach 1, controlled by reusing shared components and breaking implementation into 5 small, actionable plans. Delivers the complete demo vision for both co-creators without over-engineering or needing a paid backend.

3. **Approach 3: Full 4-Pillar Demo (Adds Magic Suitcase + Smart Shopping + Partner Styling)**
   - Everything in Approach 2 plus weather travel packing, shopping link comparison, and cross-user rules.
   - *Trade-off:* Too many screens and external dependencies for v1, and client-side scraping of store links hits browser CORS limits without a backend proxy. Better built as Phase 2 after v1 is verified with real closet photos.

---

## 4. Brand and Visual Design System (Burgundy & Warm Beige)

Derived directly from the 3 editorial fashion references in `inspirations/` (combining AVELINE's deep burgundy + cream elegance with ELANORA and Maison Claire's airy warm beige minimalism).

### 4.1 Color Tokens (Approved from `inspirations/magicora_app_design_mockup_color_tokens.html`)

| Token | Value | Usage |
| --- | --- | --- |
| `--color-burgundy` | `#631722` | Primary Burgundy accent (buttons, active nav, brand wordmark) |
| `--color-burgundy-dark` | `#4B1019` | Primary headings, hover/active states, dark text |
| `--color-ivory` | `#F9F5F0` | Main warm ivory-beige canvas |
| `--color-beige` | `#EDE4DA` | Secondary beige chips, banners, subtle image backdrops |
| `--color-card` | `#FFFFFF` | Pure white cards, modals, input surfaces |
| `--color-gold` | `#C5A36B` | Champagne gold for subtle sparkles, nav active bar, and watermark accents (never long body text) |
| `--text-primary` | `var(--color-burgundy-dark)` | Primary editorial and UI text |
| `--text-secondary` | `#6E5659` | Supporting descriptions and labels |
| `--text-muted` | `#968184` | Subtle metadata and helper text |
| `--border-subtle` | `color-mix(in srgb, var(--color-gold) 24%, var(--color-beige))` | Warm champagne-tinted card borders |
| `--border-soft` | `var(--color-beige)` | Soft section dividers |
| `--shadow-card` | `0 10px 28px -10px color-mix(in srgb, var(--color-burgundy-dark) 12%, transparent)` | Soft luxury card elevation |
| `--color-success` | `#4D7358` | Muted olive-sage success states |
| `--color-error` | `#B23A48` | Error banners and validation states |

### 4.2 Typography & Direction
- **Headings / Brand Wordmark (EN):** `Cormorant Garamond` (weights 500, 600, plus italic for refined editorial emphasis).
- **Body / UI (EN):** `Inter` (weights 400, 500, 600).
- **Arabic UI & Headings (AR):** `IBM Plex Sans Arabic` (weights 400, 500, 600).
- Loaded via Google Fonts with clean fallback stacks.
- All layout spacing uses Tailwind logical utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`) with `<html dir="ltr|rtl" lang="en|ar">` switched dynamically.

### 4.3 Components, Logo & Imagery Rules
- **Logo (Placeholder Ready to Swap):** Custom clean SVG component (`<MagicoraLogo />`) showing an elegant arched wardrobe emblem with a delicate gold sparkle and `MAGiCORA` serif wordmark. PWA icons use a crisp 1:1 burgundy or warm-ivory badge with a gold `M` monogram + sparkle, recognizable at 48 x 48 px.
- **Buttons:** Refined rectangular/softly rounded (`10px` radius, `48px` height, `600` weight). Primary = solid Burgundy `#631722` with crisp white text; Secondary = transparent with 1px `#E6DDD3` border; AI Magic button = subtle Burgundy-to-Rose gradient (`#631722` -> `#8A2838`) with a small champagne gold sparkle icon. Avoid oversized pill buttons.
- **Cards & Ratios:** `14px-16px` card radius, crisp white surface, subtle 1px `#E6DDD3` border, whisper-soft shadow. Clothing items, avatar photos, outfit collages, and try-on renders use a consistent **3:4 portrait aspect ratio** with clean `object-contain` or centered framing.
- **Icons:** `lucide-react` with consistent `1.75px` stroke width (`20px-22px`).
- **Editorial Accents:** Thin hairline divider lines framing section titles (like `─── My Wardrobe ───`), circular beige category thumbnails on Home/Wardrobe, and subtle transitions respecting `prefers-reduced-motion`.

---

## 5. Technical Architecture & Constraints

### 5.1 Frontend & PWA Stack
- **Framework:** React 19 + TypeScript + Vite + Tailwind CSS v4 (or v3 with CSS variable theme tokens).
- **Routing / Navigation:** Client-side state/React Router SPA with Firebase Hosting rewrite (`** -> /index.html`).
- **PWA:** `vite-plugin-pwa` generating `manifest.webmanifest` (`display: "standalone"`, `background_color: "#F9F5F0"`, `theme_color: "#631722"`, 192x192 & 512x512 icons) and a service worker that caches static app shell assets and provides an offline fallback screen while explicitly **not** caching private Firestore or Gemini API payloads.
- **Zero-Backend Hosting:** Firebase Hosting (Spark plan). Environment config for Firebase Web SDK (`VITE_FIREBASE_*` public client config keys) stored in `.env` (gitignored) with `.env.example` committed.

### 5.2 Authentication, Swappable Data Adapter & Firestore Security
- **Sign-In:** Firebase Auth modular SDK with **Google Sign-In** (`GoogleAuthProvider`, `signInWithPopup` with graceful fallback to `signInWithRedirect` if popups are blocked in mobile standalone PWA mode).
- **2-User Access Control (Privacy-Safe, Zero Emails in Git):**
  - Enforced server-side inside `firestore.rules` (authored by the `firestore-rules-author` specialist subagent) using an admin-only Firestore allowlist collection `allowedUsers/{email}` (zero client writes permitted; Yassin adds the 2 emails once in Firebase Console):
    1. `request.auth != null && request.auth.token.email_verified == true`
    2. `exists(/databases/$(database)/documents/allowedUsers/$(request.auth.token.email))`
    3. `request.auth.uid == userId` (strict private per-user isolation for v1)
    4. Document field types, required keys, and string/payload size caps (preventing oversized writes).
  - Client-side UI also detects Firestore `permission-denied` (or missing allowlist entry) and shows a polite "Private Beta Access" screen with a Sign Out button rather than crashing.
- **Swappable Auth & Storage Adapter (`Firebase` + `Local Demo`):**
  - App accesses Auth and Data through a clean repository interface (`src/services/data/`).
  - When `VITE_FIREBASE_*` env vars are configured, the app runs live against Firebase Auth + Firestore (and deploys cleanly to `https://<project-id>.web.app` on Firebase Hosting Spark so both users can test remotely from their phones).
  - When Firebase env vars are absent (or `?demo=1` is enabled locally), a local Demo/Mock adapter backed by IndexedDB/`localStorage` lets us test every screen, image compression/upload flow, outfit builder, RTL/LTR layout, and Chrome DevTools `360 x 800` verification cleanly with zero credentials required.

### 5.3 Client-Side Image Compression & Firestore Budget
- Firestore has a hard **1 MiB** limit per document, and Base64 encoding adds ~33% overhead.
- **Compression Pipeline (`src/utils/imageCompression.ts`):**
  - Accepts File/Blob from camera, gallery, or generated Try-On output.
  - Resizes proportionally via HTML5 Canvas (max dimension `1024px` for avatar/try-on, `900px` for wardrobe items).
  - Encodes to `image/webp` (with automatic `image/jpeg` fallback if a browser lacks WebP canvas export), iteratively stepping quality down (`0.82 -> 0.72 -> 0.62 -> 0.50`) until raw binary size is **strictly `< 300 KB`** (so the Base64 data URL is guaranteed `<= 410 KB`, leaving >550 KB safety margin under Firestore's 1 MiB limit).
  - Every image is stored in its own document (never bundling multiple Base64 images into one outfit document; outfits reference `itemIds: string[]`).

### 5.4 Firestore Data Model

```text
allowedUsers/{email}            // Admin-only (seeded via Firebase Console, no client writes)
  active: true
  label?: string                // Optional note (e.g. "co-founder")

users/{uid}
  displayName: string
  email: string
  language: "en" | "ar"
  onboardingCompleted: boolean
  preferences: {
    favoriteColors: string[]
    preferredStyles: string[]
    preferredFit: string
  }
  updatedAt: Timestamp

users/{uid}/avatars/primary
  imageDataUrl: string          // compressed < 300KB raw (< 410KB Base64)
  byteSize: number
  consentAcceptedAt: Timestamp  // explicit user consent for AI try-on
  updatedAt: Timestamp

users/{uid}/wardrobe/{itemId}
  name: string                  // e.g. "Cream Knit Cardigan"
  category: "tops" | "jackets" | "pants" | "shoes" | "bags" | "jewelry"
  color: string                 // e.g. "Beige", "Burgundy"
  styleTags: string[]           // e.g. ["classic", "vintage", "casual"]
  imageDataUrl: string          // compressed < 300KB raw
  byteSize: number
  isFavorite: boolean
  createdAt: Timestamp

users/{uid}/outfits/{outfitId}
  name: string
  itemIds: string[]             // references users/{uid}/wardrobe/{itemId}
  source: "manual" | "magic-mood" | "recreate"
  mood?: string
  style?: string
  occasion?: string
  explanation?: string          // stored in language generated
  isFavorite: boolean
  createdAt: Timestamp

users/{uid}/looks/{lookId}
  outfitId?: string
  itemIds: string[]
  resultImageDataUrl: string    // compressed Try-On render < 320KB raw
  byteSize: number
  modelUsed: string
  isFavorite: boolean
  createdAt: Timestamp

users/{uid}/styleMemory/{eventId}
  action: "love" | "dislike" | "swap" | "save"
  itemIds: string[]
  mood?: string
  style?: string
  note?: string
  createdAt: Timestamp
```

### 5.5 Shared Gemini Intelligence Layer (`@google/genai` >= 3.8.0)
All AI operations live behind a clean `src/services/ai/` service boundary (so migrating to a backend proxy for future public launch only replaces this module).

- **API Key Management & Reliable Model Fallbacks:** Stored in `localStorage` (`magicora_gemini_api_key`), masked in Settings, never sent to Firestore, never logged. Because newer Gemini 4 and flagship image models can frequently be busy or time out, Settings provides **Save**, **Test Connection**, **Remove Key**, **Text/Vision Model Selector** (default `gemini-3.5-flash-lite` for high speed and uptime, with automatic fallback chain `primary -> gemini-3.1-flash-lite -> gemini-4-hydrogen` plus custom model ID input), and **Try-On Image Model Selector** (default `gemini-nano-banana-2.1`, with automatic fallback chain `primary -> gemini-3.1-flash-image -> gemini-3.1-flash-lite-image` plus optional `gemini-nano-banana-3` or custom model ID).
- **Reliability & Craft (Engineering Patterns):**
  - **Versioned prompts** in `src/services/ai/prompts/` (`tagging.v1.ts`, `stylist.v1.ts`, `recreate.v1.ts`, `tryon.v1.ts`).
  - **Explicit timeouts & automatic model fallback:** `35_000 ms` timeout on text/vision calls and `90_000 ms` timeout on Try-On image calls, with exponential backoff retry on transient `429`/`503`/timeout errors and automatic fallback to the next model in the chain before surfacing an error (never retrying `400`/`401`/`403`).
  - **In-flight request lock** preventing duplicate Try-On or Stylist calls on double-taps.
  - **Strict Wardrobe Grounding Guard:** Every AI Stylist and Recreate response uses `ai.interactions.create(...)` with `response_format: { type: 'text', mime_type: 'application/json', schema }`. Returned `itemIds` are validated strictly against the user's real Firestore wardrobe IDs before rendering, filtering out any hallucinated IDs.
  - **Usage transparency:** Lightweight local session call counter in Settings so users can keep track of API usage (especially paid-tier Try-On image calls).

#### AI Operations
1. **Clothing Auto-Tagging (`gemini-3.5-flash-lite` default + fallback chain):** On upload, optionally sends the compressed clothing image and returns structured JSON `{ suggestedName, category, primaryColor, styleTags[] }` in the active language. User reviews/edits before saving.
2. **Magic Mood / AI Stylist (`gemini-3.5-flash-lite` default + fallback chain):** Sends compact text catalog of the user's wardrobe (`id, name, category, color, styleTags`), the user's Magic DNA preferences, and the latest 20 Style Memory events (loves, dislikes, recent saved combos to avoid repeating). Requests **exactly 3 distinct outfits** matching the selected mood + optional style/occasion + active language (`en` or `ar`), each with a warm 1-2 sentence explanation.
3. **Recreate This Look (`gemini-3.5-flash-lite` default + fallback chain):** Sends the user's uploaded inspiration screenshot (compressed in memory, not permanently stored) + compact wardrobe catalog. Returns structured JSON: detected pieces in the inspiration image, best matching owned `itemIds`, optional close alternative `itemIds`, and a clean list of missing pieces the user does not own yet.
4. **Magic Mirror Virtual Try-On (`gemini-nano-banana-2.1` default + fallback chain):** Sends the user's base avatar image + each selected garment image as inline base64 image blocks in `input: [...]` along with a fashion-editorial virtual try-on prompt preserving the user's face, body proportions, and garment fidelity, requesting `response_format: { type: 'image', aspect_ratio: '3:4' }`, and reading `interaction.output_image`.
   - *Graceful Error Handling:* If the user's API key is free-tier or returns a billing/quota error on image generation, show a clear, friendly message explaining that Nano Banana image generation requires a paid-tier Gemini API key in Google AI Studio.

### 5.6 Branded Watermark Export (Client-Side Canvas)
- When downloading a Try-On look from Magic Mirror or Saved Looks, `src/utils/watermark.ts` draws the generated portrait onto an HTML5 Canvas and composites a refined, subtle editorial watermark in the bottom corner: champagne-ivory `MAGiCORA` serif wordmark + tiny sparkle + muted `AI PREVIEW` micro-label over a gentle dark-burgundy scrim for readability. Zero external libraries or server calls needed.

### 5.7 Optional Local n8n Companion Hook (Non-Blocking)
- To showcase Yassin's n8n workflow automation skills without breaking the zero-backend hosted PWA:
  - Settings includes an optional **Automation Webhook (n8n)** section (collapsed by default, URL stored in `localStorage`).
  - When configured, saving or favoriting an outfit/look sends a fire-and-forget JSON metadata payload (`event`, `outfitName`, `mood`, `colors`, `itemCount`, `timestamp` — no images or API keys) to the webhook URL.
  - Repo includes an importable starter workflow JSON (`n8n/magicora-style-digest.json`) and short setup note showing how to run it in local n8n (e.g., logging weekly style patterns or sending a Telegram/WhatsApp digest). If no webhook URL is set, nothing is ever called.

---

## 6. Screen-by-Screen UX Architecture (360 x 800 Mobile-First)

### Bottom Navigation (5 Fixed Tabs, Safe-Area Aware)
| Tab | EN Label | AR Label | Lucide Icon | Purpose |
| --- | --- | --- | --- | --- |
| 1 | Home | الرئيسية | `Home` | Editorial dashboard, quick mood chips, recent favorite looks |
| 2 | Wardrobe | دولابي | `Shirt` | 6-category closet gallery, search/filter, Add Clothes FAB |
| 3 | Stylist | المنسّق | `Sparkles` | Subtle burgundy-gold emphasized tab: Manual, Magic Mood, Recreate |
| 4 | Try-On | المرآة | `ScanFace` | Magic Mirror virtual try-on, before/after, watermarked download |
| 5 | Profile | حسابي | `UserRound` | Avatar setup, Magic DNA preferences, Saved Looks, Settings modal |

### Screen Details
1. **Welcome / Sign-In Screen:** Centered `<MagicoraLogo />`, EN/AR toggle pill top-end, editorial headline *"Your Style. Your Magic."*, brief warm intro, Burgundy `Continue with Google` button, subtle privacy note.
2. **First-Time Onboarding Sheet (Quick 2-Step):** Step 1: Choose language (English / العربية) & favorite style tags. Step 2: Optional Gemini API key paste (with "Add Later" button so users can explore wardrobe upload immediately).
3. **Home Dashboard:** Warm greeting (`Good morning, [Name]`), quick Magic Mood horizontal feeling chips (tap a mood -> jumps directly to Stylist with that mood pre-selected), 2x2 editorial feature cards (`My Wardrobe`, `Magic Mood`, `Recreate a Look`, `Magic Mirror`), and horizontal strip of recent Favorite Looks.
4. **Wardrobe Gallery:** Sticky header `My Wardrobe`, horizontal scrollable circular/chip category filter (`All`, `Tops`, `Jackets`, `Pants`, `Shoes`, `Bags`, `Jewelry`), optional favorite filter toggle, 2-column `3:4` grid at 360px (scales cleanly to 3-4 cols on desktop), heart favorite button per card, tap card to view/edit/delete. Floating Burgundy `+ Add Clothes` button opens an upload sheet supporting camera, gallery, and multi-image selection, showing live compression size (`e.g. 184 KB`), optional "Auto-Fill with AI" button (when API key is set), and editable name, category, color, and style tags.
5. **Stylist ("Create Your Look"):** Clean segmented switcher for **Manual**, **Magic Mood**, and **Recreate**.
   - *Manual:* Tap category slots (Tops, Jackets, Pants, Shoes, Bags, Jewelry) to pick owned items into a clean visual composition board.
   - *Magic Mood:* Select feeling chip + optional style/occasion -> `Generate 3 Looks` button -> displays 3 swipeable/stacked editorial outfit cards with explanations.
   - *Recreate:* Upload Pinterest/Instagram screenshot -> `Match My Wardrobe` -> displays breakdown of matched owned items, alternatives, and missing pieces in the same editable outfit card.
   - *Shared Outfit Action Bar on every look:* `Love` / `Not my style` (updates Style Memory), `Swap Item` (bottom sheet listing owned pieces in that category), `Remove Item`, `Save Look`, and `Try This Look` (loads directly into Magic Mirror).
6. **Magic Mirror (Virtual Try-On):**
   - Shows active Avatar card (or prompt to upload full-body avatar photo) + selected outfit items strip (with option to choose from Saved Outfits).
   - First-time privacy consent checkbox ("I consent to sending my photo and selected clothes to Google Gemini using my personal API key").
   - Burgundy-gradient `Try This Look` button -> shimmer/sparkle loading overlay (*"A little magic is happening..."*).
   - Result view: 3:4 portrait render with `AI Preview` badge, **Before / After toggle**, `Favorite`, `Save to My Looks`, `Download (MAGiCORA)`, `Delete`, and `Try Another Outfit`.
7. **Profile & Settings Modal:**
   - Profile tab shows Avatar management (upload/replace/remove), Magic DNA (editable favorite colors, styles, preferred fit), Saved Outfits & Favorite Looks gallery, and Style Memory count + Reset Memory button.
   - Settings modal (top-end gear icon) has 4 crisp sections: **Account** (name, email, sign out), **AI Settings** (masked Gemini API key, Test Connection, Remove Key, Try-On model picker, session usage count), **Preferences** (Language EN/AR), and **Optional Automation** (n8n Webhook URL + Test).

---

## 7. Modular Implementation Roadmap (5 Actionable Plans)

Per the owner's request to divide the build into smaller, clear plans so nothing gets forgotten or lost, implementation will be split into 5 sequential plans:

1. **Plan 1: Foundation, Design Tokens, i18n (EN/AR RTL) & PWA Shell**
   - Scaffold Vite + React + TypeScript + Tailwind CSS + `vite-plugin-pwa`, Burgundy/Beige tokens, fonts, `<MagicoraLogo />`, EN/AR dictionary + RTL support, 5-tab mobile layout shell, and Vitest test setup.
2. **Plan 2: Firebase Integration, Swappable Local Demo Adapter, Google Sign-In & Firestore Security Rules**
   - Firebase Web config, clean Auth & Data repository interface (real Firebase adapter + local Demo adapter for credential-free local testing), Google Sign-In (`signInWithPopup` + redirect fallback), Welcome & Onboarding flow, Settings modal (`localStorage` Gemini API key + model selectors + optional n8n webhook), and privacy-safe `firestore.rules` (`allowedUsers/{email}`) authored via `firestore-rules-author` subagent.
3. **Plan 3: Client-Side Compression, Avatar Profile & Digital Wardrobe Gallery**
   - Image compression pipeline (`< 300 KB` WebP/JPEG) with unit tests, Avatar upload/replace/remove with consent tracking, Wardrobe CRUD in Firestore, 6-category gallery, multi-image upload, and optional Gemini auto-tagging.
4. **Plan 4: Shared Gemini Intelligence Layer & Unified Stylist**
   - `@google/genai` service with versioned prompts, retry/backoff, and grounding guard; Style Memory service; Manual Outfit Builder; Magic Mood (3 looks); Recreate This Look (screenshot matching); reusable Swap/Remove/Love/Dislike/Save actions; Home Dashboard wiring.
5. **Plan 5: Magic Mirror Virtual Try-On, Watermarked Export, n8n Template, 360x800 Verification & Remote Firebase Deploy Guide**
   - `gemini-nano-banana-2.1` Virtual Try-On flow, Before/After toggle, Saved Looks gallery, Canvas MAGiCORA watermarked download, optional n8n starter workflow JSON (`n8n/magicora-style-digest.json`), full build & Vitest check, live Chrome DevTools mobile emulation (`360 x 800`) verification of upload flow, responsive layout, RTL/LTR, and zero console errors, plus ready-to-run `firebase.json` + Firebase Hosting Spark deployment steps so both users can test remotely on their phones at `https://<project-id>.web.app`.

---

## 8. Left to the Builder

The following implementation details are intentionally left to the engineering plan and builder:
- Exact Vite/Tailwind v4 vs v3 configuration and folder layout inside `src/`.
- Exact copy refinements for Arabic translations (keeping the warm, fashion-aware MAGiCORA tone).
- Exact unit test coverage structure in Vitest and demo/mock mode strategy for Chrome DevTools local verification if Firebase credentials are not yet configured at verification time.
- Exact Firebase Hosting caching headers in `firebase.json`.
