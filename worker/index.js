const json = (body, status, headers) => new Response(JSON.stringify(body), {
  status,
  headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' }
});

function corsHeaders(request, env) {
  const headers = { Vary: 'Origin' };
  if (request.headers.get('Origin') === env.APP_ORIGIN) {
    headers['Access-Control-Allow-Origin'] = env.APP_ORIGIN;
    headers['Access-Control-Allow-Methods'] = 'POST, GET, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
    headers['Access-Control-Max-Age'] = '86400';
  }
  return headers;
}

async function authenticate(request, env) {
  const match = /^Bearer\s+(.+)$/i.exec(request.headers.get('Authorization') || '');
  if (!match) return { error: 'login_required', status: 401 };
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY || !env.ALLOWED_USER_ID) {
    return { error: 'auth_not_configured', status: 503 };
  }

  let response;
  try {
    response = await fetch(`${env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/user`, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${match[1]}`
      }
    });
  } catch (error) {
    return { error: 'auth_service_unreachable', status: 502 };
  }
  if (!response.ok) return { error: 'invalid_session', status: 401 };

  let user;
  try {
    user = await response.json();
  } catch (error) {
    return { error: 'auth_service_invalid_response', status: 502 };
  }
  if (!user || user.id !== env.ALLOWED_USER_ID) {
    return { error: 'user_not_allowed', status: 403 };
  }
  return { user };
}

export default {
  async fetch(request, env) {
    const headers = corsHeaders(request, env);
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return json({ ok: true }, 200, headers);
    }

    const origin = request.headers.get('Origin');
    if (!env.APP_ORIGIN || origin !== env.APP_ORIGIN) {
      return json({ error: 'origin_not_allowed' }, 403, headers);
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST' || (url.pathname !== '/' && url.pathname !== '/api/video')) {
      return json({ error: 'not_found' }, 404, headers);
    }

    const auth = await authenticate(request, env);
    if (auth.error) return json({ error: auth.error }, auth.status, headers);

    let body;
    try {
      body = await request.json();
    } catch (error) {
      return json({ error: 'invalid_json' }, 400, headers);
    }
    if (!body || body.type !== 'video' || typeof body.prompt !== 'string') {
      return json({ error: 'expected_video_prompt' }, 400, headers);
    }
    const prompt = body.prompt.trim();
    if (!prompt || prompt.length > 2000) {
      return json({ error: 'prompt_must_be_1_to_2000_characters' }, 400, headers);
    }

    if (!env.VIDEO_PROVIDER_URL || !env.VIDEO_PROVIDER_TOKEN) {
      return json({ error: 'video_provider_not_configured' }, 503, headers);
    }
    let providerUrl;
    try {
      providerUrl = new URL(env.VIDEO_PROVIDER_URL);
    } catch (error) {
      return json({ error: 'video_provider_url_invalid' }, 503, headers);
    }
    if (providerUrl.protocol !== 'https:') {
      return json({ error: 'video_provider_must_use_https' }, 503, headers);
    }

    let providerResponse;
    try {
      providerResponse = await fetch(providerUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.VIDEO_PROVIDER_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ prompt })
      });
    } catch (error) {
      return json({ error: 'video_provider_unreachable' }, 502, headers);
    }
    if (!providerResponse.ok) {
      return json({ error: 'video_provider_request_failed' }, 502, headers);
    }

    let result;
    try {
      result = await providerResponse.json();
    } catch (error) {
      return json({ error: 'video_provider_invalid_response' }, 502, headers);
    }
    if (typeof result.videoUrl !== 'string') {
      return json({ error: 'video_provider_missing_video_url' }, 502, headers);
    }
    let videoUrl;
    try {
      videoUrl = new URL(result.videoUrl);
    } catch (error) {
      return json({ error: 'video_provider_invalid_video_url' }, 502, headers);
    }
    if (videoUrl.protocol !== 'https:') {
      return json({ error: 'video_provider_video_url_must_use_https' }, 502, headers);
    }

    return json({ videoUrl: videoUrl.toString() }, 200, headers);
  }
};
