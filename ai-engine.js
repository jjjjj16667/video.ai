const WORKER_URL = 'https://video-ai.jjjjj-16667.workers.dev/';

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
      const chatData = await chatRes.json();
      if (chatData && chatData.reply) engPrompt = chatData.reply;
    } catch (e) {}

    const seed = Math.floor(Math.random() * 1000000);
    const encoded = encodeURIComponent(engPrompt + ', masterpiece, ultra detailed, 8k');
    return `https://pollinations.ai{encoded}?width=1024&height=1024&model=flux&seed=${seed}&nologo=true`;
  },

  // 2. ガチのText-to-Video動画生成AI（Hugging Face LTX-Video 連携）
  async generateVideo(prompt) {
    const res = await fetch(WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'video', prompt })
    });
    const data = await res.json();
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
    const data = await res.json();
    return (data && data.reply) ? data.reply : prompt;
  }
};

window.CustomAIEngine = EngineImpl;
window.AIEngine = EngineImpl;
