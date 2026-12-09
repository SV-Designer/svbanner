/* SV Banner｜電商的畫法（入口 banner、CB＋霸方、Feature A 款）
   數值都在 templates.js 的 SV_SHOP；共用工具（斷行、背景模糊、角標…）由 app.js 傳進來（參數 H） */
window.SVShop = (() => {
  const SH = window.SV_SHOP;
  // 每一種要出哪幾個尺寸（canvas 的 id＝'cv-'＋這個名字）
  const SIZES = { sFeat: ['web', 'app'], sEntry: ['eweb', 'eapp'], sCB: ['cb', 'big', 'small'] };
  // 下載檔名的尺寸後綴
  const FILE = { web: 'web', app: 'app', eweb: 'web', eapp: 'app', cb: 'CB', big: '大霸方', small: '小霸方' };
  const is = (m) => m in SIZES;
  const defaultBg = (m) => (m === 'sFeat' ? SH.feature.defaultBg : m === 'sEntry' ? SH.entry.defaultBg : SH.cb.defaultBg);
  const clean = (t) => (t || '').replace(/\r/g, '').trim();
  const lines = (t) => clean(t).split('\n').map((s) => s.trim()).filter(Boolean);

  function fit(H, text, weight, size, maxW, maxLines) {
    const f = H.font(weight, size), ls = H.wrap(text, f, maxW);
    return ls.length <= maxLines && ls.every((l) => H.measure(l, f) <= maxW) ? ls : null;
  }
  /* 「必須一行」（同行銷站，使用者 12-09 要電商也有）：這一級先擠字距，最多擠到字級的 oneLineMinTracking（-3%）
     回傳要用的字距（0＝不用擠）；擠到底還放不下回傳 null */
  const MIN_TR = () => window.SV_CONFIG.oneLineMinTracking;
  function squeeze(H, text, weight, size, maxW) {
    const f = H.font(weight, size), n = [...text].length;
    if (H.measure(text, f) <= maxW) return 0;
    if (n < 2) return null;
    const tr = (maxW - H.trackedWidth(text, f, 0)) / (n - 1);
    return tr >= size * MIN_TR() ? Math.min(tr, -0.01) : null;
  }
  // 一行字（可能有擠字距）；align＝'right' 時 x 是右邊界
  function drawLine(ctx, H, text, x, y, f, tr, align) {
    x += align === 'right' ? H.hang(text, f, 'R') : -H.hang(text, f, 'L');   // 行頭／行尾全形標點的空白推掉
    if (!tr) { ctx.font = f; ctx.fillText(text, x, y); return; }
    const w = H.trackedWidth(text, f, tr) - tr, a = ctx.textAlign;
    ctx.textAlign = 'left'; H.drawTracked(ctx, text, align === 'right' ? x - w : x, y, f, tr); ctx.textAlign = a;
  }
  // 入口、CB 用：依序試 H1、H2 的字級，都只排一行；回傳 { V, tl, tr }
  function oneLineVs(H, title, weight, Vs, maxWOf, res) {
    for (const V of Vs) { const tr = squeeze(H, title, weight, V.title.size, maxWOf(V)); if (tr !== null) return { V, tl: [title], tr }; }
    res.blocked = true; res.msgs.sTitle = '擠到最緊也放不下一行，請刪減字數';
    const V = Vs[Vs.length - 1]; return { V, tl: [title], tr: V.title.size * MIN_TR() };
  }
  function shadow(ctx, blur, y, a = 0.25, x = 0) { ctx.shadowColor = `rgba(0,0,0,${a})`; ctx.shadowBlur = blur; ctx.shadowOffsetX = x; ctx.shadowOffsetY = y; }
  const layer = (W, Hh) => { const c = document.createElement('canvas'); c.width = W; c.height = Hh; return c; };
  // 用漸層當遮罩：stops＝[[位置 0～1, 不透明度], …]
  function maskWith(o, x0, y0, x1, y1, stops) {
    const g = o.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([p, a]) => g.addColorStop(Math.min(1, Math.max(0, p)), `rgba(0,0,0,${a})`));
    o.globalCompositeOperation = 'destination-in'; o.fillStyle = g; o.fillRect(0, 0, o.canvas.width, o.canvas.height);
    o.globalCompositeOperation = 'source-over';
  }
  // 整片底色（可能是漸層）
  function colorLayer(H, it, W, Hh) { const c = layer(W, Hh), o = c.getContext('2d'); o.fillStyle = H.fill(o, it.bg, 0, 0, W, Hh); o.fillRect(0, 0, W, Hh); return c; }

  /* ───────── Feature A 款 ───────── */
  function drawFeat(ctx, key, it, H) {
    const S = SH.feature.sizes[key], { width: W, height: Hh } = S;
    const res = { blocked: false, msgs: {} };
    H.drawBackground(ctx, { ...S, darken: SH.feature.darken });
    const demo = !it.img && SH.sample.feat;
    const title = clean(it.title) || (demo ? demo.title : '');
    const subs = it.subtitle.trim() ? lines(it.subtitle) : demo ? [demo.subtitle] : [];
    const detail = clean(it.detail), box = clean(it.box);
    if (subs.length > 2) { res.blocked = true; res.msgs.sSub = '最多兩行'; }

    // 選字級：Subtitle 兩行時 Title 先用 H1-2；字太多往下一級
    const steps = subs.length > 1 ? [S.titleSub2, ...S.title.slice(1)] : S.title;
    const manual = title.includes('\n');
    let st = null, tl = null, ttr = 0;
    if (it.oneLine && title && !manual) {
      for (const s of steps) { const tr = squeeze(H, title, 700, s.size, s.textWidth || S.textWidth); if (tr !== null) { st = s; tl = [title]; ttr = tr; break; } }
      if (!st) { res.blocked = true; res.msgs.sTitle = '擠到最緊也放不下一行，請刪減字數'; st = steps[steps.length - 1]; tl = [title]; ttr = st.size * MIN_TR(); }
    }
    for (const s of (st ? [] : steps)) {
      if (s.maxLines === 1 && manual) continue;
      tl = fit(H, title, 700, s.size, s.textWidth || S.textWidth, s.maxLines);
      if (tl) { st = s; break; }
    }
    if (title && !st) {
      res.blocked = true; res.msgs.sTitle = manual ? '字太多放不下，請刪減字數' : '字數過多，請微調或換行';
      st = steps[steps.length - 1]; tl = H.wrap(title, H.font(700, st.size), st.textWidth || S.textWidth).slice(0, st.maxLines);
    }
    if (!st) st = steps[0];
    res.step = st.name;
    const tw = st.textWidth || S.textWidth, cv = { ...S.cover, ...(st.cover || {}) }, offY = st.offsetY || 0;
    const textRight = S.rowLeft + tw, coverX = textRight + S.gap, coverY = (Hh - cv.h) / 2 + offY;

    // 封面卡＋陰影
    ctx.save(); shadow(ctx, cv.shadow.blur, cv.shadow.y, 0.2, cv.shadow.x);
    H.roundRect(ctx, coverX, coverY, cv.w, cv.h, cv.radius); ctx.fillStyle = H.fill(ctx, it.bg, coverX, coverY, cv.w, cv.h); ctx.fill(); ctx.restore();
    ctx.save(); H.roundRect(ctx, coverX, coverY, cv.w, cv.h, cv.radius); ctx.clip();
    if (it.img) H.coverDraw(ctx, it.img, coverX, coverY, cv.w, cv.h); else H.placeholder(ctx, coverX, coverY, cv.w, cv.h, '封面');
    ctx.restore();

    // 文字（靠右對齊，整塊上下置中）
    const items = [];
    if (box) {
      const B = S.box, f = H.font(500, B.size);
      items.push({ h: B.height, draw: (y) => {
        const w = H.trackedWidth(box, f, B.tracking) + B.padX * 2;
        H.roundRect(ctx, textRight - w, y, w, B.height, B.height / 2);
        ctx.fillStyle = H.fill(ctx, it.boxColor || SH.feature.boxColor, textRight - w, y, w, B.height); ctx.fill();
        ctx.fillStyle = H.fill(ctx, it.boxTextColor || '#FFF', textRight - w + B.padX, y, w - B.padX * 2, B.height);
        H.drawTracked(ctx, box, textRight - w + B.padX, H.baselineIn(y, B.height, f, B.size) + (B.nudgeY || 0), f, B.tracking);
      } });
    }
    const block = (ls, T, weight, tr = 0) => {
      const f = H.font(weight, T.size);
      items.push({ h: T.lineHeight * ls.length, draw: (y) => {
        ctx.font = f; ctx.fillStyle = '#FFF'; ctx.textAlign = 'right';
        ls.forEach((l, i) => drawLine(ctx, H, l, textRight, H.baselineIn(y + i * T.lineHeight, T.lineHeight, f, T.size), f, tr, 'right'));
        ctx.textAlign = 'left';
      } });
    };
    if (title) block(tl, st, 700, ttr);
    if (subs.length) {
      const sl = subs.slice(0, 2);
      if (sl.some((l) => H.measure(l, H.font(S.subtitle.weight, S.subtitle.size)) > tw)) { res.blocked = true; res.msgs.sSub = res.msgs.sSub || '太長了，請刪減字數或換行'; }
      block(sl, S.subtitle, S.subtitle.weight);
    }
    if (detail && S.detail) {
      if (H.measure(detail, H.font(S.detail.weight, S.detail.size)) > tw) { res.blocked = true; res.msgs.sDetail = '太長了，請刪減字數'; }
      block([detail], S.detail, S.detail.weight);
    }
    const totalH = items.reduce((s, x) => s + x.h, 0) + S.textGap * Math.max(0, items.length - 1);
    let y = Hh / 2 + offY - totalH / 2;
    for (const x of items) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, coverX - 1, Hh); ctx.clip(); x.draw(y); ctx.restore(); y += x.h + S.textGap; }

    H.drawLabel(ctx, key);
    if (!title || !it.img) res.blocked = true;
    return res;
  }

  /* ───────── 入口 banner ───────── */
  /* 「周邊商品」玻璃圓章：照 Figma 的兩層
     ① 底下一顆 #CCCCCC 圓、混合模式「加深顏色」（color-burn，讓後面的橘色變深變紅）＋白色 40% 光暈
     ② 上面一層「玻璃」效果：霧面模糊（frost）、邊緣折射（refraction／depth）、彩色色散（dispersion）、邊緣反光（lightAngle／lightIntensity）
        Figma 的玻璃演算法沒公開，②是用同樣參數自己算的近似 */
  function glassBadge(ctx, cx, cy, B) {
    const G = SH.entry.glass, R = B.d / 2;
    // ① 光暈（只畫影子：把圓畫到畫面外，影子位移回來）＋加深顏色的灰圓
    ctx.save();
    // Figma 的光暈「不顯示在圓後面」（showShadowBehindNode＝false）→ 只畫在圓外面，圓裡不會被打亮（12-09 對 Figma 修正）
    ctx.beginPath(); ctx.rect(cx - R * 4, cy - R * 4, R * 8, R * 8); ctx.arc(cx, cy, R, 0, Math.PI * 2, true); ctx.clip('evenodd');
    const far = 10000, off = B.d * 0.025;
    ctx.shadowColor = 'rgba(255,255,255,0.4)'; ctx.shadowBlur = B.glow; ctx.shadowOffsetX = off + far; ctx.shadowOffsetY = off;
    ctx.beginPath(); ctx.arc(cx - far, cy, R, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill();
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'color-burn';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = '#CCCCCC'; ctx.fill();
    ctx.restore();
    // ② 玻璃：把圓章範圍的畫面拿來霧化，再逐點折射＋打光
    const pad = Math.ceil(R * 0.5), size = Math.ceil(B.d + pad * 2);
    const x0 = Math.round(cx - R - pad), y0 = Math.round(cy - R - pad), lx = cx - x0, ly = cy - y0;
    const src = layer(size, size), so = src.getContext('2d', { willReadFrequently: true });
    so.filter = `blur(${B.frost / 2}px)`; so.drawImage(ctx.canvas, x0, y0, size, size, 0, 0, size, size); so.filter = 'none';
    const sd = so.getImageData(0, 0, size, size).data;
    const out = so.createImageData(size, size), od = out.data;
    const k = G.refraction * G.depth * 0.08;                      // 邊緣往外取樣多少：把圓外沒加深的橘拉進邊緣，邊緣比中間亮一點（照 Figma 像素）
    const disp = G.dispersion * 0.06;                             // 紅綠藍各偏一點點＝色散
    const aL = (G.lightAngle - 90) * Math.PI / 180 + Math.PI;     // 反光方向（主光在左上，對面右下較弱）
    const rimW = Math.max(1, B.d * 0.013);                        // 邊緣亮線寬（網頁版約 2px）
    const sample = (x, y, c) => {                                 // 雙線性取樣
      x = Math.max(0, Math.min(size - 1.001, x)); y = Math.max(0, Math.min(size - 1.001, y));
      const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, i = (yi * size + xi) * 4 + c;
      const a = sd[i], b = sd[i + 4], d = sd[i + size * 4], e = sd[i + size * 4 + 4];
      return (a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy;
    };
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - lx, dy = y + 0.5 - ly, d = Math.hypot(dx, dy), cover = Math.max(0, Math.min(1, R + 0.5 - d));
      if (!cover) continue;
      const rho = Math.min(d / R, 1), edge = Math.pow(rho, 6);   // 只有靠近邊緣那一圈才折射
      const ang = Math.atan2(dy, dx);
      const rim = Math.max(0, Math.min(1, 1 - (R - d) / rimW));   // 邊緣一條細亮線（Figma 約 2px）
      const spec = G.lightIntensity * rim * (0.8 * Math.pow(Math.max(0, Math.cos(ang - aL)), 1.5) + 0.42 * Math.pow(Math.max(0, Math.cos(ang - aL - Math.PI)), 1.5));
      const o = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) {
        const s = 1 + k * edge * (1 + (c - 1) * disp * 10);
        const v = sample(lx - 0.5 + dx * s, ly - 0.5 + dy * s, c);
        od[o + c] = v + (255 - v) * Math.min(1, spec);
      }
      od[o + 3] = 255 * cover;
    }
    so.putImageData(out, 0, 0);
    ctx.drawImage(src, x0, y0);
  }
  function drawEntry(ctx, key, it, H) {
    const S = SH.entry.sizes[key], { width: W, height: Hh } = S;
    const res = { blocked: false, msgs: {} };
    const demo = !it.img && SH.sample.entry;
    const title = clean(it.title) || (demo ? demo.title : '');
    const sub = clean(it.subtitle).replace(/\n/g, ' ') || (demo && !clean(it.title) ? demo.subtitle : '');

    // H1＝標題一行；放不下（或自己換行）→ H2 兩行
    let V = S.H1, tl = null, ttr = 0;
    if (it.oneLine && title && !title.includes('\n')) ({ V, tl, tr: ttr } = oneLineVs(H, title, 800, [S.H1, S.H2], () => S.textWidth, res));
    if (!tl) tl = !title.includes('\n') && fit(H, title, 800, S.H1.title.size, S.textWidth, 1);
    if (!tl) { V = S.H2; tl = fit(H, title, 800, S.H2.title.size, S.textWidth, 2); }
    if (title && !tl) { res.blocked = true; res.msgs.sTitle = '字太多放不下，請刪減字數'; tl = H.wrap(title, H.font(800, V.title.size), S.textWidth).slice(0, 2); }
    res.step = V === S.H1 ? 'H1' : 'H2';
    const T = V.title, U = V.sub && sub ? V.sub : null;
    if (U && H.measure(sub, H.font(400, U.size)) > S.textWidth) { res.blocked = true; res.msgs.sSub = '太長了，請刪減字數'; }

    // 1. 整張圖
    ctx.fillStyle = '#E5E5EA'; ctx.fillRect(0, 0, W, Hh);
    if (it.img) H.panDraw(ctx, it.img, 0, 0, W, Hh, it.bgPos); else H.placeholder(ctx, 0, 0, W, Hh, '圖片');
    // 2. 下方漸進模糊
    const bl = layer(W, Hh), b = bl.getContext('2d');
    b.filter = `blur(${S.blur}px)`; b.drawImage(ctx.canvas, 0, 0); b.filter = 'none';
    maskWith(b, 0, V.blur[0], 0, V.blur[1], [[0, 0], [1, 1]]);
    ctx.drawImage(bl, 0, 0);
    // 3. 橘色（底色）：由上往下出現 × 由左往右淡出
    const c = colorLayer(H, it, W, Hh), o = c.getContext('2d');
    maskWith(o, 0, V.color[0], 0, V.color[1], [[0, 0], [1, 1]]);
    maskWith(o, S.fadeX[0] * W, 0, S.fadeX[1] * W, 0, [[0, 1], [1, 0]]);
    ctx.drawImage(c, 0, 0);

    // 4. 圓章＋文字（一排，底部對齊 padB，兩者上下置中）
    const textH = T.lineHeight * tl.length + (U ? V.textGap + U.lineHeight : 0);
    const B = S.badge, rowH = Math.max(B.boxH, textH), cy = Hh - S.padB - rowH / 2;
    const bx = S.padL + B.d / 2, by = cy - B.boxH / 2 + B.top + B.d / 2;
    glassBadge(ctx, bx, by, B);
    const lf = H.font(500, B.size), lab = [...SH.label], half = Math.ceil(lab.length / 2);
    ctx.save(); ctx.fillStyle = '#FFF'; shadow(ctx, B.textShadow, B.d * 0.025, 0.25, B.d * 0.025);
    [lab.slice(0, half).join(''), lab.slice(half).join('')].forEach((row, i) => {
      const w = H.trackedWidth(row, lf, B.tracking) - B.tracking;
      H.drawTracked(ctx, row, bx - w / 2, H.baselineIn(by - B.lineHeight + i * B.lineHeight, B.lineHeight, lf, B.size), lf, B.tracking);
    });
    ctx.restore();

    const tx = S.padL + B.d + S.gap; let ty = cy - textH / 2;
    ctx.save(); ctx.fillStyle = '#FFF'; shadow(ctx, S.textShadow.blur, S.textShadow.y);
    const tf = H.font(800, T.size); ctx.font = tf;
    tl.forEach((l, i) => drawLine(ctx, H, l, tx, H.baselineIn(ty + i * T.lineHeight, T.lineHeight, tf, T.size), tf, ttr));
    ty += T.lineHeight * tl.length + V.textGap;
    if (U) { const sf = H.font(400, U.size); H.drawTracked(ctx, sub, tx - H.hang(sub, sf, 'L'), H.baselineIn(ty, U.lineHeight, sf, U.size), sf, U.tracking); }
    ctx.restore();

    if (!clean(it.title) || !it.img) res.blocked = true;
    return res;
  }

  /* ───────── CB＋霸方 ───────── */
  function drawPill(ctx, it, x, y, P) {
    ctx.save();
    H_.roundRect(ctx, x, y, P.w, P.h, P.h / 2); ctx.fillStyle = H_.fill(ctx, it.pillColor || SH.cb.pillColor, x, y, P.w, P.h); ctx.fill();
    const k = P.tw / SH.cb.pillText.w;
    ctx.translate(x + P.tx, y + P.ty); ctx.scale(k, k);
    ctx.fillStyle = it.pillTextColor ? H_.fill(ctx, it.pillTextColor, 0, 0, SH.cb.pillText.w, (P.h - P.ty * 2) / k) : 'rgba(0,0,0,0.9)';   // 「周邊商品」字色可調（使用者 12-09）
    SH.cb.pillText.paths.forEach((d) => ctx.fill(new Path2D(d)));
    ctx.restore();
  }
  function shade(ctx, W, s) {   // 底部黑色漸層（Figma 的 Shadow 層，整層 50%）
    const g = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
    s.stops.forEach(([p, a]) => g.addColorStop(p, `rgba(0,0,0,${a * 0.5})`));
    ctx.fillStyle = g; ctx.fillRect(0, s.y, W, s.h);
  }
  let H_ = null;
  function drawCB(ctx, key, it, H) {
    const S = SH.cb.sizes[key], { width: W, height: Hh } = S, TS = SH.cb.textShadow;
    const res = { blocked: false, msgs: {} };
    const demo = !it.img && SH.sample.cb;
    if (key === 'cb') {
      const title = clean(it.title) || (demo ? demo.title : '');
      let V = S.H1, tl = null, ttr = 0;
      if (it.oneLine && title && !title.includes('\n')) ({ V, tl, tr: ttr } = oneLineVs(H, title, 700, [S.H1, S.H2], (v) => v.title.maxW, res));
      if (!tl) tl = !title.includes('\n') && fit(H, title, 700, S.H1.title.size, S.H1.title.maxW, 1);
      if (!tl) { V = S.H2; tl = fit(H, title, 700, S.H2.title.size, S.H2.title.maxW, 2); }
      if (title && !tl) { res.blocked = true; res.msgs.sTitle = '字太多放不下，請刪減字數'; tl = H.wrap(title, H.font(700, V.title.size), V.title.maxW).slice(0, 2); }
      res.step = V === S.H1 ? 'H1' : 'H2';
      ctx.fillStyle = H.fill(ctx, it.bg, 0, 0, W, Hh); ctx.fillRect(0, 0, W, Hh);
      ctx.save(); ctx.beginPath(); ctx.rect(S.img.x, 0, S.img.w, Hh); ctx.clip();
      if (it.img) H.panDraw(ctx, it.img, S.img.x, 0, S.img.w, Hh, it.bgPos); else { ctx.fillStyle = '#E5E5EA'; ctx.fillRect(S.img.x, 0, S.img.w, Hh); H.placeholder(ctx, S.img.x, 0, S.img.w, Hh, '圖片'); }
      ctx.restore();
      // 橘色＝（左邊實心 ∪ 底部往上）× 由左往右淡出
      const a = colorLayer(H, it, W, Hh), ao = a.getContext('2d');
      maskWith(ao, 0, 0, W, 0, S.left);
      const bb = colorLayer(H, it, W, Hh); maskWith(bb.getContext('2d'), 0, 0, 0, Hh, S.bottom);
      ao.drawImage(bb, 0, 0);
      maskWith(ao, V.fadeX[0] * W, 0, V.fadeX[1] * W, 0, [[0, 1], [1, 0]]);
      ctx.drawImage(a, 0, 0);
      shade(ctx, W, V.shadow);
      const T = V.title, f = H.font(700, T.size), top = Hh - S.padB - T.lineHeight * tl.length;
      ctx.save(); ctx.font = f; ctx.fillStyle = '#FFF'; shadow(ctx, TS.blur, TS.y, TS.alpha);
      tl.forEach((l, i) => drawLine(ctx, H, l, S.padL, H.baselineIn(top + i * T.lineHeight, T.lineHeight, f, T.size), f, ttr));
      ctx.restore();
      drawPill(ctx, it, S.pill.x, S.pill.y, S.pill);
      if (!clean(it.title) || !it.img) res.blocked = true;
      return res;
    }
    // 大／小霸方：第一行音樂人＋內文（內文一行＝H1、兩行＝H2）
    const artist = clean(it.artist).replace(/\n/g, ' ') || (demo ? demo.artist : '');
    const body = clean(it.body) || (demo && !clean(it.artist) ? demo.body : '');
    let V = S.H1, bl = body ? (!body.includes('\n') && fit(H, body, 700, S.H1.font.size, S.textWidth, 1)) : [];
    if (!bl) { V = S.H2; bl = fit(H, body, 700, S.H2.font.size, S.textWidth, 2); }
    if (!bl) { res.blocked = true; res.msgs.sBody = '內文太長，請刪減字數（最多兩行）'; bl = H.wrap(body, H.font(700, V.font.size), S.textWidth).slice(0, 2); }
    res.step = V === S.H1 ? 'H1' : 'H2';
    const F = V.font, f = H.font(700, F.size);
    if (artist && H.measure(artist, f) > S.textWidth) { res.blocked = true; res.msgs.sArtist = '太長了，請刪減字數'; }
    ctx.fillStyle = S.under; ctx.fillRect(0, 0, W, Hh);
    if (it.img) H.panDraw(ctx, it.img, 0, 0, W, Hh, it.bgPos); else { ctx.fillStyle = '#E5E5EA'; ctx.fillRect(0, 0, W, Hh); H.placeholder(ctx, 0, 0, W, Hh, '圖片'); }
    const c = colorLayer(H, it, W, Hh); maskWith(c.getContext('2d'), 0, V.color[0], 0, V.color[1], [[0, 0], [1, 1]]);
    ctx.drawImage(c, 0, 0);
    shade(ctx, W, V.shadow);
    const all = [artist, ...bl].filter(Boolean), bottom = Hh - S.padB;
    ctx.save(); ctx.font = f; ctx.fillStyle = '#FFF'; shadow(ctx, TS.blur, TS.y, TS.alpha);
    ctx.beginPath(); ctx.rect(0, 0, S.padL + S.textWidth, Hh); ctx.clip();
    all.forEach((l, i) => ctx.fillText(l, S.padL - H.hang(l, f, 'L'), H.baselineIn(bottom - (all.length - i) * F.lineHeight, F.lineHeight, f, F.size)));
    ctx.restore();
    drawPill(ctx, it, S.padL, bottom - V.boxH - V.gap - V.pill.h, V.pill);
    if (!clean(it.artist) || !it.img) res.blocked = true;
    return res;
  }

  // 畫某一張的所有尺寸；回傳 { 尺寸: { blocked, msgs, step } }
  function draw(it, H) {
    H_ = H;
    const out = {};
    for (const k of SIZES[it.mode]) {
      const cv = document.getElementById('cv-' + k), ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.save();
      out[k] = it.mode === 'sFeat' ? drawFeat(ctx, k, it, H) : it.mode === 'sEntry' ? drawEntry(ctx, k, it, H) : drawCB(ctx, k, it, H);
      ctx.restore();
    }
    return out;
  }
  return { SIZES, FILE, is, defaultBg, draw };
})();
