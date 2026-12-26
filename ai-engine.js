const WORKER_URL = 'https://' + 'ai-backend.jjjjj-16667.workers.dev';

const EngineImpl = {
  // 共通：日本語プロンプトを英語に翻訳・拡張
  async translatePrompt(prompt) {
    try {
      const res = await fetch(WORKER_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'chat', prompt })
      });
      const text = await res.text();
      if (text) {
        const data = JSON.parse(text);
        if (data && data.reply) return data.reply;
      }
    } catch (e) {}
    return prompt;
  },

  // 1. 高画質画像生成AI（完全無料・FLUX）
  async generateImage(prompt) {
    const engPrompt = await this.translatePrompt(prompt);
    const seed = Math.floor(Math.random() * 1000000);
    const encoded = encodeURIComponent(engPrompt + ', masterpiece, ultra detailed, 8k');
    return 'https://' + 'image.pollinations.ai/prompt/' + encoded + '?width=1024&height=1024&model=flux&seed=' + seed + '&nologo=true';
  },

  // 2. 動画生成AI（完全無料・AI画像＋カメラワーク＆BGM合成）
  async generateVideo(prompt) {
    const imageUrl = await this.generateImage(prompt);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('AI画像の読み込みに失敗しました'));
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
  },

  // 3. チャット
  async chat(prompt) {
    return await this.translatePrompt(prompt);
  }
};

window.CustomAIEngine = EngineImpl;
window.AIEngine = EngineImpl;
