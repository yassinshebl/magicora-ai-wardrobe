const ALLOWED_ORIGINS = new Set([
  'https://magicora-9b6a2.web.app',
  'https://magicora-9b6a2.firebaseapp.com',
  'http://localhost:5173',
]);

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : 'https://magicora-9b6a2.web.app';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Magicora-Key',
  };
}

function clampDim(val, fallback) {
  const n = Number.parseInt(String(val ?? ''), 10);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.max(512, Math.min(1024, n));
  return Math.round(clamped / 64) * 64;
}

function decodeImageDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    dataUrl.trim(),
  );
  if (!match) return null;
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  try {
    const binary = atob(match[2].replace(/\s+/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    if (env.MAGICORA_WORKER_KEY) {
      const provided = request.headers.get('X-Magicora-Key') || '';
      if (provided !== env.MAGICORA_WORKER_KEY) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { ...headers, 'Content-Type': 'application/json' },
        });
      }
    }

    const body = await request.json().catch(() => null);
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim().slice(0, 3600) : '';
    if (!prompt) {
      return new Response(JSON.stringify({ error: 'Missing prompt' }), {
        status: 400,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    const width = clampDim(body?.width, 1024);
    const height = clampDim(body?.height, 1024);
    const quality = body?.quality === 'high' ? 'high' : 'standard';
    const hasRawInputImage = typeof body?.inputImage === 'string' && body.inputImage.trim().length > 0;
    const inputBlob = hasRawInputImage ? decodeImageDataUrl(body.inputImage) : null;
    if (hasRawInputImage && !inputBlob) {
      return new Response(JSON.stringify({ error: 'Invalid input image' }), {
        status: 400,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    const hasRawColorSwatch =
      typeof body?.colorSwatchImage === 'string' && body.colorSwatchImage.trim().length > 0;
    const swatchBlob = hasRawColorSwatch ? decodeImageDataUrl(body.colorSwatchImage) : null;
    if (hasRawColorSwatch && !swatchBlob) {
      return new Response(JSON.stringify({ error: 'Invalid color swatch image' }), {
        status: 400,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    const buildMultipart = () => {
      const form = new FormData();
      form.append('prompt', prompt);
      form.append('width', String(width));
      form.append('height', String(height));
      let imageSlot = 0;
      if (inputBlob) {
        const ext = inputBlob.type === 'image/png' ? 'png' : inputBlob.type === 'image/webp' ? 'webp' : 'jpg';
        form.append(`input_image_${imageSlot++}`, inputBlob, `ref.${ext}`);
      }
      if (swatchBlob) {
        const ext = swatchBlob.type === 'image/png' ? 'png' : swatchBlob.type === 'image/webp' ? 'webp' : 'jpg';
        form.append(`input_image_${imageSlot++}`, swatchBlob, `swatch.${ext}`);
      }
      const formResp = new Response(form);
      return {
        body: formResp.body,
        contentType: formResp.headers.get('content-type'),
      };
    };

    const modelsToTry =
      quality === 'high'
        ? [
            { id: '@cf/black-forest-labs/flux-2-klein-9b', label: 'flux-2-klein-9b' },
            { id: '@cf/black-forest-labs/flux-2-klein-4b', label: 'flux-2-klein-4b' },
          ]
        : [{ id: '@cf/black-forest-labs/flux-2-klein-4b', label: 'flux-2-klein-4b' }];

    let lastErr = null;
    for (const target of modelsToTry) {
      try {
        const result = await env.AI.run(target.id, {
          multipart: buildMultipart(),
        });

        if (result?.image) {
          return new Response(
            JSON.stringify({
              image: result.image,
              mimeType: 'image/jpeg',
              model: target.label,
            }),
            { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } },
          );
        }
        lastErr = new Error('No image generated');
      } catch (err) {
        lastErr = err;
      }
    }

    // If text-only Studio Card fails on flux-2-klein (non-quota), fall back to flux-1-schnell
    const msg = String(lastErr?.message || lastErr || 'AI generation failed');
    const isQuota = /quota|limit|429|neuron/i.test(msg);
    if (!inputBlob && !swatchBlob && !isQuota) {
      try {
        const fallback = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', {
          prompt: prompt.slice(0, 600),
          steps: 4,
        });
        if (fallback?.image) {
          return new Response(
            JSON.stringify({
              image: fallback.image,
              mimeType: 'image/jpeg',
              model: 'flux-1-schnell',
            }),
            { status: 200, headers: { ...headers, 'Content-Type': 'application/json' } },
          );
        }
      } catch {
        // Return primary error below
      }
    }

    return new Response(JSON.stringify({ error: msg.slice(0, 220) }), {
      status: isQuota ? 429 : 502,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  },
};
