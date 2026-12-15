const ld = (s) => new Promise((r) => {
  const e = document.createElement('script');
  e.src = s;
  e.onload = r;
  document.head.appendChild(e);
});

let sb = null, me = null, prof = null, aiModels = [], chatContext = [];
let mesh = null, ren = null, scene = null, cam = null;

const msg = (t) => (document.getElementById('msg').textContent = t);
const show = (id) => {
  ['v-setup', 'v-auth', 'v-onboard', 'v-ban', 'v-theater', 'v-main'].forEach((v) =>
    document.getElementById(v).classList.add('hidden')
  );
  document.getElementById(id).classList.remove('hidden');
};

async function init() {
  await ld('https://' + 'cdn.jsdelivr.net' + '/npm/@supabase/supabase-js@2');
  await ld('https://' + 'cdn.jsdelivr.net' + '/npm/three@0.128.0/build/three.min.js');
  init3D();

  const q = new URLSearchParams(location.search);
  if (q.get('m')) {
    show('v-theater');
    document.getElementById('t-box').innerHTML =
      q.get('t') === 'video'
        ? `<video src="${q.get('m')}" controls autoplay loop></video>`
        : `<img src="${q.get('m')}">`;
    return;
  }
  
  const u = 'https://' + 'fukfqqdsvltlgbavqaxe.supabase.co';
  const k = 'sb_publishable_B985DE12t0v-5FGp8a6S5A_NKTIGPG3';
  sb = window.supabase.createClient(u, k);

  sb.auth.onAuthStateChange(async (_, s) => {
    if (!s) return show('v-auth');
    me = s.user;
    await loadProf();
  });
}

async function loadProf() {
  const { data } = await sb.from('profiles').select('*').eq('id', me.id).maybeSingle();
  if (!data || !data.username) return show('v-onboard');
  if (data.is_banned) return show('v-ban');

  prof = data;
  document.getElementById('d-name').textContent = '@' + data.username;
  document.getElementById('d-cred').textContent = '💎 ' + data.credits;
  document.getElementById('e-uname').value = data.username;
  if (data.is_admin) document.getElementById('b-admin').classList.remove('hidden');

  show('v-main');
  await loadAiModels();
  loadFeed();
  loadAnnouncements();
}

async function loadAiModels() {
  const { data } = await sb.from('ai_models').select('*').order('created_at', { ascending: true });
  aiModels = data || [];
  const fill = (id, type) => {
    const list = aiModels.filter((m) => m.type === type);
    document.getElementById(id).innerHTML = list
      .map((m) => `<option value="${m.id}">${m.name} (${m.cost === 0 ? '無料' : '-' + m.cost + '💎'})</option>`)
      .join('');
  };
  fill('vid-model-sel', 'video');
  fill('img-model-sel', 'image');
  fill('chat-model-sel', 'chat');
}

// ==========================================
// 付け足しAIチャット（0💎・無料使い放題）
// ==========================================
async function sendChat() {
  const input = document.getElementById('chat-in');
  const text = input.value.trim();
  if (!text) return msg('メッセージを入力してください');

  chatContext.push(text);
  const combinedPrompt = chatContext.join('、さらに ');
  const box = document.getElementById('chat-box');
  box.innerHTML += `<div class="chat-msg chat-user">${text}</div>`;
  const loadingId = 'ai-load-' + Date.now();
  box.innerHTML += `<div id="${loadingId}" class="chat-msg chat-ai">🤖 AIがアイデアを練っています...</div>`;
  box.scrollTop = box.scrollHeight;
  input.value = '';

  try {
    const workerUrl = 'https://' + 'ai-backend.jjjjj-16667.workers.dev';
    const res = await fetch(workerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'chat', prompt: combinedPrompt })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'AI応答エラー');
    document.getElementById(loadingId).innerHTML = `✨ <strong>AIの提案：</strong><br>${data.reply}<br><hr style="border-color:#334155;margin:6px 0"><span class="xs">現在の統合指示: 「${combinedPrompt}」</span>`;
  } catch (e) {
    document.getElementById(loadingId).textContent = '通信エラー: ' + e.message;
  }
  box.scrollTop = box.scrollHeight;
}

