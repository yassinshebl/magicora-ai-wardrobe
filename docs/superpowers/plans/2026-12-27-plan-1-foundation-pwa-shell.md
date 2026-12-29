# MAGiCORA Plan 1: Foundation, Design System, i18n (EN/AR RTL) & PWA Shell

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Initialize the MAGiCORA React + TypeScript + Vite PWA project with the approved Burgundy & Warm Beige design token system, English/Arabic (LTR/RTL) internationalization, MAGiCORA SVG emblem/icons, and 5-tab mobile-first (`360 x 800`) navigation shell.

**Architecture:** Clean Vite + React 19 + TypeScript SPA styled with Tailwind CSS backed by CSS custom properties (`src/styles/tokens.css`). All UI strings resolve through a typed EN/AR dictionary and React `LanguageProvider` that sets `<html dir="ltr|rtl" lang="en|ar">`. PWA manifest and static app-shell caching are configured with `vite-plugin-pwa`, explicitly excluding private API/Firestore responses.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS, `lucide-react`, `vite-plugin-pwa`, Vitest, `@testing-library/react`, `jsdom`.

**Spec:** `docs/superpowers/specs/2026-12-27-magicora-design.md`

## Global Constraints

- Primary mobile viewport is `360 x 800` px with zero horizontal overflow and minimum `44 x 44` px touch targets.
- Approved palette tokens from `inspirations/magicora_app_design_mockup_color_tokens.html`: `--color-burgundy: #631722`, `--color-burgundy-dark: #4B1019`, `--color-ivory: #F9F5F0`, `--color-beige: #EDE4DA`, `--color-card: #FFFFFF`, `--color-gold: #C5A36B`, `--text-secondary: #6E5659`, `--text-muted: #968184`, `--color-success: #4D7358`, `--color-error: #B23A48`.
- Fonts: `Cormorant Garamond` (headings EN), `Inter` (body EN), `IBM Plex Sans Arabic` (Arabic UI).
- Buttons use refined `10px` radius (`48px` height), avoiding oversized pill buttons on main actions.
- All layout spacing uses RTL-safe logical utilities (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end`).
- Zero secrets hardcoded; `.env` is gitignored and `.env.example` documents public `VITE_FIREBASE_*` keys.
- Service worker caches static shell assets only; never cache private Firestore or Gemini API responses.

## Review Focus

- Switching language to Arabic (`ar`) must immediately set `document.documentElement.dir = "rtl"` and `lang = "ar"` and persist across reloads.
- Unknown or corrupted `localStorage` language value must safely fall back to `"en"` without throwing.
- All 5 bottom navigation tabs must render distinct accessible labels (`role="tab"` or `aria-current="page"`) in both EN and AR with zero missing translation keys.
- SVG PWA icons and `<MagicoraLogo />` must render cleanly without broken image paths or console errors offline.
- `npm run build` must emit a valid `manifest.webmanifest` with `#F9F5F0` background, `#631722` theme color, and `display: "standalone"`.

---

## File Structure

- `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `.gitignore`, `.env.example`
- `public/icons/icon-192.svg`, `public/icons/icon-512.svg`, `public/offline.html`
- `src/styles/tokens.css`, `src/styles/global.css`
- `src/types/domain.ts` (shared TypeScript types for all 5 plans: `Language`, `ClothingCategory`, `WardrobeItem`, `AvatarRecord`, `OutfitRecord`, `TryOnLook`, `StyleMemoryEvent`, `UserProfile`, `TabId`)
- `src/i18n/translations.ts`, `src/i18n/LanguageContext.tsx`
- `src/components/brand/MagicoraLogo.tsx`
- `src/components/layout/AppShell.tsx`, `src/components/layout/BottomNav.tsx`
- `src/App.tsx`, `src/main.tsx`
- Tests: `src/i18n/__tests__/LanguageContext.test.tsx`, `src/components/layout/__tests__/AppShell.test.tsx`

---

### Task 1: Project Scaffolding, Git Setup & Core Domain Types

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `.gitignore`, `.env.example`
- Create: `src/types/domain.ts`
- Create: `public/icons/icon-192.svg`, `public/icons/icon-512.svg`, `public/offline.html`

**Interfaces:**
- Produces: `src/types/domain.ts` exporting `Language` (`'en' | 'ar'`), `TabId` (`'home' | 'wardrobe' | 'stylist' | 'tryon' | 'profile'`), `ClothingCategory` (`'tops' | 'jackets' | 'pants' | 'shoes' | 'bags' | 'jewelry'`), `CLOTHING_CATEGORIES`, `STYLE_TAGS`, `MAGIC_MOODS`, `WardrobeItem`, `AvatarRecord`, `OutfitRecord`, `TryOnLook`, `StyleMemoryEvent`, `UserProfile`, `UserPreferences`.

- [ ] **Step 1: Initialize Git repo (if not initialized) and scaffold Vite React + TypeScript + Tailwind + Vitest + PWA config**
  - Install dependencies: `react`, `react-dom`, `lucide-react`, `firebase`, `@google/genai`, and devDependencies: `typescript`, `vite`, `@vitejs/plugin-react`, `vite-plugin-pwa`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`.
  - Configure `vite-plugin-pwa` with `name: "MAGiCORA"`, `short_name: "MAGiCORA"`, `theme_color: "#631722"`, `background_color: "#F9F5F0"`, `display: "standalone"`, and `workbox.navigateFallbackDenylist` excluding `/__/` and external Firebase/Google API hosts (`runtimeCaching` set to `NetworkOnly` for `firestore.googleapis.com` and `generativelanguage.googleapis.com`).
  - Include Google Fonts in `index.html` (`Cormorant Garamond:ital,wght@0,500;0,600;0,700;1,500`, `Inter:wght@400;500;600`, `IBM Plex Sans Arabic:wght@400;500;600`).
  - Create `.gitignore` ignoring `node_modules/`, `dist/`, `.env`, `.env.local`, `.firebase/` and `.env.example` listing `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`.
- [ ] **Step 2: Create `src/types/domain.ts` and SVG PWA icons (`public/icons/icon-192.svg`, `public/icons/icon-512.svg`) + `public/offline.html`**
  - Define every shared domain interface matching Section 5.4 of the spec so Plans 2-5 share one single source of truth.
- [ ] **Step 3: Verify TypeScript compilation and Vite production build**
  - Run: `npx tsc --noEmit` and `npm run build`
  - Expected: Exit code 0; `dist/manifest.webmanifest` exists with `#631722` and `#F9F5F0`.
- [ ] **Step 4: Commit**
  - `git add .gitignore .env.example package.json package-lock.json tsconfig.json vite.config.ts vitest.config.ts index.html public src/types/domain.ts`
  - `git commit -m "chore: scaffold MAGiCORA Vite React PWA and core domain types"`

---

### Task 2: Design Tokens, Editorial Base Styles & `<MagicoraLogo />`

**Files:**
- Create: `src/styles/tokens.css`, `src/styles/global.css`
- Create: `src/components/brand/MagicoraLogo.tsx`
- Modify: `src/main.tsx`

**Interfaces:**
- Produces: CSS custom properties in `src/styles/tokens.css` matching the approved mockup palette; `MagicoraLogo({ variant?: 'horizontal' | 'stacked' | 'mark', className?: string })` React component.

- [ ] **Step 1: Create `src/styles/tokens.css` and `src/styles/global.css`**
  - Define all approved Burgundy/Beige/Gold CSS variables, font family tokens (automatically switching primary UI font to `IBM Plex Sans Arabic` when `[dir="rtl"]`), reduced-motion media query (`@media (prefers-reduced-motion: reduce)`), safe-area padding helpers, and editorial button/card utility classes (`.btn-primary`, `.btn-secondary`, `.btn-magic`, `.editorial-card`, `.editorial-divider`).
- [ ] **Step 2: Create `src/components/brand/MagicoraLogo.tsx`**
  - Render clean vector arched-wardrobe emblem with subtle champagne-gold `#C5A36B` sparkle + `MAGiCORA` serif wordmark (`#631722`), supporting `horizontal`, `stacked`, and `mark` variants.
- [ ] **Step 3: Verify styles compile cleanly**
  - Run: `npm run build`
  - Expected: Exit code 0, CSS bundle generated with zero warnings.
- [ ] **Step 4: Commit**
  - `git add src/styles src/components/brand/MagicoraLogo.tsx src/main.tsx`
  - `git commit -m "feat: add Burgundy and Beige design tokens and MAGiCORA SVG logo"`

---

### Task 3: Bilingual i18n Dictionary (EN/AR) & `LanguageProvider`

**Files:**
- Create: `src/i18n/translations.ts`, `src/i18n/LanguageContext.tsx`
- Test: `src/i18n/__tests__/LanguageContext.test.tsx`

**Interfaces:**
- Consumes: `Language` from `src/types/domain.ts`.
- Produces: `LanguageProvider`, `useLanguage(): { lang: Language; dir: 'ltr' | 'rtl'; setLang: (lang: Language) => void; toggleLang: () => void; t: (key: TranslationKey, vars?: Record<string, string | number>) => string }`, `TranslationKey`, `translations`.

- [ ] **Step 1: Write failing tests in `src/i18n/__tests__/LanguageContext.test.tsx`**
  - Test 1: Every key in `translations.en` exists as a non-empty string in `translations.ar` (and vice versa).
  - Test 2: Switching language to `'ar'` updates `document.documentElement.dir` to `'rtl'`, `document.documentElement.lang` to `'ar'`, and persists `'ar'` to `localStorage.getItem('magicora_lang')`.
  - Test 3: Corrupted `localStorage` value (`'fr'` or invalid string) safely falls back to `'en'` and `dir="ltr"`.
  - Test 4: Template interpolation (`t('home.greeting', { name: 'Yassin' })`) replaces `{name}` cleanly in both EN and AR.
- [ ] **Step 2: Run tests to verify they fail**
  - Run: `npx vitest run src/i18n/__tests__/LanguageContext.test.tsx`
  - Expected: FAIL (module not found).
- [ ] **Step 3: Implement `src/i18n/translations.ts` and `src/i18n/LanguageContext.tsx`**
  - Include warm, fashion-aware EN and natural Arabic translations for Welcome, Onboarding, Bottom Nav, Home, Wardrobe, Stylist (Manual, Magic Mood, Recreate), Try-On, Profile, Settings, Categories, Moods, Style Tags, and error/empty states.
- [ ] **Step 4: Run tests to verify they pass**
  - Run: `npx vitest run src/i18n/__tests__/LanguageContext.test.tsx`
  - Expected: PASS (all 4 tests green).
- [ ] **Step 5: Commit**
  - `git add src/i18n`
  - `git commit -m "feat: add bilingual English and Arabic RTL language context and dictionary"`

---

### Task 4: Mobile-First 5-Tab `AppShell` & `BottomNav`

**Files:**
- Create: `src/components/layout/BottomNav.tsx`, `src/components/layout/AppShell.tsx`
- Modify: `src/App.tsx`, `src/main.tsx`
- Test: `src/components/layout/__tests__/AppShell.test.tsx`

**Interfaces:**
- Consumes: `TabId` from `src/types/domain.ts`, `useLanguage` from `src/i18n/LanguageContext.tsx`, `MagicoraLogo` from `src/components/brand/MagicoraLogo.tsx`.
- Produces: `AppShell({ activeTab, onSelectTab, onOpenSettings, headerExtra?, children })`, `BottomNav({ activeTab, onSelectTab })`.

- [ ] **Step 1: Write failing tests in `src/components/layout/__tests__/AppShell.test.tsx`**
  - Test 1: Renders all 5 navigation tabs (`Home`, `Wardrobe`, `Stylist`, `Try-On`, `Profile`), marks active tab with `aria-current="page"`, and calls `onSelectTab` when tapped.
  - Test 2: Tapping the language toggle switches all 5 tab labels into Arabic (`الرئيسية`, `دولابي`, `المنسّق`, `المرآة`, `حسابي`).
  - Test 3: Tapping the Settings gear button triggers `onOpenSettings`.
- [ ] **Step 2: Run tests to verify they fail**
  - Run: `npx vitest run src/components/layout/__tests__/AppShell.test.tsx`
  - Expected: FAIL.
- [ ] **Step 3: Implement `BottomNav.tsx`, `AppShell.tsx`, and wire placeholder screens into `src/App.tsx`**
  - Fixed safe-area bottom nav (`min-h-[44px]` per button) with the champagne-gold `#C5A36B` top indicator bar on the active tab (matching the approved mockup) and subtle burgundy highlight on the center `Stylist` tab.
  - Sticky top header with `<MagicoraLogo variant="horizontal" />`, compact EN/AR toggle pill, and Settings gear button.
  - Centered responsive shell (`max-w-md mx-auto` on mobile expanding smoothly up to `max-w-3xl` on desktop) with zero horizontal overflow.
- [ ] **Step 4: Run tests and production build**
  - Run: `npx vitest run` and `npm run build`
  - Expected: All tests PASS; build succeeds with zero errors.
- [ ] **Step 5: Commit**
  - `git add src/components/layout src/App.tsx src/main.tsx`
  - `git commit -m "feat: build mobile-first 5-tab AppShell with RTL support"`
