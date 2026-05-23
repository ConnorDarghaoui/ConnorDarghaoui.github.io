const DEFAULT_ALLOWED_ORIGINS = [
  'https://connordarghaoui.github.io',
  'http://127.0.0.1:4000',
  'http://localhost:4000'
];

function getAllowedOrigins(env) {
  if (!env.ALLOWED_ORIGINS) {
    return DEFAULT_ALLOWED_ORIGINS;
  }

  return env.ALLOWED_ORIGINS
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function getCorsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const allowedOrigins = getAllowedOrigins(env);
  const allowOrigin = origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0];

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin'
  };
}

function jsonResponse(request, env, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...getCorsHeaders(request, env),
      'Content-Type': 'application/json'
    }
  });
}

async function readContactPayload(request) {
  const contentType = request.headers.get('Content-Type') || '';

  if (contentType.includes('application/json')) {
    return request.json();
  }

  const rawBody = await request.text();

  if (!rawBody.trim()) {
    return {};
  }

  try {
    return JSON.parse(rawBody);
  } catch (_error) {
    return Object.fromEntries(new URLSearchParams(rawBody));
  }
}

function normalizeField(value) {
  return String(value || '').trim();
}

function buildTelegramMessage(payload) {
  const subject = normalizeField(payload.subject) || 'Contact Form Submission';

  return [
    'Nuevo mensaje desde el portfolio',
    '',
    `Nombre: ${normalizeField(payload.name)}`,
    `Email: ${normalizeField(payload.email)}`,
    `Asunto: ${subject}`,
    '',
    normalizeField(payload.message)
  ].join('\n');
}

async function sendTelegramMessage(env, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
    return {
      ok: false,
      error: 'Telegram secrets are not configured'
    };
  }

  const telegramResponse = await fetch(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_ID,
        text
      })
    }
  );

  const bodyText = await telegramResponse.text();
  let body;

  try {
    body = JSON.parse(bodyText);
  } catch (_error) {
    body = { description: bodyText };
  }

  if (!telegramResponse.ok || body.ok !== true) {
    return {
      ok: false,
      error: body.description || `Telegram API returned HTTP ${telegramResponse.status}`
    };
  }

  return { ok: true };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowedOrigins = getAllowedOrigins(env);

    if (origin && !allowedOrigins.includes(origin)) {
      return jsonResponse(request, env, { success: false, error: 'Forbidden origin' }, 403);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: getCorsHeaders(request, env)
      });
    }

    if (request.method !== 'POST') {
      return jsonResponse(request, env, { success: false, error: 'Method not allowed' }, 405);
    }

    let payload;

    try {
      payload = await readContactPayload(request);
    } catch (_error) {
      return jsonResponse(request, env, { success: false, error: 'Invalid request body' }, 400);
    }

    const name = normalizeField(payload.name);
    const email = normalizeField(payload.email);
    const message = normalizeField(payload.message);

    if (!name || !email || !message) {
      return jsonResponse(request, env, { success: false, error: 'Missing required fields' }, 400);
    }

    const delivery = await sendTelegramMessage(env, buildTelegramMessage(payload));

    if (!delivery.ok) {
      return jsonResponse(request, env, {
        success: false,
        error: delivery.error
      }, 502);
    }

    return jsonResponse(request, env, {
      success: true,
      message: 'Message sent successfully'
    });
  }
};
