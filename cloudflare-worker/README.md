# MAGiCORA Studio Catalog & Mirror Worker (Cloudflare Workers AI)

This lightweight Cloudflare Worker powers two features on Cloudflare's free Workers AI tier (10,000 free neurons/day, resets daily at 00:00 UTC, no credit card required):

- **Standard mode (`quality: "standard"`, default):** Uses `@cf/black-forest-labs/flux-2-klein-4b` (~104 neurons/image, ~90 free images/day) for Studio Catalog Cards (text-to-image or photo-referenced image-to-image) and White Mannequin try-on fallback.
- **High-quality Face mode (`quality: "high"`):** Uses `@cf/black-forest-labs/flux-2-klein-9b` (~1,410 neurons/image) for high-fidelity **On Me (My Face)** try-on fallback when Hugging Face ZeroGPU is busy, with automatic fallback to `flux-2-klein-4b`.

## Quick Setup

1. Sign up for a free Cloudflare account at https://dash.cloudflare.com/sign-up.
2. Open **Compute (Workers)** -> **Workers & Pages** -> **Create** -> **Start with Hello World!**, name it `magicora-studio-cards`, and click **Deploy**.
3. Click **Edit code**, paste the contents of `worker.js`, and click **Deploy**.
4. Open **Settings** -> **Bindings** -> **Add** -> **Workers AI**, set the variable name to `AI`, and click **Deploy**.
5. Open **Settings** -> **Variables and Secrets** -> **Add**, create a **Secret** named `MAGICORA_WORKER_KEY` with a strong random password, and click **Deploy**.
6. In Firebase Console -> Firestore -> `appConfig` -> `ai`, add:
   - `studioCardWorkerUrl`: your Worker URL (`https://magicora-studio-cards.<subdomain>.workers.dev`)
   - `studioCardWorkerKey`: the same secret value from step 5
