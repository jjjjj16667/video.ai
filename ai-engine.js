// ============================================================================
// 🎨🎬 自作 AIアート画像 ＆ 自動作曲BGM付き動画生成エンジン (ai-engine.js)
// ============================================================================

window.CustomAIEngine = {
  // 文字列から固有のシード値を生成（同じ言葉なら再現性があり、言葉を変えると全く違うアートになる）
  hashPrompt(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  },

  // シード付き疑似乱数生成器
  createRNG(seed) {
    let s = seed || 123456789;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  },

  // プロンプトの意味解析（日本語・英語両対応）
  analyzePrompt(prompt) {
    const p = prompt.toLowerCase();
    const seed = this.hashPrompt(prompt);
    const rng = this.createRNG(seed);

    let theme = 'fantasy';
    let palette = ['#0f172a', '#312e81', '#6d28d9', '#38bdf8', '#f472b6'];
    let scaleNotes = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25]; // ペンタトニック（神秘的）

    if (/宇宙|星|銀河|月|space|galaxy|star|moon|night/.test(p)) {
      theme = 'cosmos';
      palette = ['#020617', '#0f172a', '#1e1b4b', '#38bdf8', '#e879f9'];
      scaleNotes = [220.00, 261.63, 329.63, 392.00, 493.88, 659.25];
    } else if (/サイバー|ネオン|未来|都市|cyber|neon|future|city/.test(p)) {
      theme = 'cyber';
      palette = ['#090d16', '#1e1b4b', '#be185d', '#06b6d4', '#facc15'];
      scaleNotes = [196.00, 233.08, 261.63, 293.66, 349.23, 392.00];
    } else if (/炎|火|夕焼け|ドラゴン|赤|fire|dragon|sunset|flame|red/.test(p)) {
      theme = 'fire';
      palette = ['#1c0a00', '#450a0a', '#9a3412', '#f97316', '#fde047'];
      scaleNotes = [220.00, 246.94, 261.63, 329.63, 349.23, 440.00];
    } else if (/森|自然|緑|花|エルフ|forest|nature|green|flower|tree/.test(p)) {
      theme = 'nature';
      palette = ['#022c22', '#064e3b', '#047857', '#34d399', '#fef08a'];
      scaleNotes = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25];
    } else if (/海|水|氷|オーロラ|青|ocean|water|ice|aurora|blue/.test(p)) {
      theme = 'ocean';
      palette = ['#041226', '#0c4a6e', '#0284c7', '#2dd4bf', '#bae6fd'];
      scaleNotes = [246.94, 293.66, 329.63, 369.99, 440.00, 493.88];
    }

    const hasUnicorn = /ユニコーン|馬|ペガサス|unicorn|horse|pegasus/.test(p);
    const hasMagic = /魔法|魔方陣|光|天使|magic|angel|crystal/.test(p);
    const hasPlanet = /惑星|地球|月|宇宙|planet|earth|moon|cosmos/.test(p);

    return { prompt, theme, palette, scaleNotes, rng, seed, hasUnicorn, hasMagic, hasPlanet };
  },

  // 1フレーム描画エンジン（高画質画像＆動画共通のコア）
  renderFrame(ctx, w, h, spec, t) {
    const rng = this.createRNG(spec.seed);
    const [c0, c1, c2, c3, c4] = spec.palette;

    // 1. 背景グラデーション
    const bg = ctx.createLinearGradient(0, 0, w * 0.3, h);
    bg.addColorStop(0, c0);
    bg.addColorStop(0.5, c1);
    bg.addColorStop(1, c2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 2. ゆらめくオーロラ・エネルギーウェーブ
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 20) {
        const wave = Math.sin(x * 0.008 + t * 1.5 + layer * 2) * (h * 0.14)
                   + Math.cos(x * 0.015 - t + layer) * (h * 0.07);
        const y = h * (0.45 + layer * 0.12) + wave;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, h * 0.2, 0, h);
      grad.addColorStop(0, layer % 2 === 0 ? c3 + '55' : c4 + '44');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.restore();

    // 3. 星屑・光の粒子（シード固定＋時間アニメーション）
    for (let i = 0; i < 70; i++) {
      const bx = rng() * w;
      const by = rng() * h * 0.85;
      const size = 1 + rng() * 2.5;
      const speed = 15 + rng() * 35;
      const px = (bx + t * speed) % w;
      const py = (by + Math.sin(t * 2 + i) * 8 + h) % h;
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.5 + i));

      ctx.fillStyle = i % 3 === 0 ? c4 : '#ffffff';
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(px, py, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 4. モチーフ描画（惑星・魔法陣・ユニコーン/シルエットなど）
    const cx = w * 0.5;
    const cy = h * 0.44;

    if (spec.hasPlanet || spec.theme === 'cosmos') {
      // 輝く惑星とリング
      const r = Math.min(w, h) * 0.17;
      const pGrad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
      pGrad.addColorStop(0, c4);
      pGrad.addColorStop(0.6, c3);
      pGrad.addColorStop(1, c0);
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.25 + Math.sin(t * 0.5) * 0.05);
      ctx.strokeStyle = c4 + '99';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.9, r * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (spec.hasMagic || spec.theme === 'fantasy') {
      // 回転する幾何学魔法陣
      const r = Math.min(w, h) * 0.22;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.4);
      ctx.strokeStyle = c4 + '88';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();

      for (let k = 0; k < 2; k++) {
        ctx.rotate(Math.PI / 3);
        ctx.strokeRect(-r * 0.58, -r * 0.58, r * 1.16, r * 1.16);
      }
      ctx.restore();
    }

    if (spec.hasUnicorn) {
      // 光り輝くユニコーンのシルエット＆角のオーラ
      ctx.save();
      const ux = cx + Math.sin(t * 1.2) * 10;
      const uy = cy + Math.cos(t * 2) * 6;
      ctx.translate(ux, uy);
      ctx.shadowColor = c4;
      ctx.shadowBlur = 25;
      ctx.fillStyle = '#ffffff';

      // 首・頭部・たてがみ・角の美しいベクター造形
      ctx.beginPath();
      ctx.moveTo(-30, 50);
      ctx.quadraticCurveTo(-20, -10, 5, -35);
      ctx.lineTo(38, -22);
      ctx.quadraticCurveTo(32, -5, 12, -5);
      ctx.quadraticCurveTo(8, 25, 18, 50);
      ctx.closePath();
      ctx.fill();

      // 螺旋の角
      ctx.strokeStyle = c4;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(12, -32);
      ctx.lineTo(42, -72);
      ctx.stroke();
      ctx.restore();
    }

    // 5. 前景の幻想的な山並み / 建築シルエット
    ctx.fillStyle = c0 + 'ee';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 30) {
      const mh = h * 0.16 + Math.sin(x * 0.01 + spec.seed) * 28 + Math.cos(x * 0.025) * 14;
      ctx.lineTo(x, h - mh);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // 6. シネマティック枠と署名ウォーターマーク
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`✦ AI STUDIO ENGINE | ${spec.prompt.slice(0, 28)}`, 16, h - 14);
  },

  // 高画質アート画像生成 (1024x576)
  async generateImage(prompt) {
    const spec = this.analyzePrompt(prompt);
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 576;
    const ctx = canvas.getContext('2d');
    this.renderFrame(ctx, canvas.width, canvas.height, spec, 1.2);
    return canvas.toDataURL('image/png');
  },

  // オリジナル自動作曲BGM付きアニメーション動画生成 (4秒 / 30fps / WebM)
  async generateVideo(prompt) {
    const spec = this.analyzePrompt(prompt);
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 432;
    const ctx = canvas.getContext('2d');
 
    // 2. ガチのText-to-Video動画生成AI呼び出し（Hugging Face LTX-Video 連携）
  async generateVideo(prompt) {
    const workerUrl = 'https://workers.dev';
    const res = await fetch(workerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'video', prompt })
    });
    const data = await res.json();
    if (!res.ok || !data.videoUrl) {
      throw new Error(data.error || 'AI動画生成に失敗しました');
    }
    return data.videoUrl;
  }

    let step = 0;
    const playNote = () => {
      if (audioCtx.state === 'closed') return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const freq = notes[(step + (spec.seed % 3)) % notes.length];
      osc.type = spec.theme === 'cyber' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);

      gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08, audioCtx.currentTime + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.45);

      osc.connect(gain);
      gain.connect(dest);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.46);
      step++;
    };

    playNote();
    const musicTimer = setInterval(playNote, 450);

    const vStream = canvas.captureStream(30);
    const combined = new MediaStream([
      ...vStream.getVideoTracks(),
      ...dest.stream.getAudioTracks()
    ]);

    const recorder = new MediaRecorder(combined, { mimeType: 'video/webm' });
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

    const startTime = performance.now();
    const animTimer = setInterval(() => {
      const t = (performance.now() - startTime) / 1000;
      this.renderFrame(ctx, canvas.width, canvas.height, spec, t);
    }, 33);

    return await new Promise((resolve) => {
      recorder.onstop = () => {
        clearInterval(animTimer);
        clearInterval(musicTimer);
        audioCtx.close();
        const blob = new Blob(chunks, { type: 'video/webm' });
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(blob);
      };
      recorder.start();
      setTimeout(() => recorder.stop(), 4000);
    });
  }
};
