# MAGiCORA v1.4 — Effortless Unified Add Clothes, Studio-Only Cards & Placeholder Auto-Upgrade

**Date:** 2026-12-29
**Status:** Approved by Owner
**Scope:** Replace the 2-tab Single/Split upload modal with one unified, effortless 2-step flow (Checklist -> Illustrated Studio Cards -> Finish & Save), support Add by Photo/Camera AND Add by Text, hide the 14 style chips behind an expandable "Edit tags" toggle, fall back cleanly to category placeholder icons that auto-upgrade on next app open, and add a 15-second onboarding skip to Boutique Mannequin.

---

## 1. Confirmed User Flow

1. **Unified "Add Clothes" Entry (No Single vs. Split tabs, no Crop, no Original Photo toggle):**
   - Clearly tells the user (EN + AR) that AI can detect and illustrate **up to 15 pieces at once**.
   - Two clean entry options:
     - **Add by Photo / Camera** (single piece, full outfit, or crowded closet rack — AI automatically detects 1 or up to 15 pieces).
     - **Add by Text** (type one or more items directly without taking a photo).
2. **Step 1 — Quick Checklist Preview (0 Cloudflare credits used yet):**
   - Shows a clean bullet/card summary of every piece Gemini detected (`Name`, `Category`, `Color`, plus only the **1 to 3 AI-picked style tags** with an expandable **`Edit tags`** toggle to reveal all 14 tags).
   - Users can remove unwanted pieces, edit name/color/category, or use **"Missing a piece? Add by text"** (re-checks the uploaded photo with the user's hint or parses text directly, appending into the checklist without auto-saving).
   - Enforces the 15-piece cap clearly (`{count} / 15`).
   - User taps **`Generate Studio Cards ({count})`** to proceed.
3. **Step 2 — Studio Illustrations Review & Finish:**
   - Generates a standalone flat-lay product illustration on a pure white backdrop (no person, no mannequin) for every piece via the free Cloudflare Worker (`@cf/black-forest-labs/flux-1-schnell`).
   - Each card has a 1-tap **Redraw** button (using the piece's current name/color/description with a fresh variation) and expandable **Edit tags**.
   - Users can still add a missed piece by text directly into this Review page (generates its Studio Card and appends it to the list without auto-saving).
   - If Cloudflare fails or hits its ~55/day free limit for a piece, assigns a clean minimalist **Category Placeholder SVG Icon** (matching the item's category) instead of a raw photo.
   - Only when satisfied, the user taps **`Finish & Save to Wardrobe ({count})`**.
4. **Automatic Background Upgrade of Placeholder Cards:**
   - Next time the user opens MAGiCORA with a configured Cloudflare Worker, the app quietly detects wardrobe items whose `imageDataUrl` is a MAGiCORA category placeholder SVG (`<!--magicora-placeholder:v1-->`), regenerates their flat-lay Studio Card one by one in the background, and saves it via `updateWardrobeItem` (stopping immediately on the first Worker error/limit).
   - Zero `firestore.rules` or Firestore schema changes required (SVG data URLs start with `data:image/` and are ~1.2 KB).
5. **15-Second Onboarding Shortcut (`ProfileSetupFlow.tsx`):**
   - On the Avatar Photo step, provide a prominent 1-tap **`Skip for now — use Boutique Mannequin`** button so lazy new users can finish setup with just Name + Language + Gender (and Hijab if female).