function clearChat() {
  chatContext = [];
  document.getElementById('chat-box').innerHTML =
    '<div class="chat-msg chat-ai">履歴をリセットしました！新しいアイデアを教えてください（ダイヤは減りません）。</div>';
}

function sendToStudio(target) {
  if (chatContext.length === 0) return msg('先にチャットでプロンプトを作成してください');
  const combined = chatContext.join(', ');
  document.getElementById(target === 'vid' ? 'vid-pr' : 'img-pr').value = combined;
  tab(target);
  msg('チャットで作成したプロンプトを転送しました！');
}
async function setOnboard() {
  const username = document.getElementById('f-uname').value.trim();
  if (!username) return msg('ユーザー名を入力してください');
  const { error } = await sb.from('profiles').upsert({
    id: me.id,
    username,
    email: me.email,
    credits: 10,
  });
  if (error) return msg('エラー: ' + error.message);
  msg('');
  loadProf();
}

async function updName() {
  const username = document.getElementById('e-uname').value.trim();
  if (!username) return msg('名前を入力してください');
  const { error } = await sb.from('profiles').update({ username }).eq('id', me.id);
  msg(error ? 'エラー: ' + error.message : '変更しました！');
  if (!error) loadProf();
}

async function addPost(url = null, type = 'text', txt = null) {
  const content = txt !== null ? txt : document.getElementById('post-txt').value.trim();
  const f = document.getElementById('post-file').files[0];
  let media_url = url, media_type = type;

  if (!url && f) {
    msg('アップロード中...');
    const path = `${me.id}/${Date.now()}_${f.name}`;
    const { error: e1 } = await sb.storage.from('media').upload(path, f);
    if (e1) return msg('アップロード失敗: ' + e1.message);
    media_url = sb.storage.from('media').getPublicUrl(path).data.publicUrl;
    media_type = f.type.startsWith('video') ? 'video' : 'image';
  }
  if (!content && !media_url) return msg('文章またはファイルを選択してください');

  const { error } = await sb.from('posts').insert({ user_id: me.id, content, media_url, media_type });
  if (error) return msg('投稿エラー: ' + error.message);

  document.getElementById('post-txt').value = '';
  document.getElementById('post-file').value = '';
  msg('投稿しました！');
  loadFeed();
  tab('sns');
}

async function loadFeed() {
  const { data } = await sb.from('posts').select('*,profiles(username)').order('created_at', { ascending: false }).limit(25);
  document.getElementById('feed').innerHTML =
    (data || []).map((p) => {
      const btn = p.media_url
        ? `<button class="bs" style="font-size:11px;padding:4px 8px;margin-top:4px" onclick="openTab('${p.media_url}','${p.media_type}')">↗ 新しいタブで開く</button>`
        : '';
      const del = (p.user_id === me.id || prof?.is_admin)
        ? `<span class="xs" style="cursor:pointer;color:#f87171;margin-left:8px" onclick="delPost('${p.id}')">[削除]</span>`
        : '';
      const m = p.media_url
        ? p.media_type === 'video'
          ? `<video src="${p.media_url}" controls></video>${btn}`
          : `<img src="${p.media_url}">${btn}`
        : '';
      return `<div class="post"><div class="btw"><div><strong>@${p.profiles?.username || '名無し'}</strong>${del}</div><span class="xs">${new Date(p.created_at).toLocaleString()}</span></div><p style="margin:6px 0;white-space:pre-wrap">${p.content || ''}</p>${m}</div>`;
    }).join('') || '投稿はまだありません';
}

async function delPost(id) {
  await sb.from('posts').delete().eq('id', id);
  loadFeed();
}

function openTab(u, t) {
  window.open(`${location.origin}${location.pathname}?m=${encodeURIComponent(u)}&t=${t}`, '_blank');
}

