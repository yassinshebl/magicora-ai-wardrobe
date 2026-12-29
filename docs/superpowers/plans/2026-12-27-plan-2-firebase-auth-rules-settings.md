# MAGiCORA Plan 2: Firebase Integration, Local Demo Adapter, Google Auth, Rules & Settings

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect Firebase Auth (Google Sign-In) and Cloud Firestore behind a clean swappable repository interface (with a full Local Demo adapter for credential-free local verification), author privacy-safe `firestore.rules` via the specialist subagent, and build the Welcome, Onboarding, Private-Access Gate, and Settings Modal (`localStorage` Gemini API key + model fallbacks + optional n8n webhook).

**Architecture:** All auth and persistence flow through `AppRepository` (`src/services/data/repository.ts`) implemented by `FirebaseRepository` (active when `VITE_FIREBASE_*` env vars exist) and `LocalDemoRepository` (active locally when Firebase config is absent or `?demo=1`). Security rules enforce verified Google email presence in admin-only `allowedUsers/{email}` plus strict `request.auth.uid == userId` isolation.

**Tech Stack:** `firebase` modular SDK (`firebase/app`, `firebase/auth`, `firebase/firestore`), `@google/genai`, React Context, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-27-magicora-design.md`

## Global Constraints

- Google Sign-In uses `signInWithPopup` with graceful fallback to `signInWithRedirect` when popup is blocked (`auth/popup-blocked` / mobile standalone PWA).
- Personal emails are NEVER committed to Git or hardcoded in `firestore.rules`; access uses admin-only `allowedUsers/{email}` seeded in Firebase Console.
- Authoring `firestore.rules` MUST be delegated to the `firestore-rules-author` specialist subagent.
- Gemini API key is stored ONLY in `localStorage` (`magicora_gemini_api_key`), masked in UI, never written to Firestore, never logged.
- Default text/vision model is `gemini-3.5-flash-lite` (fallback chain `gemini-3.1-flash-lite`, `gemini-4-hydrogen`); default Try-On image model is `gemini-nano-banana-2.1` (fallback chain `gemini-3.1-flash-image`, `gemini-3.1-flash-lite-image`), plus custom model ID input in Settings.
- Optional n8n webhook URL is stored in `localStorage` and disabled by default; webhook failures must never block or break core app flows.

## Review Focus

- An authenticated Google user whose email is NOT in `allowedUsers/{email}` (Firestore returns `permission-denied`) must see the clean "Private Beta Access" screen with a Sign Out button rather than an unhandled crash.
- Saving an empty or whitespace-only Gemini API key in Settings must be rejected cleanly with inline feedback without overwriting an existing valid key.
- Removing the Gemini API key must immediately clear `localStorage` and reset connection status to `"unconfigured"`.
- Passing an invalid non-http(s) n8n webhook URL in Settings must show validation feedback and never fire a network request.
- Switching between Firebase mode and Local Demo mode must expose identical repository method contracts so Plans 3-5 never branch on backend type.

---

## File Structure

- `firebase.json`, `.firebaserc.example`, `firestore.indexes.json`
- `firestore.rules` (authored via `firestore-rules-author` subagent)
- `src/services/firebase/config.ts`
- `src/services/data/repository.ts` (TypeScript interface covering Profile, Avatar, Wardrobe, Outfits, Looks, StyleMemory)
- `src/services/data/firebaseRepository.ts`
- `src/services/data/localDemoRepository.ts`
- `src/services/settings/settingsStorage.ts` (API key, text model, image model, custom models, session counter, optional n8n webhook)
- `src/services/n8n/webhookClient.ts` (fire-and-forget optional metadata trigger)
- `src/context/AuthContext.tsx`
- `src/components/auth/WelcomeScreen.tsx`, `src/components/auth/UnauthorizedScreen.tsx`, `src/components/auth/OnboardingModal.tsx`
- `src/components/settings/SettingsModal.tsx`
- Tests: `src/services/settings/__tests__/settingsStorage.test.ts`, `src/services/data/__tests__/localDemoRepository.test.ts`, `src/components/settings/__tests__/SettingsModal.test.tsx`

---

### Task 1: Settings Storage (`localStorage`), Model Config & Optional n8n Client

**Files:**
- Create: `src/services/settings/settingsStorage.ts`
- Create: `src/services/n8n/webhookClient.ts`
- Test: `src/services/settings/__tests__/settingsStorage.test.ts`

**Interfaces:**
- Produces: `DEFAULT_TEXT_MODEL` (`'gemini-3.5-flash-lite'`), `TEXT_MODEL_FALLBACKS`, `DEFAULT_IMAGE_MODEL` (`'gemini-nano-banana-2.1'`), `IMAGE_MODEL_FALLBACKS`, `getApiKey()`, `setApiKey(key: string)`, `clearApiKey()`, `getModelPrefs()`, `setModelPrefs(prefs)`, `getSessionUsage()`, `incrementSessionUsage(kind: 'text' | 'image')`, `getN8nWebhookUrl()`, `setN8nWebhookUrl(url: string)`, `triggerN8nEvent(payload: N8nEventPayload): Promise<boolean>`.

- [ ] **Step 1: Write failing unit tests in `src/services/settings/__tests__/settingsStorage.test.ts`**
  - Test 1: `setApiKey('   ')` throws or returns validation error without saving; `setApiKey('test-key')` trims and persists; `clearApiKey()` removes it.
  - Test 2: Default model preferences return `textModel: 'gemini-3.5-flash-lite'` and `imageModel: 'gemini-nano-banana-2.1'`.
  - Test 3: `setN8nWebhookUrl('javascript:alert(1)')` rejects non-http(s) URLs; valid `http://localhost:5678/webhook/magicora` saves cleanly.
  - Test 4: `triggerN8nEvent` is a silent no-op returning `false` when no webhook URL is configured, and swallows fetch errors without throwing when configured.
