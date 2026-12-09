/* 小樹歌單｜畫圖零件（一般不用改；數值在 templates.js 的 SV_TREE）
   主頁 app.js 會叫它：分頁是小樹時，用這裡畫網頁版／App 版／封面三張。 */
window.SVTree = (() => {
  const T = window.SV_TREE, C = window.SV_CONFIG, A = window.SV_TREE_ASSETS;
  const FONT = C.fontFamily;
  const KEYS = Object.keys(T.sizes);   // web, app, cover

  /* 12-09 底圖縮放＋移動（一般歌單封面背景、小樹換底圖共用）：pos＝{ z: 縮放 1～3, x/y: -1～1 }。
     先等比鋪滿框（跟原本一樣），再放大 z 倍；x/y 在「多出來的範圍」裡移動，所以怎麼拖都不會露出空白。 */
  const POS0 = { z: 1, x: 0, y: 0 };
  function panRect(nw, nh, w, h, pos) {
    const p = pos || POS0, s = Math.max(w / nw, h / nh) * p.z;
    const sw = w / s, sh = h / s;
    return { sx: (nw - sw) / 2 * (1 - p.x), sy: (nh - sh) / 2 * (1 - p.y), sw, sh, s };
  }
  function panDraw(ctx, img, x, y, w, h, pos) {
    const r = panRect(img.naturalWidth, img.naturalHeight, w, h, pos);
    ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, x, y, w, h);
  }

  /* ───────── 載入固定素材 ───────── */
  const assets = {};
  const loadImg = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const ready = Promise.all(Object.entries(A).map(async ([k, v]) => (assets[k] = await loadImg(v))));

  /* ───────── 畫圖 ───────── */
  const font = (w, size) => `${w} ${size}px ${FONT}`;
  const BLUR_OK = (() => { const t = document.createElement('canvas').getContext('2d'); t.filter = 'blur(2px)'; return t.filter === 'blur(2px)'; })();

  function background(ctx, S, it) {
    const { width: W, height: H } = S, G = T.gradient;
    const pad = Math.ceil(S.blur * 3);
    const off = document.createElement('canvas'); off.width = W + pad * 2; off.height = H + pad * 2;
    const o = off.getContext('2d');
    // 底色：沒選＝Figma 藍色漸層；選了（自動抓色／調色盤）＝純色。跟一般歌單同一套邏輯
    if (it.treeColor) o.fillStyle = SVColor.fill(o, it.treeColor, 0, 0, off.width, off.height);   // 單色或漸層（colorpicker.js）
    else {
      const g = o.createLinearGradient(0, pad + H, 0, pad);   // 由下往上
      g.addColorStop(G.bottomAt, G.bottom); g.addColorStop(G.topAt, G.top);
      o.fillStyle = g;
    }
    o.fillRect(0, 0, off.width, off.height);
    // 上面疊一層 30% 的圖：有上傳背景圖就用它（等比鋪滿、裁中間），沒有就用 Figma 的水彩紋路
    o.globalAlpha = T.bgImageOpacity;
    if (it.treeBg) {
      panDraw(o, it.treeBg.img, 0, 0, off.width, off.height, it.treeBgPos);   // 12-09 可縮放＋移動（原本固定等比鋪滿、裁中間）
    } else if (assets[S.bg]) o.drawImage(assets[S.bg], 0, 0, off.width, off.height);
    o.globalAlpha = 1;
    ctx.drawImage(off, -pad, -pad);
    // 左→右漸層模糊（跟一般歌單同做法）
    const bl = document.createElement('canvas'); bl.width = W; bl.height = H;
    const b = bl.getContext('2d');
    if (BLUR_OK) { b.filter = `blur(${S.blur}px)`; b.drawImage(off, -pad, -pad); b.filter = 'none'; }
    else {
      const k = Math.max(4, S.blur / 2), sm = document.createElement('canvas');
      sm.width = Math.ceil(off.width / k); sm.height = Math.ceil(off.height / k);
      sm.getContext('2d').drawImage(off, 0, 0, sm.width, sm.height);
      b.imageSmoothingQuality = 'high'; b.drawImage(sm, -pad, -pad, off.width, off.height);
    }
    // 「模糊範圍」滑桿（跟一般歌單同一套）：往右拉 → 漸層整段往左移，糊的範圍變多
    const shift = (it.blurShift || 0) * C.blurShiftMax;
    const [from, to] = S.blurGradient.map((v) => v - shift);
    const m = b.createLinearGradient(from * W, 0, to * W, 0);
    m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
    b.globalCompositeOperation = 'destination-in'; b.fillStyle = m; b.fillRect(0, 0, W, H);
    ctx.drawImage(bl, 0, 0);
    // 底部白色漸層
    if (S.liner) {
      const L = S.liner, lg = ctx.createLinearGradient(0, H - L.height, 0, H);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, `rgba(255,255,255,${L.bottomAlpha})`);
      ctx.fillStyle = lg; ctx.fillRect(0, H - L.height, W, L.height);
    }
  }
  // Figma 匯出的 SVG 外圍有多留陰影空間：左右各多 1.31%（頭像）／2.63%（Part）
  function drawSvg(ctx, img, x, y, frameW, baseW, padX) {
    if (!img) return;
    const s = frameW / baseW;
    ctx.drawImage(img, x - padX * s, y, img.naturalWidth * s, img.naturalHeight * s);
  }
  function drawLabel(ctx, key, it) {
    const L = C.sizes[key === 'web' ? 'web' : 'app'].label;
    ctx.save();
    ctx.fillStyle = C.labelStyles[it.labelStyle]; ctx.fill(new Path2D(L.path));
    const f = font(500, L.size), rows = ['小樹', '歌單'];
    ctx.font = f; ctx.fillStyle = '#FFF';
    ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 8; ctx.shadowOffsetX = 0.8; ctx.shadowOffsetY = 0.8;
    const m = ctx.measureText('國'), asc = m.fontBoundingBoxAscent ?? L.size * 1.16, desc = m.fontBoundingBoxDescent ?? L.size * 0.288;
    const top = L.textCenterY - L.lineHeight;
    rows.forEach((row, i) => {
      const w = [...row].reduce((s, ch) => s + ctx.measureText(ch).width + L.tracking, 0);
      let x = L.textCenterX - w / 2;
      const y = top + i * L.lineHeight + (L.lineHeight - (asc + desc)) / 2 + asc;
      for (const ch of row) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + L.tracking; }
    });
    ctx.restore();
  }
  function coverRow(ctx, S, it) {
    // 還沒傳滿最少張數：不夠的位置先放淺灰方框（只在預覽出現，張數不夠本來就不能下載）
    const R = S.covers, have = Math.min(it.covers.length, T.maxCovers), n = Math.max(have, T.minCovers);
    const W = S.width, rowW = n * R.size + (n - 1) * R.gap;
    const layer = document.createElement('canvas'); layer.width = W; layer.height = S.height;
    const l = layer.getContext('2d');
    let x = (W - rowW) / 2;
    for (let i = 0; i < n; i++, x += R.size + R.gap) {
      const img = i < have ? it.covers[i].img : null;
      if (!img) {
        const P = T.coverPlaceholder, h = P.lineWidth / 2;   // 邊框畫在方框內側，外框大小跟封面一樣
        l.beginPath(); l.roundRect(x + h, R.top + h, R.size - P.lineWidth, R.size - P.lineWidth, R.radius - h);
        l.fillStyle = P.fill; l.fill();
        l.lineWidth = P.lineWidth; l.strokeStyle = P.line; l.stroke();
        continue;
      }
      l.save();
      l.shadowColor = 'rgba(0,0,0,.15)'; l.shadowBlur = 8; l.shadowOffsetX = 2; l.shadowOffsetY = -2;
      l.beginPath(); l.roundRect(x, R.top, R.size, R.size, R.radius); l.fillStyle = '#FFF'; l.fill();
      l.restore();
      l.save(); l.beginPath(); l.roundRect(x, R.top, R.size, R.size, R.radius); l.clip();
      const s = Math.max(R.size / img.naturalWidth, R.size / img.naturalHeight), sw = R.size / s, sh = R.size / s;
      l.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, R.top, R.size, R.size);
      l.restore();
    }
    // 超過 10 張：兩側淡出（照 Figma mask=yes 的漸層）
    if (it.covers.length > T.maxCovers) {
      const g = l.createLinearGradient(-0.101 * W, 0, 1.0386 * W, 0);
      [[0.0527, 0], [0.2133, 0.62], [0.5, 1], [0.8, 0.62], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(0,0,0,${a})`));
      l.globalCompositeOperation = 'destination-in'; l.fillStyle = g; l.fillRect(0, 0, W, S.height);
    }
    ctx.drawImage(layer, 0, 0);
  }

  function renderSize(key, it, cv) {
    const S = T.sizes[key], ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, S.width, S.height);
    background(ctx, S, it);
    drawSvg(ctx, assets[S.logo.src], S.logo.x, S.logo.y, S.logo.w, S.logo.w, S.logo.w * 0.0131);
    drawSvg(ctx, assets.title, S.title.x, S.title.y, S.title.w, 491, 0);
    drawSvg(ctx, assets['part-' + it.part], S.part.x, S.part.y, S.part.w, 209, 5.5);
    if (S.covers) coverRow(ctx, S, it);
    if (S.label) drawLabel(ctx, key, it);
  }

  function why(it) {
    const n = it.covers.length;
    if (!n) return '還沒上傳封面';
    if (n < T.minCovers) return `封面至少 ${T.minCovers} 張`;
    if (!it.treeBg) return '請上傳底圖';   // 底圖必填（使用者 2026-12-08 指定）；預覽仍先用 Figma 水彩紋路
    return '';
  }
  // 畫一張小樹（三個尺寸），回傳「不能下載的原因」（空字串＝可以）
  async function draw(it, canvases) {
    await ready;
    try { await document.fonts.load(font(500, 46), '小樹歌單'); } catch (e) { /* 用系統字 */ }
    KEYS.forEach((k) => renderSize(k, it, canvases[k]));
    return why(it);
  }

  return { T, KEYS, loadImg, draw, why, panRect, panDraw };
})();