async function redeemCode() {
  const code = document.getElementById('code-in').value.trim();
  if (!code) return msg('コードを入力してください');
  const { data: promo } = await sb.from('promo_codes').select('*').eq('code', code).maybeSingle();
  if (!promo) return msg('無効なコードです');
  if (promo.used_count >= promo.max_uses) return msg('このコードは上限に達しました');

  const { error: redErr } = await sb.from('code_redemptions').insert({ user_id: me.id, code });
  if (redErr) return msg('このコードは既に使用済みです！');

  await sb.from('profiles').update({ credits: prof.credits + promo.reward }).eq('id', me.id);
  await sb.from('promo_codes').update({ used_count: promo.used_count + 1 }).eq('code', code);
  document.getElementById('code-in').value = '';
  msg(`🎉 コード適用成功！ +${promo.reward}💎 獲得しました！`);
  loadProf();
}

async function loadAnnouncements() {
  const { data } = await sb.from('announcements').select('*').order('created_at', { ascending: false }).limit(10);
  document.getElementById('mail-list').innerHTML =
    (data || []).map((a) => `<div style="background:#1e293b;padding:12px;border-radius:8px;margin-bottom:8px"><div class="btw"><strong>${a.title}</strong><span class="xs">${new Date(a.created_at).toLocaleDateString()}</span></div><p class="xs" style="color:#e2e8f0;margin:6px 0 0;white-space:pre-wrap">${a.body}</p></div>`).join('') || 'お知らせはありません';
}

