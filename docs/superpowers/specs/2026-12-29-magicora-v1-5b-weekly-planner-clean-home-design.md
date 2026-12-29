# MAGiCORA v1.5B Design Spec: Weekly Outfit Planner, Clean Home & Try-On Overlay

**Date:** 2026-12-29
**Status:** Draft (awaiting Owner Review & Approval)
**Scope:** Part B of v1.5: replace the bottom-nav Try-On tab with the Weekly Outfit Planner (**Week**), open Magic Mirror as a focused Try-On view from any "Try This Look" button, declutter the Home screen with Today's Planned Outfit, move Saved Try-On Looks into Profile, and clean up v1.5A deferred minors.

---

## 1. Intent & Why

1. **Bottom navigation had a dead-end tab:** Users always choose outfits in **Style Me**, **Closet**, or **Saved Outfits**, never inside Try-On. Replacing the Try-On tab with **Week** gives every bottom-bar tab a real everyday job.
2. **Weekly outfit planning (with flexible start day and occasions):** Users want to plan outfits across the week for work, university, gym days, or going out, starting on whichever day their week begins.
3. **Home screen clutter:** Today's Home screen repeats Magic Mood 3 times (burgundy Next Step banner + Mood pills + 2x2 Quick Actions grid). Showing **Today's Planned Look** plus one clean Mood row makes Home calm, useful, and fast to scan.
4. **Saved Looks home:** Moving the Saved Try-On Looks gallery into **Profile** keeps all saved looks and saved outfits in one personal archive.

---

## 2. Goals, Non-Goals & Constraints

### Goals
- **5-Tab Bottom Bar:** **Home | Closet | Style Me | Week | Profile** (`home | wardrobe | stylist | week | profile`).
- **Focused Magic Mirror View:** Tapping `"Try This Look"` anywhere (Style Me, Recreate, Week Planner, Home Today's Look, or Profile Saved Outfits) opens Magic Mirror with a clear **Back** button returning to the tab you came from.
- **Weekly Outfit Schedule (`Week` tab):**
  - User picks their preferred **Start of Week** day (Saturday, Sunday, Monday, Tuesday, Wednesday, Thursday, Friday), saved in `profile.preferences.weekStartDay` (defaults to `'sat'`).
  - Displays all 7 days in order starting from the user's chosen start day, highlighting **Today**.
  - Supports **1 to 3 planned outfit slots per day** (so a user can plan Work + Gym or Daytime + Going Out on the same day).
  - Each planned slot stores: `id`, `dayKey` (`sat`..`fri`), optional `occasion` tag (quick pills: Work, University, Gym, Going Out, Casual, or custom text <= 40 chars), `outfitName`, optional `outfitId`, and `itemIds` (1 to 15 closet item IDs).
  - Users can assign a **Saved Outfit** OR pick pieces directly from their **Closet** in a compact picker sheet, tap **Try This Look**, or remove/clear slots cleanly.
- **Decluttered Home Screen:**
  - First-name greeting (`Good day, Yassin`).
  - **Today's Planned Look** card synced to the user's Weekly Schedule (shows today's planned slot(s) with thumbnails and 1-tap **Try This Look**, or a clean **"Plan Today's Look"** CTA when empty).
  - Slim horizontal 3-stat strip (`Pieces · Outfits · Looks`).
  - One clean **"How do you want to feel today?"** Magic Mood row (remove duplicate burgundy Next Step banner and duplicate 2x2 Quick Actions grid).
  - Compact Favorites / Recent Looks section.
- **Profile Saved Looks Gallery:** Move the Saved Try-On Looks gallery (with Favorite, MAGiCORA watermarked download, and Delete) into **Profile** right beside Saved Outfits.
- **v1.5A Housekeeping Cleanup:** Fix the 4 stale translation strings, improve `TryOnResultCard` square face `Before` framing, drop hardcoded `"leather"` from canvas/fabric shoes & bags prompts, and remove dead unreferenced legacy modals (`SettingsModal`, `ImageCropModal`, `studioBackdropService`).

### Non-Goals
- Multi-week calendar dates (future months) or push notifications/alarms.
- Changing Cloudflare Studio Card model architecture (will be evaluated separately if requested).

### Constraints
- Free-tier Firestore + Hosting (Spark), mobile-first (`360 x 800`), bilingual English (LTR) + Arabic (RTL), 44px touch targets.
- Strict backwards compatibility: existing user profiles without `weekStartDay` default to `'sat'`.
- All `firestore.rules` changes MUST be authored by the `firestore-rules-author` specialist subagent.

---

## 3. Data Model & Firestore Rules Additions

1. **`UserPreferences` (`users/{userId}`):**
   - Add optional `weekStartDay?: WeekDayKey` (`'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri'`).
2. **New Subcollection `users/{userId}/weekSchedule/{dayKey}`:**
   - Document ID: exact `dayKey` in `['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri']`.
   - Fields:
     - `dayKey`: string (required, matches `{dayKey}`)
     - `slots`: list (required, 0..3 maps), each map containing:
       - `id`: string (`1..60` chars)
       - `outfitName`: string (`1..120` chars)
       - `itemIds`: list (`1..15` strings)
       - `outfitId`: optional/nullable string (`<= 120` chars)
       - `occasion`: optional/nullable string (`<= 40` chars)
     - `updatedAt`: int (> 0) or timestamp (required)
   - Access: strict `isOwner(userId)` read/create/update/delete, schema-validated via `firestore-rules-author`.
3. **Demo Mode Support:** Add identical `listWeekSchedule`, `saveWeekDaySchedule`, `clearWeekSchedule` methods to both `firebaseRepository.ts` and `localDemoRepository.ts` + `WardrobeContext.tsx`.

---

## 4. Verification Strategy

- Unit and component tests (Vitest + Testing Library) for:
  - Weekly day ordering for any `weekStartDay` + Today detection.
  - Planning a day from Saved Outfits OR directly from Closet items, adding a second slot (e.g. Work + Gym), editing/removing slots, changing week start day, and tapping Try This Look.
  - 5-tab `BottomNav` (**Home | Closet | Style Me | Week | Profile**) with no Try-On tab.
  - Magic Mirror overlay Back button returning cleanly to the originating tab.
  - Decluttered `HomeScreen` showing Today's Planned Look + single Magic Mood row (no duplicate burgundy Next Step banner or 2x2 grid).
  - Saved Try-On Looks gallery rendered and interactive inside `ProfileScreen`.
- Fresh `pro` whole-branch code review + full `npx vitest run` + `npm run build` + deploy `firestore:rules,hosting`.
