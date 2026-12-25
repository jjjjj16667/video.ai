const WORKER_URL = 'https://' + 'ai-backend.jjjjj-16667.workers.dev';
const VIDEO_API_URL = window.AI_VIDEO_API_URL || '';

async function getVideoAccessToken() {
  if (typeof sb === 'undefined' || !sb || !sb.auth) {
    throw new Error('Supabase認証を初期化できません。ログインし直してください');
  }
  const { data, error } = await sb.auth.getSession();
  if (error) throw new Error(`認証情報を取得できません: ${error.message}`);
  const token = data && data.session && data.session.access_token;
  if (!token) throw new Error('動画APIを使うにはログインが必要です');
  return token;
}

const EngineImpl = {
  // 1. 高画質画像生成AI（FLUX）
  async generateImage(prompt) {
    let engPrompt = prompt;
    try {
      const chatRes = await fetch(WORKER_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'chat', prompt })
      });
      const text = await chatRes.text();
      if (text) {
        const chatData = JSON.parse(text);
        if (chatData && chatData.reply) engPrompt = chatData.reply;
      }
    } catch (e) {}

    const seed = Math.floor(Math.random() * 1000000);
    const encoded = encodeURIComponent(engPrompt + ', masterpiece, ultra detailed, 8k');
    return 'https://' + 'image.pollinations.ai/prompt/' + encoded + '?width=1024&height=1024&model=flux&seed=' + seed + '&nologo=true';
  },

  // 2. 動画生成API（設定された場合は新API、未設定なら既存Worker）
  async generateVideo(prompt) {
    const headers = { 'Content-Type': 'application/json' };
    if (VIDEO_API_URL) {
      headers.Authorization = `Bearer ${await getVideoAccessToken()}`;
    }
    const res = await fetch(VIDEO_API_URL || WORKER_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({ type: 'video', prompt })
    });
    const text = await res.text();
    if (!text) {
      throw new Error(`サーバーからの応答が空です (HTTP ${res.status})`);
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error(`JSON以外の応答 (HTTP ${res.status}): ${text.slice(0, 80)}`);
    }
    if (!res.ok || !data || !data.videoUrl) {
      throw new Error((data && data.error) || 'AI動画生成に失敗しました');
    }
    return data.videoUrl;
  },

  // 3. 付け足しAIチャット
  async chat(prompt) {
    const res = await fetch(WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'chat', prompt })
    });
    const text = await res.text();
    if (!text) return prompt;
    const data = JSON.parse(text);
    return (data && data.reply) ? data.reply : prompt;
  }
};

window.CustomAIEngine = EngineImpl;
window.AIEngine = EngineImpl;