async function gen(type) {
  const selId = type === 'video' ? 'vid-model-sel' : 'img-model-sel';
  const modelId = document.getElementById(selId).value;
  const model = aiModels.find((m) => m.id === modelId) || { name: '標準AI', cost: type === 'video' ? 5 : 2 };

  if (prof.credits < model.cost) return msg(`クレジット不足です！（必要: ${model.cost}💎）`);
  const pr = document.getElementById(type === 'video' ? 'vid-pr' : 'img-pr').value.trim();
  if (!pr) return msg('プロンプトを入力してください');

  const box = document.getElementById(type === 'video' ? 'vid-res' : 'img-res');
  const workerUrl = 'https://' + 'ai-backend.jjjjj-16667.workers.dev';

  try {
    if (type === 'image') {
      msg('⏳ 無料AIが画像を生成中です...');
      const res = await fetch(workerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'image', prompt: pr })
      });
      const data = await res.json();
      if (!res.ok || !data.imageUrl) throw new Error(data.error || '画像生成に失敗しました');

      await sb.from('profiles').update({ credits: prof.credits - model.cost }).eq('id', me.id);
      await loadProf();

      box.innerHTML = `<p class="xs">✨ [${model.name}] でAI画像生成完了！（-${model.cost}💎）</p><img src="${data.imageUrl}"><div class="flex" style="margin-top:8px"><button class="bs" onclick="openTab('${data.imageUrl}','image')">↗ 新しいタブで開く</button><button class="bp" onclick="addPost('${data.imageUrl}','image','[${model.name}] ${pr}')">🌐 SNSに投稿</button></div>`;
      msg('AI画像生成が完了しました！');
    } else {
      // 完全無料：AI生成イラスト ＋ カメラワーク演出 ＋ オリジナルBGM付き動画生成！
      msg('🎬 AIがシーンを描画し、カメラ演出とBGMを合成中です（約8秒かかります）...');

      // 1. まず低燃費AIでプロンプト通りの高画質シーンを生成
      const imgRes = await fetch(workerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'image', prompt: pr + ', cinematic wide shot, movie scene' })
      });
      const imgData = await imgRes.json();
      if (!imgRes.ok || !imgData.imageUrl) throw new Error(imgData.error || '映像ベース生成に失敗しました');

      const baseImg = new Image();
      baseImg.src = imgData.imageUrl;
      await new Promise((r) => (baseImg.onload = r));

      // 2. 録画用キャンバス準備（16:9 ワイド画面）
      const vCanvas = document.createElement('canvas');
      vCanvas.width = 640;
      vCanvas.height = 360;
      const ctx = vCanvas.getContext('2d');

      // 3. プロンプトに応じたオリジナルBGMを自動生成
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const dest = audioCtx.createMediaStreamDestination();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(330, audioCtx.currentTime + 2);
      osc.frequency.exponentialRampToValueAtTime(261.6, audioCtx.currentTime + 4);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      osc.connect(gain);
      gain.connect(dest);
      osc.start();

      // 4. 映像＋音声をミックスして4秒間録画
      const vStream = vCanvas.captureStream(30);
      const combinedStream = new MediaStream([
        ...vStream.getVideoTracks(),
        ...dest.stream.getAudioTracks()
      ]);
      const recorder = new MediaRecorder(combinedStream, { mimeType: 'video/webm' });
      const chunks = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

      let frame = 0;
      const animTimer = setInterval(() => {
        frame++;
        const scale = 1 + frame * 0.0018; // 映画のようにゆっくりズームイン
        const w = vCanvas.width * scale;
        const h = vCanvas.height * scale;
        const x = (vCanvas.width - w) / 2;
        const y = (vCanvas.height - h) / 2;
        ctx.drawImage(baseImg, x, y, w, h);

        // 光の粒子エフェクト
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        for (let i = 0; i < 12; i++) {
          const px = ((i * 97 + frame * 1.5) % vCanvas.width);
          const py = ((i * 53 + Math.sin(frame * 0.05 + i) * 20 + vCanvas.height) % vCanvas.height);
          ctx.beginPath();
          ctx.arc(px, py, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }, 33);

      const videoUrl = await new Promise((resolve) => {
        recorder.onstop = () => {
          clearInterval(animTimer);
          osc.stop();
          audioCtx.close();
          const blob = new Blob(chunks, { type: 'video/webm' });
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(blob);
        };
        recorder.start();
        setTimeout(() => recorder.stop(), 4000);
      });

      // 5. 成功後に初めてダイヤを引く
      await sb.from('profiles').update({ credits: prof.credits - model.cost }).eq('id', me.id);
      await loadProf();

      box.innerHTML = `<p class="xs">✨ [${model.name}] で音声付きAI動画生成完了！（-${model.cost}💎）</p><video src="${videoUrl}" controls autoplay loop></video><div class="flex" style="margin-top:8px"><button class="bs" onclick="openTab('${videoUrl}','video')">↗ 新しいタブで開く</button><button class="bp" onclick="addPost('${videoUrl}','video','[${model.name}] ${pr}')">🌐 SNSに投稿</button></div>`;
      msg('音声付きAI動画の生成が完了しました！');
    }

　　　// 開発者ツール
async function loadAdm() {
  const { data: users } = await sb.from('profiles').select('*').order('updated_at', { ascending: false });
  document.getElementById('adm-users').innerHTML = (users || []).map((u) => `
    <div class="btw" style="padding:8px 0;border-bottom:1px solid #334155">
      <div><strong>@${u.username || '未設定'}</strong> <span class="badge">💎 ${u.credits}</span> ${u.is_banned ? '<span class="badge" style="background:#7f1d1d;color:#fca5a5">BAN中</span>' : ''}</div>
      <div class="flex">
        <button class="bp" style="padding:4px 8px;font-size:11px" onclick="give('${u.id}',${u.credits + 10})">+10💎</button>
        <button class="${u.is_banned ? 'bg-green' : 'ba'}" style="padding:4px 8px;font-size:11px" onclick="toggleBan('${u.id}',${!u.is_banned})">${u.is_banned ? 'BAN解除' : 'BANする'}</button>
      </div>
    </div>`).join('');

  const { data: codes } = await sb.from('promo_codes').select('*').order('created_at', { ascending: false });
  document.getElementById('adm-codes-list').innerHTML =
    (codes || []).map((c) => `
      <div class="btw" style="padding:4px 0; border-bottom:1px solid #334155;">
        <span>🎁 <strong>${c.code}</strong> (+${c.reward}💎 / 使用:${c.used_count})</span>
        <button class="ba" style="padding:2px 8px; font-size:11px;" onclick="delPromoCode('${c.code}')">削除</button>
      </div>
    `).join('') || '発行済みコード: なし';

  document.getElementById('adm-ai-list').innerHTML =
    '登録済みAI: ' + (aiModels.map((m) => `${m.name}[${m.type}/${m.cost}💎]`).join(', ') || 'なし');
  const { data: fbs } = await sb.from('feedbacks').select('*').order('created_at', { ascending: false }).limit(20);
  document.getElementById('adm-fb-list').innerHTML = (fbs || []).map((f) => `<div style="padding:8px 0;border-bottom:1px solid #334155"><span class="badge">${f.category}</span> <strong>@${f.username}</strong> <span class="xs">${new Date(f.created_at).toLocaleString()}</span><p style="margin:4px 0 0;font-size:13px">${f.message}</p></div>`).join('') || 'まだフィードバックはありません';
}

async function addAiModel() {
  const name = document.getElementById('adm-ai-name').value.trim();
  const type = document.getElementById('adm-ai-type').value;
  const cost = parseInt(document.getElementById('adm-ai-cost').value, 10) || 0;
  if (!name) return msg('AI名を入力してください');
  const { error } = await sb.from('ai_models').insert({ name, type, cost });
  if (error) return msg('追加エラー: ' + error.message);
  document.getElementById('adm-ai-name').value = '';
  msg(`🤖 新しいAI「${name}」を追加しました！`);
  await loadAiModels();
  loadAdm();
}

async function give(id, c) {
  await sb.from('profiles').update({ credits: c }).eq('id', id);
  msg('クレジットを更新しました！');
  loadAdm();
  if (id === me.id) loadProf();
}

async function giveAllCredits() {
  const add = parseInt(document.getElementById('adm-all-cred').value, 10);
  if (!add) return msg('数値を入力してください');
  const { data: users } = await sb.from('profiles').select('id, credits');
  for (const u of users || []) {
    await sb.from('profiles').update({ credits: (u.credits || 0) + add }).eq('id', u.id);
  }
  msg(`🎉 全員に +${add}💎 を一斉配布しました！`);
  loadAdm();
  loadProf();
}

async function createPromoCode() {
  const code = document.getElementById('adm-code-str').value.trim();
  const reward = parseInt(document.getElementById('adm-code-val').value, 10) || 10;
  if (!code) return msg('コード名を入力してください');
  const { error } = await sb.from('promo_codes').insert({ code, reward });
  if (error) return msg('作成エラー: ' + error.message);
  document.getElementById('adm-code-str').value = '';
  msg(`🎁 コード「${code}」を作成しました！`);
  loadAdm();
}

async function delPromoCode(code) {
  const { error } = await sb.from('promo_codes').delete().eq('code', code);
  if (error) return msg('削除エラー: ' + error.message);
  msg(`🗑️ コード「${code}」を削除しました！`);
  loadAdm();
}

async function sendAnnouncement() {
  const title = document.getElementById('adm-mail-title').value.trim();
  const body = document.getElementById('adm-mail-body').value.trim();
  if (!title || !body) return msg('件名と本文を入力してください');
  const { error } = await sb.from('announcements').insert({ title, body });
  if (error) return msg('送信エラー: ' + error.message);
  document.getElementById('adm-mail-title').value = '';
  document.getElementById('adm-mail-body').value = '';
  msg('📩 全プレイヤーのお知らせボックスに送信しました！');
  loadAnnouncements();
}

async function toggleBan(id, banState) {
  await sb.from('profiles').update({ is_banned: banState }).eq('id', id);
  msg(banState ? '⛔ BANしました' : '✅ BANを解除しました');
  loadAdm();
}

function tab(n) {
  ['sns', 'chat', 'vid', 'img', 'mail', 'prof', 'admin'].forEach((t) => {
    document.getElementById('p-' + t).classList.add('hidden');
    const b = document.getElementById('t-' + t);
    if (b) b.classList.remove('on');
  });
  document.getElementById('p-' + n).classList.remove('hidden');
  const a = document.getElementById('t-' + n);
  if (a) a.classList.add('on');
  if (n === 'admin') loadAdm();
}

function saveSetup() {
  const u = document.getElementById('s-url').value.trim().replace(/\/rest\/v1\/?$/, '');
  const k = document.getElementById('s-key').value.trim();
  if (!u || !k) return msg('入力してください');
  localStorage.setItem('sb_u', u);
  localStorage.setItem('sb_k', k);
  init();
}
function resetSetup() { localStorage.clear(); init(); }
async function oauth(p) { await sb.auth.signInWithOAuth({ provider: p, options: { redirectTo: location.origin } }); }
async function eSign() {
  const { error } = await sb.auth.signUp({ email: document.getElementById('email').value, password: document.getElementById('pass').value });
  msg(error ? error.message : '確認メールを送信しました！');
}
async function eLogin() {
  const { error } = await sb.auth.signInWithPassword({ email: document.getElementById('email').value, password: document.getElementById('pass').value });
  if (error) msg(error.message);
}
async function logout() { await sb.auth.signOut(); }

function init3D() {
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 1000);
  ren = new THREE.WebGLRenderer({ canvas: document.getElementById('bg'), alpha: true, preserveDrawingBuffer: true });
  ren.setSize(innerWidth, innerHeight);
  mesh = new THREE.Mesh(new THREE.TorusKnotGeometry(10, 3, 100, 16), new THREE.MeshBasicMaterial({ color: 0x4f46e5, wireframe: true }));
  scene.add(mesh);
  cam.position.z = 30;
  (function loop() { requestAnimationFrame(loop); mesh.rotation.x += 0.003; mesh.rotation.y += 0.005; ren.render(scene, cam); })();
}

