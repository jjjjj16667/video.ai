const WORKER_URL = 'https://' + 'ai-backend.jjjjj-16667.workers.dev';

const EngineImpl = {
  async callWorker(payload) {
    const res = await fetch(WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    if (!text) throw new Error('サーバーからの応答が空です (' + res.status + ')');
    const data = JSON.parse(text);
    if (!res.ok || data.error) {
      throw new Error(data.error || 'APIエラー (' + res.status + ')');
    }
    return data;
  },

  // 1. 日本語プロンプト翻訳・チャット（そのまま維持）
  async chat(prompt) {
    try {
      const data = await this.callWorker({ type: 'chat', prompt });
      return data.reply || prompt;
    } catch (e) {
      return prompt;
    }
  },

  // 2. 高画質画像生成（そのまま維持）
  async generateImage(prompt) {
    const engPrompt = await this.chat(prompt);
    const data = await this.callWorker({ type: 'image', prompt: engPrompt });
    if (!data.imageUrl) throw new Error('画像データの取得に失敗しました');
    return data.imageUrl;
  },

  // 3. 本物の動画生成AI（Text-to-Video API）
  async generateVideo(prompt) {
    const engPrompt = await this.chat(prompt);
    const data = await this.callWorker({ type: 'video', prompt: engPrompt });
    if (!data.videoUrl) throw new Error('動画データの取得に失敗しました');
    return data.videoUrl;
  }
};

window.CustomAIEngine = EngineImpl;
window.AIEngine = EngineImpl;
