const WORKER_URL = 'https://' + 'ai-backend.jjjjj-16667.workers.dev';
// 👇 新しく発行された Colab のURLに書き換える
const COLAB_VIDEO_URL = 'https://rca-split-technical-adapted.trycloudflare.com/';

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

  // 3. Google Colab 無料GPU（タイムアウトゼロ・非同期ジョブ方式）
  async generateVideo(prompt) {
    const engPrompt = await this.chat(prompt);

    const startRes = await fetch(COLAB_VIDEO_URL + '/start-video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: engPrompt })
    });
    if (!startRes.ok) throw new Error('Colab受付エラー (' + startRes.status + ')');
    const { jobId } = await startRes.json();

    // 3秒ごとに完成を確認（最大3分）
    for (let i = 0; i < 60; i++) {
      await new Promise(r => setTimeout(r, 3000));
      const checkRes = await fetch(COLAB_VIDEO_URL + '/check-video/' + jobId);
      const statusData = await checkRes.json();
      if (statusData.status === 'done' && statusData.videoUrl) {
        return statusData.videoUrl;
      }
      if (statusData.status === 'error') {
        throw new Error('Colab生成エラー: ' + statusData.error);
      }
    }
    throw new Error('動画生成がタイムアウトしました');
  }
};

window.CustomAIEngine = EngineImpl;
window.AIEngine = EngineImpl;
