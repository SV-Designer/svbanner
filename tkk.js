/* SV Banner｜TKK 補檔廣告（頂列切到 TKK 時用；一般不用改）
   版面數值、素材都從 Figma「TKK替補廣告（2026）」⭐️ Work 頁抽出來，打包在 tkk-assets.js
   （換模版：照 assets/tkk/README.md 重抽，再跑 zsh tools/build-tkk-assets.sh）
   畫法：深灰底 → 手機螢幕（模糊封面底＋封面＋固定 UI＋歌名／藝人，照 Figma 矩陣放進手機）→ 最上面疊 overlay（Logo、QR、下載鈕、手機外框） */
window.SVTKK = (() => {
  const SPEC = window.SV_TKK_SPEC, A = window.SV_TKK_ASSETS;
  const FONT = (window.SV_CONFIG && window.SV_CONFIG.fontFamily) || "'Noto Sans TC'";
  const $ = (id) => document.getElementById(id);
  const S = SPEC.screen;
  const SCR = { w: S.w, h: S.h };
  const BG_COVER = S.layersBottomToTop.find((l) => l.name === 'BG_Cover').image;   // 993x993 @(-268,0)、30%
  const BLUR = 92.913 / 2;   // Figma layer blur 92.913 ≈ canvas blur 46.5（Figma 半徑約 CSS 的 2 倍）
  const SCREEN_BASE = '#444444';   // Figma：白底上疊 #222222 hard-light ＝ #444444
  const FRAME_BG = '#272727';
  const CLIP_R = 47;   // 手機螢幕圓角（Work here 座標）

  const state = { active: false, img: null, blob: null, imgUrl: '', song: '', artist: '', fest: {}, needImg: false };

  // 素材圖片（data URL，canvas 才能下載）
  const imgs = {};
  const load = (k) => imgs[k] || (imgs[k] = new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = A[k]; }));

  const PC = SPEC.frames.filter((f) => f.group === 'pc');
  const FEST = SPEC.frames.filter((f) => f.group === 'festival');
  // 預覽順序：寬短的、大張的、中小的、直的 → 讓 flex 能盡量並排（使用者 2026-12-09：能並排就並排）；出圖順序不受影響
  const PV_ORDER = ['970x250', '728x90', '823x560', '730x496', '530x360', '336x280', '300x250', '300x600', '160x600', '1920x1080', '1372x766', 'a5', '1080x1350', '1080x1920'];
  const shown = () => PC.concat(FEST.filter((f) => state.fest[f.key]));
  const shownPv = () => shown().slice().sort((a, b) => PV_ORDER.indexOf(a.key) - PV_ORDER.indexOf(b.key));
  const PV_SCALE = 0.36;   // 預覽卡 = 實際尺寸 × 0.36
  const PV_BREAK = ['823x560', '336x280'];   // 這幾張前面強制換行：970/728 一排、823/730/530 一排、336/300x250/300x600/160x600 一排；勾選的北影再起一排
  const label = (f) => (f.key === 'a5' ? 'A5 半頁 1064×766' : f.w + '×' + f.h);

  /* ───────── 畫圖 ───────── */
  function coverDraw(ctx, img, x, y, w, h) {
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const sw = w / s, sh = h / s;
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  }
  // 文字超出寬度 → 結尾變「…」（Figma 的 TRUNCATE）
  function fitText(ctx, t, maxW) {
    if (ctx.measureText(t).width <= maxW) return t;
    let s = t;
    while (s.length && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  }
  // 手機螢幕（Work here 456x991）畫在 s 倍大的 canvas
  async function drawScreen(s) {
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(SCR.w * s); cv.height = Math.ceil(SCR.h * s);
    const ctx = cv.getContext('2d');
    ctx.scale(s, s);
    ctx.fillStyle = SCREEN_BASE; ctx.fillRect(0, 0, SCR.w, SCR.h);
    if (state.img) {
      ctx.save();
      ctx.filter = `blur(${BLUR * s}px)`;   // filter 的 px 是實際像素、不跟著 scale 縮，所以自己乘 s
      ctx.globalAlpha = BG_COVER.opacity;
      coverDraw(ctx, state.img, BG_COVER.x, BG_COVER.y, BG_COVER.w, BG_COVER.h);
      ctx.restore();
      const c = S.cover;
      ctx.save(); ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, c.r); ctx.clip();
      coverDraw(ctx, state.img, c.x, c.y, c.w, c.h);
      ctx.restore();
    } else {
      const c = S.cover;   // 還沒上傳：封面位置畫淡色方塊
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, c.r); ctx.fill();
    }
    const ui = await load(s > 2 ? 'screen_ui@3x' : s > 1 ? 'screen_ui@2x' : 'screen_ui@1x');
    if (ui) ctx.drawImage(ui, 0, 0, SCR.w, SCR.h);
    for (const [k, txt] of [['song', state.song.trim() || '歌名'], ['artist', state.artist.trim() || '藝人']]) {
      const T = S.text[k];
      ctx.save();
      ctx.font = `${T.fontWeight} ${T.fontSize}px ${FONT}`;
      ctx.fillStyle = T.color; ctx.globalAlpha = T.opacity * ((k === 'song' ? state.song : state.artist).trim() ? 1 : 0.5);
      ctx.textBaseline = 'middle';
      ctx.fillText(fitText(ctx, txt, T.w), T.x, T.y + T.h / 2);
      ctx.restore();
    }
    return cv;
  }
  // 畫一個尺寸到 canvas（k＝1 或 2 倍）
  async function drawFrame(f, cv, k) {
    cv.width = f.w * k; cv.height = f.h * k;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = FRAME_BG; ctx.fillRect(0, 0, cv.width, cv.height);
    for (const sc of f.screens) {
      const [a, b, c, d, e, g] = sc.matrix;
      const scr = await drawScreen(Math.min(3, Math.max(0.3, sc.scale * k * 1.5)));
      ctx.save();
      ctx.setTransform(a * k, b * k, c * k, d * k, e * k, g * k);
      ctx.beginPath(); ctx.roundRect(0, 0, SCR.w, SCR.h, CLIP_R); ctx.clip();
      ctx.drawImage(scr, 0, 0, SCR.w, SCR.h);
      ctx.restore();
    }
    const ov = await load(`${f.key}_overlay@${k}x`);
    if (ov) ctx.drawImage(ov, 0, 0, cv.width, cv.height);
  }

  /* ───────── 預覽 ───────── */
  let pending = 0;
  async function render() {
    if (!state.active) return;
    const my = ++pending;
    try { await document.fonts.load(`500 24px ${FONT}`, state.song + state.artist + '歌名藝人'); } catch (e) { /* 用系統字 */ }
    if (my !== pending) return;
    const grid = $('tkkGrid');
    const want = shownPv().map((f) => f.key);
    // 依勾選增減預覽卡
    grid.querySelectorAll('.tkk-card').forEach((el) => { if (!want.includes(el.dataset.key)) el.remove(); });
    for (const f of shownPv()) {
      let card = grid.querySelector(`.tkk-card[data-key="${f.key}"]`);
      if (!card) {
        card = document.createElement('div'); card.className = 'tkk-card'; card.dataset.key = f.key;
        card.innerHTML = `<div class="pv-head"><span>${label(f)}</span></div><canvas></canvas>`;
        card.style.width = `min(100%, ${Math.round(f.w * PV_SCALE)}px)`;   // 寬度設在卡片上，flex 才排得緊
        grid.appendChild(card);
      }
      await drawFrame(f, card.querySelector('canvas'), 1);
      if (my !== pending) return;
    }
    // 卡片照 PV_ORDER 排，PV_BREAK 那幾張前面換行（使用者 2026-12-09 指定分排）
    const firstFest = want.find((k) => FEST.some((f) => f.key === k));
    const breaks = firstFest ? PV_BREAK.concat(firstFest) : PV_BREAK;
    grid.querySelectorAll('.tkk-break').forEach((el) => { if (!breaks.includes(el.dataset.before)) el.remove(); });
    want.forEach((k) => {
      const card = grid.querySelector(`.tkk-card[data-key="${k}"]`);
      if (breaks.includes(k)) {
        let br = grid.querySelector(`.tkk-break[data-before="${k}"]`);
        if (!br) { br = document.createElement('div'); br.className = 'tkk-break'; br.dataset.before = k; }
        grid.appendChild(br);
      }
      grid.appendChild(card);
    });
    $('tkkDrop').classList.toggle('bad', state.needImg && !state.img);
  }

  /* ───────── 介面 ───────── */
  function setImg(file) {
    if (!file || !/^image\//.test(file.type)) return;
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => { state.img = im; state.blob = file; state.imgUrl = url; syncUI(); render(); };
    im.onerror = () => alert('這張圖打不開，請換 JPG 或 PNG 圖片');
    im.src = url;
  }
  function syncUI() {
    const has = !!state.img;
    $('tkkThumb').hidden = !has; if (has) $('tkkThumb').src = state.imgUrl; else $('tkkThumb').removeAttribute('src');
    $('tkkDrop').classList.toggle('has', has);
    $('tkkDropX').hidden = !has;
    $('tkkDropTxt').hidden = has;
    $('tkkSong').value = state.song; $('tkkArtist').value = state.artist;
    FEST.forEach((f) => { const c = $('tkkFestList').querySelector(`[data-key="${f.key}"]`); if (c) c.checked = !!state.fest[f.key]; });
    $('tkkFestAll').checked = FEST.every((f) => state.fest[f.key]);
  }
  function setMsg(id, text) {
    const el = $(id + 'Msg'); el.textContent = text || ''; el.className = 'msg' + (text ? ' err' : '');
    el.parentElement.classList.toggle('bad', !!text);
  }
  function init() {
    // 北影勾選
    const list = $('tkkFestList');
    FEST.forEach((f) => {
      const l = document.createElement('label'); l.className = 'check';
      l.innerHTML = `<input type="checkbox" data-key="${f.key}">${label(f)}`;
      list.appendChild(l);
    });
    list.addEventListener('change', (e) => { const k = e.target.dataset.key; if (k) { state.fest[k] = e.target.checked; syncUI(); render(); } });
    $('tkkFestAll').onchange = (e) => { FEST.forEach((f) => (state.fest[f.key] = e.target.checked)); syncUI(); render(); };
    // 上傳
    $('tkkFile').onchange = (e) => { setImg(e.target.files[0]); e.target.value = ''; };
    const drop = $('tkkDrop');
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); setImg(e.dataTransfer.files[0]); });
    $('tkkDropX').onclick = (e) => { e.preventDefault(); e.stopPropagation(); state.img = null; state.blob = null; state.imgUrl = ''; syncUI(); render(); };
    document.addEventListener('paste', (e) => {
      if (!state.active) return;
      const it = [...(e.clipboardData?.items || [])].find((x) => x.type.startsWith('image/'));
      const f = it && it.getAsFile();
      if (f) { e.preventDefault(); setImg(f); }
    });
    // 文字
    [['tkkSong', 'song'], ['tkkArtist', 'artist']].forEach(([id, k]) => $(id).addEventListener('input', (e) => { state[k] = e.target.value; setMsg(id, ''); render(); }));
    syncUI();
  }

  function show(on) {
    state.active = on;
    $('featureView').hidden = on; $('tabs').hidden = on; $('tkkView').hidden = !on;
    if (on) render();
  }

  /* ───────── 出圖＋存檔 ───────── */
  const ymd = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
  const safe = (t) => t.replace(/[\\/:*?"<>|\n]/g, '').trim();
  const toData = (b) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
  // 沒封面＝上傳區紅框；歌名／藝人沒填＝紅框＋「必填」；缺幾個標幾個
  function needFix() {
    const img = !state.img, song = !state.song.trim(), artist = !state.artist.trim();
    if (img) state.needImg = true;
    $('tkkDrop').classList.toggle('bad', img);
    setMsg('tkkSong', song ? '必填' : ''); setMsg('tkkArtist', artist ? '必填' : '');
    if (img) $('tkkDrop').scrollIntoView({ block: 'center', behavior: 'smooth' });
    else if (song) $('tkkSong').focus(); else if (artist) $('tkkArtist').focus();
    return img || song || artist;
  }
  // U：app.js 給的 { makeZip, save }；btn：出圖＋存檔鈕
  async function save(U, btn) {
    if (needFix()) return;
    const label0 = btn.innerHTML; btn.disabled = true;
    try {
      const name = `${ymd()}-${safe(state.artist)}`;
      const data = { app: 'sv-tkk', version: 1, savedAt: new Date().toISOString(), song: state.song, artist: state.artist, fest: state.fest, image: await toData(state.blob) };
      const files = [{ name: `${name}.svbanner`, data: new TextEncoder().encode(JSON.stringify(data)) }];
      const list = shown(), cv = document.createElement('canvas');
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        btn.textContent = `打包中…（${i + 1}/${list.length}）`;
        for (const k of [1, 2]) {
          await drawFrame(f, cv, k);
          const blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 1));
          files.push({ name: (k === 2 ? '2x/' : '') + f.name + '.jpg', data: new Uint8Array(await blob.arrayBuffer()) });   // 1x 放最外層、2x 放「2x」資料夾（使用者 2026-12-09 指定）
        }
      }
      U.save(U.makeZip(files), `${name}.zip`);
    } finally {
      btn.disabled = false; btn.innerHTML = label0;
    }
  }
  // 匯入製作檔（app: 'sv-tkk'）
  async function restore(data) {
    state.song = data.song || ''; state.artist = data.artist || ''; state.fest = data.fest || {};
    state.img = null; state.blob = null; state.imgUrl = '';
    if (data.image) { const b = await (await fetch(data.image)).blob(); setImg(new File([b], 'cover', { type: b.type })); }
    syncUI(); render();
  }
  function reset() { state.img = null; state.blob = null; state.imgUrl = ''; state.song = ''; state.artist = ''; state.fest = {}; state.needImg = false; setMsg('tkkSong', ''); setMsg('tkkArtist', ''); syncUI(); render(); }

  return { init, show, save, restore, reset, get active() { return state.active; } };
})();
