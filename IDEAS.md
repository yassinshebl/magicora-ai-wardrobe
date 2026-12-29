# MAGiCORA - Ideas & Feature Backlog

This file keeps track of every product idea brainstormed for MAGiCORA so nothing gets lost. Every idea stays recorded here, even if we decide not to build it.

Labels from product vision:
- `[DEMO-CORE]`: Essential for the first compelling demo
- `[MVP-NEXT]`: Build soon after the first demo
- `[FUTURE-DREAM]`: Long-term product backlog
- `[TECH-FOUNDATION]`: Shared foundation needed by multiple features

---

## Done

- **Burgundy & Warm Beige Brand Direction** `[DEMO-CORE / CONFIRMED]`
  Deep Burgundy (`#631722` / `#4B1019`) and Warm Ivory Beige (`#F9F5F0` / `#EDE4DA`) editorial palette with subtle Champagne Gold (`#C5A36B`) accents wired via CSS design tokens.
- **Google Sign-In & Privacy-Safe 2-User Allowlist** `[DEMO-CORE]`
  Firebase Google Sign-In (`signInWithPopup` + redirect fallback) with `firestore.rules` restricting access to 2 admin-seeded emails in `allowedUsers/{email}` (zero personal emails in Git) and strict per-user isolation.
- **Digital Wardrobe, Base Avatar & Client-Side Compression** `[DEMO-CORE]`
  6-category wardrobe gallery (`Tops`, `Jackets`, `Pants`, `Shoes`, `Bags`, `Jewelry`), multi-image camera/gallery upload, client-side Canvas compression (`< 300 KB`), optional Gemini AI auto-tagging, favorites, and base Avatar profile setup.
- **Style-Based Outfits & Clothing Style Tags** `[DEMO-CORE]`
  Tag clothes with styles (`classic`, `casual`, `vintage`, `streetwear`, `formal`, `minimal`), edit details anytime, and filter or style by target look.
- **Magic Mood (Mood-Based Styling)** `[DEMO-CORE]`
  Pick a feeling (`Confident`, `Feminine`, `Elegant`, `Relaxed`, `Bold`, `Playful`, `Comfortable`) plus optional style/occasion -> Gemini generates 3 grounded outfits from real saved wardrobe items with explanations in the active language.
- **Recreate This Look (Pinterest / Inspiration Matching)** `[DEMO-CORE]`
  Upload an inspiration outfit screenshot/photo -> Gemini identifies pieces, matches saved closet items, shows close alternatives and missing pieces, and lets you swap, save, or try on.
- **Customizable AI Outfit Recommendations** `[DEMO-CORE]`
  Shared outfit action bar across Manual, Magic Mood, and Recreate: Love it, Not my style, Swap item, Remove item, Save Look, Regenerate, and Try This Look.
- **Magic DNA & Style Memory** `[DEMO-CORE / TECH-FOUNDATION]`
  Personal style profile (favorite colors, fit, preferred styles) plus feedback memory saved to Firestore so future AI recommendations learn what you love and avoid disliked combos.
- **Magic Mirror (Virtual Try-On) with White Studio Backdrop, Instant Studio Models & Favorites** `[DEMO-CORE]`
  Free Hugging Face Virtual Try-On (`franciszzj/Leffa` with automatic fallback to `yisol/IDM-VTON` and `Nymbo/Virtual-Try-On`) supporting sequential upper/lower garment and dress passes, automatic white-studio background removal on avatar upload (`not-lain/background-removal` + `briaai/BRIA-RMBG-1.4` fallback with 1-tap Keep Original revert), 9 built-in proportion-matched Studio Models (with a female-only Hijab/Hair toggle), 1-tap Studio Model / My Photo switcher, Before/After preview, Favorites, Firestore saving, and MAGiCORA-watermarked download.
- **Manual Mobile Image Cropper & AI Full-Outfit Auto-Split** `[DEMO-CORE]`
  Touch-friendly pure-Canvas cropper (`Free / 3:4 / 1:1`) on every upload and saved wardrobe piece, plus 1-tap AI Full-Outfit Auto-Split (upload 1 full-outfit photo -> Gemini detects bounding boxes and metadata -> auto-crops each piece for 1-tap Save All) and automatic zero-tap background AI auto-tagging.
- **Effortless 1-Tap Flows & Consumer-Ready Settings** `[DEMO-CORE]`
  1-tap Mood launch from Home (auto-generates 3 looks), 1-tap Magic Mirror auto-start from any outfit, single 1-time upload consent, and clean consumer Settings with no technical model selectors or API key prompts.
- **Arabic + English Bilingual Support (RTL + LTR)** `[DEMO-CORE / CONFIRMED]`
  Full English (LTR) and Arabic (RTL, `IBM Plex Sans Arabic`) UI, onboarding & Settings language toggle, and AI responses in the selected language.

---

## Not Done

### Good Ideas

#### Next Release Priorities (`MVP-NEXT`)
- **Studio Pro Virtual Try-On (Gemini Nano Banana)** `[MVP-NEXT / ON-HOLD]`
  Upgrade Magic Mirror to Gemini Nano Banana image generation (`gemini-nano-banana-2.1` / `gemini-nano-banana-3`) when ready for a paid image API tier, unlocking full 6-category outfits (including shoes, bags, and jewelry) in a single render. Kept on hold while running the free Hugging Face Virtual Try-On tier.
