const WORKER_URL = 'https://' + 'ai-backend.jjjjj-16667.workers.dev';

const EngineImpl = {
  async callWorker(payload) {
    const res = await fetch(WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    if (!text) throw new Error(`サーバーからの応答が空です (${res.status})`);
    const data = JSON.parse(text);
    if (!res.ok || data.error) {
      throw new Error(data.error || `APIエラー (${res.status})`);
    }
    return data;
  },

  // 1. 日本語プロンプト翻訳・チャット
  async chat(prompt) {
    try {
      const data = await this.callWorker({ type: 'chat', prompt });
      return data.reply || prompt;
    } catch (e) {
      return prompt;
    }
  },

  // 2. 高画質画像生成（45秒クールダウンなし）
  async generateImage(prompt) {
    const engPrompt = await this.chat(prompt);
    const data = await this.callWorker({ type: 'image', prompt: engPrompt });
    if (!data.imageUrl) throw new Error('画像データの取得に失敗しました');
    return data.imageUrl;
  },

  // 3. 動画生成（45秒クールダウンなし・高画質AI画像＋カメラワーク＆BGM合成）
  async generateVideo(prompt) {
    const imageUrl = await this.generateImage(prompt);

    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('ベース画像の読み込みに失敗しました'));
      img.src = imageUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');

    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const dest = audioCtx.createMediaStreamDestination();
    [261.63, 329.63, 392.00, 493.88].forEach((freq) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.03, audioCtx.currentTime + 1.0);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 4.0);
      osc.connect(gain);
      gain.connect(dest);
      osc.start();
      osc.stop(audioCtx.currentTime + 4.0);
    });

    const videoStream = canvas.captureStream(30);
    const combinedStream = new MediaStream([
      ...videoStream.getVideoTracks(),
      ...dest.stream.getAudioTracks()
    ]);

    const recorder = new MediaRecorder(combinedStream, { mimeType: 'video/webm' });
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

    const recordingDone = new Promise((resolve) => {
      recorder.onstop = () => {
        audioCtx.close();
        resolve(URL.createObjectURL(new Blob(chunks, { type: 'video/webm' })));
      };
    });

    const particles = Array.from({ length: 25 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 2.5 + 1,
      speedY: -(Math.random() * 0.8 + 0.3),
      alpha: Math.random() * 0.7 + 0.3
    }));

    recorder.start();
    const duration = 4000;
    const startTime = performance.now();

    function renderFrame(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const scale = 1.0 + progress * 0.14;
      const offsetX = Math.sin(progress * Math.PI) * -15;
      const w = canvas.width * scale;
      const h = canvas.height * scale;
      ctx.drawImage(img, (canvas.width - w) / 2 + offsetX, (canvas.height - h) / 2, w, h);

      particles.forEach((p) => {
        p.y += p.speedY;
        if (p.y < 0) p.y = canvas.height;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 250, 220, ${p.alpha * (1 - progress * 0.3)})`;
        ctx.fill();
      });

      if (progress < 1) requestAnimationFrame(renderFrame);
      else recorder.stop();
    }

    requestAnimationFrame(renderFrame);
    return await recordingDone;
  }
};

window.CustomAIEngine = EngineImpl;
window.AIEngine = EngineImpl;
