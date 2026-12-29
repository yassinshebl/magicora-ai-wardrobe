# MAGiCORA - AI Virtual Wardrobe & Try-On

MAGiCORA is a mobile-first, bilingual (English LTR and Arabic RTL) Progressive Web App (PWA) for organizing your wardrobe, styling outfits with AI, previewing looks in a virtual try-on mirror, and planning outfits on a real calendar. It runs on Firebase Hosting's free Spark plan with a lightweight Cloudflare Workers AI proxy, requiring zero paid backend servers.

## Key Features

- **Unified Digital Wardrobe & Studio Catalog Cards:** Add 1 to 15 clothing pieces at once by uploading a photo (single item, full outfit, or closet rack) or by typing them in plain text. Gemini identifies every piece and Cloudflare Workers AI (`FLUX.2-klein-4B`) generates uniform square flat-lay Studio Cards on a clean white backdrop.
- **Exact Color Shade Picker & Visual Swatch Matching:** Choose from 24 curated fashion shades or any custom color. When redrawing a piece, MAGiCORA strips conflicting old color words and sends an exact solid-color PNG swatch reference to `FLUX.2-klein` so the generated color matches closely.
- **13 Wardrobe Categories & 14 Style Tags:** Organize `Tops`, `Jackets`, `Pants`, `Skirts`, `Dresses`, `Abayas`, `Sets & Suits`, `Activewear`, `Shoes`, `Bags`, `Hijabs & Scarves`, `Jewelry`, and `Accessories` with favorites and Saved Try-On Looks linked directly to the clothing pieces used.
- **Style Me (3 Styling Modes):**
  - **Manual:** Mix and match pieces by category to save or try on custom outfits.
  - **Magic Mood:** Pick a feeling from Home or Style Me and let Gemini generate 3 complete outfits strictly from clothes you already own, learning from your Love, Dislike, and Swap feedback in Style Memory.
  - **Recreate:** Upload an inspiration photo from Pinterest or Instagram to match similar pieces from your own closet, see close alternatives, and list missing staples.
- **Magic Mirror (Virtual Try-On):** Preview complete multi-item outfits either **On Me (My Face)** using a head-and-shoulders face photo plus optional height/weight/hijab preferences, or on a **White Boutique Mannequin**. Uses `FLUX.2-klein-9B` (Hugging Face Spaces + Cloudflare Workers AI high-quality fallback) for face fidelity and `FLUX.2-klein-4B` for mannequin renders, with a full-screen look viewer, auto-save on favorite, and MAGiCORA-watermarked downloads.
- **Real-Date Weekly Outfit Calendar (`DD/MM/YYYY`):** Plan up to 3 occasion-tagged outfits per day (Work, University, Gym, Going Out, Casual, or custom) from Saved Outfits, Saved Try-On Looks, or direct Closet picks. Includes custom week start day, Prev/Next week navigation, Jump to Date picker, 1-tap Copy Last Week, and automatic outfit history.
- **Privacy-First 2-User Access & Zero-Prompt AI Setup:** Enforced in `firestore.rules` with a private `allowedUsers/{email}` allowlist and read-only `appConfig/ai` studio config so API keys never enter Git or client source code.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, `vite-plugin-pwa`
- **Backend & Auth:** Firebase Authentication (Google Sign-In), Cloud Firestore, Firebase Hosting
- **AI & Image Pipeline:** Google Gemini API (`@google/genai` Interactions API), Hugging Face Gradio Spaces (`FLUX.2-klein-9B` / `4B`), Cloudflare Workers AI (`@cf/black-forest-labs/flux-2-klein-4b` & `flux-2-klein-9b`)
- **Testing:** Vitest + React Testing Library (`25` test files, `108` tests)

## Local Development

```bash
npm install
npm run dev
```

When `.env` is not configured, MAGiCORA starts in **Local Demo Mode** (storing data in `localStorage`) so you can test the UI without Firebase credentials.

Run tests and production build:

```bash
npm test
npm run build
```

## Deploying Your Own Instance (Free Tier)

1. Create a free Firebase project at https://console.firebase.google.com/ (Spark plan).
2. Enable **Authentication > Sign-in method > Google** and create a **Cloud Firestore** database.
3. In Firestore Data, create a collection named `allowedUsers` and add document IDs matching your exact lowercase Google email addresses (for example `user1@gmail.com` with `{ active: true }`).
4. Deploy the Worker in `cloudflare-worker/worker.js` to Cloudflare Workers (free tier) with an `AI` Workers AI binding and a `MAGICORA_WORKER_KEY` secret. See `cloudflare-worker/README.md` for step-by-step instructions.
5. In Firestore Data, create `appConfig/ai` with string fields:
   - `geminiApiKey`: your Google AI Studio Gemini API key
   - `studioCardWorkerUrl`: your Cloudflare Worker URL
   - `studioCardWorkerKey`: your `MAGICORA_WORKER_KEY` secret
   - `hfToken` *(optional)*: a free Hugging Face Read token for higher ZeroGPU quota
6. Copy `.env.example` to `.env` with your `VITE_FIREBASE_*` web app keys, and copy `.firebaserc.example` to `.firebaserc` with your Firebase project ID.
7. Build and deploy:

```bash
npm run build
npx -y firebase-tools@latest login
npx -y firebase-tools@latest deploy --only firestore:rules,hosting
```