- **Partner Account Linking ("Style My Partner")** `[MVP-NEXT]`
  Two partners connect accounts with a referral or invite code. Wardrobes stay separate (no mixing/borrowing clothes), while each partner can view the other's wardrobe and avatar to create and suggest outfits for them.
- **Magic Suitcase (Travel Packing & Outfits)** `[MVP-NEXT]`
  Enter destination, departure/return dates, trip type (Vacation, Business, Weekend, Umrah, Beach, City Break), and packing preference (Light, Balanced, Extra). Automatically fetch weather for the destination/dates, generate daily outfits from the user's wardrobe, and provide an interactive packing + essentials checklist (including specialized trips like Umrah).
- **Smart Shopping ("Before You Buy" & Duplicate Detector)** `[MVP-NEXT]`
  Upload a product photo (and later supported product links) before buying. AI compares it against the user's existing closet, detects duplicates/similar items, calculates an Outfit Potential Score (how many new combinations it unlocks), labels it (`Useful Addition`, `Similar to What You Own`, or `Low Wardrobe Match`), and supports a Smart Wishlist.

#### Magic Closet & Color Studio Extensions
- **Color Palette Outfits / Color Studio (Color Finder, Color Match, Color Palette Matching)** `[MVP-NEXT]`
  Find pieces by color and build or generate outfits using complementary, analogous, and neutral color harmonies.
- **One Piece, 10 Looks** `[MVP-NEXT]`
  Pick any single item from the wardrobe and generate multiple different outfit combinations featuring it.
- **Capsule Wardrobe Builder** `[MVP-NEXT]`
  Build a compact, versatile set of owned pieces that mix and match well together.
- **Daily Looks & Weekly Looks Calendar / Planner** `[MVP-NEXT]`
  Generate everyday outfit recommendations and plan outfits around the user's weekly schedule.
- **Day to Night Transformation** `[MVP-NEXT]`
  Transform a daytime outfit into an evening look by swapping or adding pieces from the wardrobe.
- **Weather Stylist** `[MVP-NEXT]`
  Recommend daily outfits based on current local weather conditions.
- **Look Comparison & Accessory Switch** `[MVP-NEXT]`
  Compare two or more outfits or try-on renders side by side, and quickly swap bags, shoes, or jewelry without rebuilding the whole outfit.
- **Public Launch Backend Architecture** `[FUTURE-DREAM / TECH-FOUNDATION]`
  When scaling beyond the 2-user free demo, migrate AI calls, Virtual Try-On, and API key handling to a secure backend proxy with rate limits, billing/subscriptions, and dedicated image storage.
- **Always-On n8n Automation Companion** `[FUTURE-DREAM]`
  Connect MAGiCORA outfit events to an always-on n8n server (for example on a VPS or a 24/7 Raspberry Pi with a tunnel) to send weekly WhatsApp/Telegram style digests or log outfits automatically. Dropped from v1 so the hosted Firebase Spark PWA stays simple and 100% independent of any laptop.

### Maybe

- **AI Fun Facts & Weekly Style Insights** `[MVP-NEXT]`
  Show playful observations on the Home dashboard based on outfit history (for example, noticing that the user wore a specific color all week). Depends on regular outfit logging.
- **Interactive Color Wheel, Color Challenge & My Color Profile (Seasonal Color Analysis)** `[FUTURE-DREAM]`
  Interactive color wheel tool, color-themed outfit challenges, and personal seasonal color analysis.
- **My Style Evolution & Closet Health** `[FUTURE-DREAM]`
  Analytics showing how style preferences change over time, unused clothes, closet gaps, and duplicate counts.
- **Ask MAGiCORA (Conversational Stylist Chat)** `[FUTURE-DREAM]`
  Open-ended chat assistant for fashion questions and outfit advice grounded in the user's closet.
- **Cost Per Wear** `[FUTURE-DREAM]`
  Track purchase prices and wear frequency to calculate value per wear (depends on users logging prices and wears).
- **Shop My Missing Pieces & Price Comparison** `[FUTURE-DREAM]`
  Identify missing staples that unlock the most outfits and compare prices across supported retailers.
- **Hair & Makeup Inspiration & Style Transformation** `[FUTURE-DREAM]`
  Suggest matching hair/makeup ideas for an outfit or explore bold visual style transformations.
- **Magic Community (Magic Challenge, Share My Look, Look Battle, Community Inspiration)** `[FUTURE-DREAM]`
  Social styling challenges, sharing looks, look battles, and browsing community outfits (for public launch phase).
- **Dark Mode** `[OPEN-DECISION]`
  Optional dark theme alongside the primary ivory light theme.

### Bad Ideas

- **Laundry Tracker (Worn / In Washer / Drying Status)**
  Track when an outfit is worn and mark pieces as in the washer, drying, or clean. Marked as a bad idea because it is unreliable in practice: it requires too much manual updating every time you do laundry, so closet status quickly becomes inaccurate.
