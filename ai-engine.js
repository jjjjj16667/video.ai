const WORKER_URL = 'https://' + 'ai-backend.jjjjj-16667.workers.dev';
const COLAB_VIDEO_URL = 'https://' + 'camping-show-animals-nine.trycloudflare.com';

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

  // 3. Google Colab 無料GPUによるガチの動画生成AI（Text-to-Video）
  async generateVideo(prompt) {
    const engPrompt = await this.chat(prompt);
    const res = await fetch(COLAB_VIDEO_URL + '/generate-video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: engPrompt })
    });
    const text = await res.text();
    if (!text) throw new Error('Colabサーバーからの応答が空です');
    const data = JSON.parse(text);
    if (!res.ok || !data.videoUrl) {
      throw new Error(data.error || 'Colab動画生成エラー');
    }
    return data.videoUrl;
  }
};

window.CustomAIEngine = EngineImpl;
window.AIEngine = EngineImpl;