- [ ] **Step 2: Run tests to verify they fail**
  - Run: `npx vitest run src/services/settings/__tests__/settingsStorage.test.ts`
  - Expected: FAIL.
- [ ] **Step 3: Implement `settingsStorage.ts` and `webhookClient.ts`**
  - Never send images or API keys in `N8nEventPayload` (metadata only: `event`, `outfitName`, `mood`, `colors`, `itemCount`, `timestamp`).
- [ ] **Step 4: Run tests to verify they pass**
  - Run: `npx vitest run src/services/settings/__tests__/settingsStorage.test.ts`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/services/settings src/services/n8n`
  - `git commit -m "feat: add localStorage settings, Gemini model defaults, and optional n8n webhook client"`

---

### Task 2: Swappable `AppRepository` Interface, `LocalDemoRepository` & `FirebaseRepository`

**Files:**
- Create: `src/services/firebase/config.ts`
- Create: `src/services/data/repository.ts`
- Create: `src/services/data/localDemoRepository.ts`
- Create: `src/services/data/firebaseRepository.ts`
- Test: `src/services/data/__tests__/localDemoRepository.test.ts`

**Interfaces:**
- Consumes: Domain types from `src/types/domain.ts`.
- Produces: `AppRepository` interface (methods for `getProfile`, `saveProfile`, `getAvatar`, `saveAvatar`, `deleteAvatar`, `listWardrobe`, `addWardrobeItem`, `updateWardrobeItem`, `deleteWardrobeItem`, `listOutfits`, `saveOutfit`, `toggleOutfitFavorite`, `deleteOutfit`, `listLooks`, `saveLook`, `toggleLookFavorite`, `deleteLook`, `listStyleMemory`, `addStyleMemory`, `clearStyleMemory`), `isFirebaseConfigured()`, `createRepository(mode: 'firebase' | 'demo')`.

- [ ] **Step 1: Write failing tests in `src/services/data/__tests__/localDemoRepository.test.ts`**
  - Test CRUD round-trips for profile, avatar save/delete, wardrobe add/update/favorite/delete, outfit save/favorite/delete, look save/favorite/delete, and styleMemory add/list(limit 20)/clear.
- [ ] **Step 2: Run tests to verify they fail**
  - Run: `npx vitest run src/services/data/__tests__/localDemoRepository.test.ts`
  - Expected: FAIL.
- [ ] **Step 3: Implement `config.ts`, `repository.ts`, `localDemoRepository.ts`, and `firebaseRepository.ts`**
  - `firebaseRepository.ts` uses Firebase modular SDK (`doc`, `collection`, `getDoc`, `setDoc`, `addDoc`, `updateDoc`, `deleteDoc`, `getDocs`, `query`, `orderBy`, `limit`, `serverTimestamp`) matching the exact collection paths in Section 5.4 of the spec.
  - `localDemoRepository.ts` persists state in `localStorage` (with in-memory fallback if storage quota hits in jsdom) so local Chrome DevTools testing persists across refreshes.
- [ ] **Step 4: Run tests to verify they pass**
  - Run: `npx vitest run src/services/data/__tests__/localDemoRepository.test.ts`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add src/services/firebase src/services/data`
  - `git commit -m "feat: implement Firebase and local demo data repository adapters"`

---

### Task 3: Firestore Security Rules (`firestore-rules-author`) & Firebase Hosting Config