async function sendFeedback() {
  const category = document.getElementById('fb-cat').value;
  const message = document.getElementById('fb-msg').value.trim();
  if (!message) return msg('内容を入力してください');
  const { error } = await sb.from('feedbacks').insert({
    user_id: me.id,
    username: prof.username,
    category,
    message
  });
  if (error) return msg('送信エラー: ' + error.message);
  document.getElementById('fb-msg').value = '';
  msg('📝 運営にフィードバックを送信しました！ありがとうございます！');
}

let inlineChatHistory = { vid: [], img: [] };

async function sendInlineChat(target) {
  const input = document.getElementById(target + '-chat-in');
  const text = input.value.trim();
  if (!text) return msg('付け足す内容を入力してください');

  const currentPrompt = document.getElementById(target + '-pr').value.trim();
  const box = document.getElementById(target + '-chat-box');
  box.innerHTML += `<div class="chat-msg chat-user">${text}</div>`;
  const loadId = 'inl-' + Date.now();
  box.innerHTML += `<div id="${loadId}" class="chat-msg chat-ai">🤖 英語キーワードに変換して付け足し中...</div>`;
  box.scrollTop = box.scrollHeight;
  input.value = '';

  try {
    const workerUrl = 'https://' + 'ai-backend.jjjjj-16667.workers.dev';
    const res = await fetch(workerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'chat',
        prompt: text
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'AI応答エラー');

    const addedEnglish = data.reply.replace(/["'。\.]/g, '').trim();
    // すでにプロンプトがあれば後ろに確実に付け足す！
    const updatedPrompt = currentPrompt ? `${currentPrompt}, ${addedEnglish}` : addedEnglish;

    document.getElementById(target + '-pr').value = updatedPrompt;
    document.getElementById(loadId).innerHTML = `✨ <strong>「${addedEnglish}」を付け足しました！</strong><br><span class="xs">現在: ${updatedPrompt}</span>`;
  } catch (e) {
    document.getElementById(loadId).textContent = 'エラー: ' + e.message;
  }
  box.scrollTop = box.scrollHeight;
}

function clearInlineChat(target) {
  inlineChatHistory[target] = [];
  document.getElementById(target + '-pr').value = '';
  document.getElementById(target + '-chat-box').innerHTML =
    '<div class="chat-msg chat-ai">リセットしました！新しいアイデアを入力してください。</div>';
}

init();