**Files:**
- Create: `firestore.rules` (MUST delegate authoring to `firestore-rules-author` subagent)
- Create: `firebase.json`, `firestore.indexes.json`, `.firebaserc.example`

**Interfaces:**
- Produces: Production-hardened `firestore.rules` enforcing `allowedUsers/{email}` allowlist, `email_verified == true`, `request.auth.uid == userId`, required fields, data types, and image string size caps (`<= 550000` chars); SPA hosting config in `firebase.json`.

- [ ] **Step 1: Delegate `firestore.rules` authoring to the `firestore-rules-author` specialist subagent**
  - Provide the exact Firestore schema from Section 5.4 of the spec (`allowedUsers/{email}` admin-only read-for-self / zero client writes, `users/{uid}`, `avatars/primary`, `wardrobe/{itemId}`, `outfits/{outfitId}`, `looks/{lookId}`, `styleMemory/{eventId}`), strict type checks, `hasOnly` field checks, and Base64 payload size caps (`<= 550000` chars).
- [ ] **Step 2: Create `firebase.json`, `firestore.indexes.json`, and `.firebaserc.example`**
  - Configure Hosting public dir `dist`, SPA rewrite `** -> /index.html`, `no-cache` on `index.html` and `sw.js`, immutable long-term cache on `/assets/**`.
- [ ] **Step 3: Verify `firestore.rules` syntax and audit coverage**
  - Check rules against every collection path in `firebaseRepository.ts` so field names match 100%.
- [ ] **Step 4: Commit**
  - `git add firestore.rules firebase.json firestore.indexes.json .firebaserc.example`
  - `git commit -m "feat: add Firestore security rules and Firebase Hosting Spark config"`

---

### Task 4: `AuthContext`, Welcome / Unauthorized / Onboarding Screens & Settings Modal

**Files:**
- Create: `src/context/AuthContext.tsx`
- Create: `src/components/auth/WelcomeScreen.tsx`, `src/components/auth/UnauthorizedScreen.tsx`, `src/components/auth/OnboardingModal.tsx`
- Create: `src/components/settings/SettingsModal.tsx`
- Modify: `src/App.tsx`
- Test: `src/components/settings/__tests__/SettingsModal.test.tsx`

**Interfaces:**
- Consumes: `AppRepository`, `settingsStorage`, `useLanguage`, `AppShell`, `MagicoraLogo`.
- Produces: `AuthProvider`, `useAuth(): { user: AuthUser | null; profile: UserProfile | null; status: 'loading' | 'signed-out' | 'unauthorized' | 'ready'; mode: 'firebase' | 'demo'; repository: AppRepository; signInWithGoogle: () => Promise<void>; signInDemo: () => Promise<void>; signOut: () => Promise<void>; refreshProfile: () => Promise<void> }`, `SettingsModal({ isOpen, onClose, onTestGeminiConnection })`.

- [ ] **Step 1: Write failing tests in `src/components/settings/__tests__/SettingsModal.test.tsx`**
  - Test 1: Masks stored API key in a `type="password"` input with show/hide toggle, allows saving a valid key, rejects whitespace-only key, and clears on Remove Key.
  - Test 2: Model dropdowns show `gemini-3.5-flash-lite` and `gemini-nano-banana-2.1` by default and support entering a custom model ID.
  - Test 3: Language selector switches between EN and AR; optional n8n section validates URLs cleanly.
- [ ] **Step 2: Run tests to verify they fail**
  - Run: `npx vitest run src/components/settings/__tests__/SettingsModal.test.tsx`
  - Expected: FAIL.
- [ ] **Step 3: Implement `AuthContext.tsx`, Welcome, Unauthorized, Onboarding, and SettingsModal and wire into `src/App.tsx`**
  - On Firebase Google Sign-In, try `signInWithPopup`; on `auth/popup-blocked`, fall back to `signInWithRedirect`.
  - After auth, check profile read; if Firestore returns `permission-denied`, transition cleanly to `status: 'unauthorized'` and render `UnauthorizedScreen`.
  - When Firebase config is absent, show `Continue with Google` (informing demo mode) / `Enter Local Demo` cleanly so local verification works smoothly without credentials.
- [ ] **Step 4: Run full Vitest suite and build**
  - Run: `npx vitest run` and `npm run build`
  - Expected: All tests PASS; build succeeds with zero TypeScript errors.
- [ ] **Step 5: Commit**
  - `git add src/context src/components/auth src/components/settings src/App.tsx`
  - `git commit -m "feat: add Google Sign-In flow, access gate, onboarding, and Settings modal"`
