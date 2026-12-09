/* 選色工具（仿 Figma）：單色／漸層、色盤＋色相條＋透明度條、滴管、色碼輸入
   顏色的存法（存進製作檔也是這樣）：
     單色＝字串 '#RRGGBB'（不透明）或 'rgba(r,g,b,a)'（半透明）
     漸層＝{ type: 'linear', dir: 'lr'|'tb'|'rl'|'bt', stops: [起點色, 終點色] }
       dir：lr 左→右、tb 上→下、rl 右→左、bt 下→上
       angle（可有可無，度數，同 CSS：0＝下→上、90＝左→右）：在預覽圖上拖曳出來的任意角度；有 angle 就以它為準，dir 只是最接近的舊寫法
   畫圖時用 SVColor.fill(ctx, 顏色, x, y, w, h) 取得 canvas 的 fillStyle。 */
window.SVColor = (() => {
  /* ───────── 色彩換算 ───────── */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  function parse(str) {   // → { r, g, b, a }
    if (!str || typeof str !== 'string') return { r: 0, g: 0, b: 0, a: 1 };
    const s = str.trim();
    let m = s.match(/^#?([0-9a-f]{6})([0-9a-f]{2})?$/i);
    if (m) {
      const n = parseInt(m[1], 16);
      return { r: n >> 16, g: (n >> 8) & 255, b: n & 255, a: m[2] ? parseInt(m[2], 16) / 255 : 1 };
    }
    m = s.match(/^#?([0-9a-f]{3})$/i);
    if (m) { const [r, g, b] = [...m[1]].map((c) => parseInt(c + c, 16)); return { r, g, b, a: 1 }; }
    m = s.match(/rgba?\(([^)]+)\)/i);
    if (m) { const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; }
    return { r: 0, g: 0, b: 0, a: 1 };
  }
  const hex2 = (v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0').toUpperCase();
  const toHex = ({ r, g, b }) => '#' + hex2(r) + hex2(g) + hex2(b);
  function toStr(c) {
    const a = Math.round(c.a * 100) / 100;
    return a >= 1 ? toHex(c) : `rgba(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)},${a})`;
  }
  function rgb2hsv({ r, g, b, a }) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (h * 60 + 360) % 360, s: mx ? d / mx : 0, v: mx, a };
  }
  function hsv2rgb({ h, s, v, a }) {
    const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return { r: f(5) * 255, g: f(3) * 255, b: f(1) * 255, a };
  }

  /* ───────── 畫圖用 ───────── */
  const isGrad = (v) => !!(v && typeof v === 'object' && v.type === 'linear');
  const DIR_DEG = { lr: 90, tb: 180, rl: 270, bt: 0 };
  const degOf = (v) => (typeof v.angle === 'number' ? v.angle : DIR_DEG[v.dir] ?? 90);
  // 漸層線穿過中心、長度剛好蓋滿整塊（同 CSS linear-gradient 的算法）
  function ends(deg, x, y, w, h) {
    const t = deg * Math.PI / 180, vx = Math.sin(t), vy = -Math.cos(t);
    const L = (Math.abs(w * vx) + Math.abs(h * vy)) / 2, cx = x + w / 2, cy = y + h / 2;
    return [cx - vx * L, cy - vy * L, cx + vx * L, cy + vy * L];
  }
  // 回傳可以直接丟給 ctx.fillStyle 的值；漸層會鋪在 (x, y, w, h) 這塊範圍
  function fill(ctx, v, x, y, w, h) {
    if (!isGrad(v)) return v;
    const g = ctx.createLinearGradient(...ends(degOf(v), x, y, w, h));
    g.addColorStop(0, v.stops[0]); g.addColorStop(1, v.stops[1]);
    return g;
  }
  // 給網頁元素用的 CSS background
  function css(v) {
    if (!isGrad(v)) return v;
    return `linear-gradient(${degOf(v)}deg, ${v.stops[0]}, ${v.stops[1]})`;
  }

  /* ───────── 選色面板 ───────── */
  const DIRS = ['lr', 'tb', 'rl', 'bt'];
  const DIR_NAME = { lr: '左→右', tb: '上→下', rl: '右→左', bt: '下→上' };
  const nearDir = (deg) => DIRS[Math.round(((deg - 90) % 360 + 360) % 360 / 90) % 4];
  const dirName = (deg) => (deg % 90 === 0 ? DIR_NAME[nearDir(deg)] : `${deg}°`);
  let pop = null, closeCur = null;

  function build() {
    pop = document.createElement('div');
    pop.className = 'cp-pop'; pop.hidden = true;
    pop.innerHTML = `
      <div class="seg small cp-mode"><button type="button" data-m="solid">單色</button><button type="button" data-m="grad">漸層</button></div>
      <div class="cp-grad">
        <div class="cp-bar"><i class="cp-stop" data-i="0"></i><i class="cp-stop" data-i="1"></i></div>
        <button type="button" class="cp-ic cp-dir" title="換方向"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15"/><path d="m14 7 5 5-5 5"/></svg></button>
        <button type="button" class="cp-ic cp-swap" title="兩個顏色互換"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h15l-4-4"/><path d="M20 16H5l4 4"/></svg></button>
      </div>
      <p class="cp-dirtxt"></p>
      <div class="cp-sv"><i class="cp-thumb"></i></div>
      <div class="cp-row">
        <button type="button" class="cp-ic cp-eye" title="滴管：從畫面上吸顏色"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 7 3 3"/><path d="M15.5 4.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4z"/><path d="M5 18l-2 2"/></svg></button>
        <div class="cp-sliders">
          <div class="cp-hue"><i class="cp-knob"></i></div>
          <div class="cp-alpha"><b></b><i class="cp-knob"></i></div>
        </div>
      </div>
      <div class="cp-fields">
        <label class="cp-hex"><span>#</span><input type="text" maxlength="6" spellcheck="false"></label>
        <label class="cp-a"><input type="text" maxlength="3"><span>%</span></label>
      </div>`;
    document.body.appendChild(pop);
    pop.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  // 拖曳某個區塊（色盤、色相條、透明度條）：fn(0～1 的 x, 0～1 的 y)
  function dragOn(el, fn) {
    el.onpointerdown = (e) => {
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      const go = (ev) => { const r = el.getBoundingClientRect(); fn(clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1)); };
      go(e);
      el.onpointermove = go;
      el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; };
    };
  }

  // 打開面板：anchor＝點的那顆按鈕；value＝目前顏色；start＝目前沒顏色時的起點；onChange(新顏色)
  //   opts.opaque＝true → 藏起透明度、顏色一律不透明（底色用：半透明會讓下載的 PNG 背景變透明）
  //   opts.solidOnly＝true → 只給單色、藏起「單色｜漸層」切換（電商入口、CB＋霸方用，使用者 12-09 指定）
  function open(anchor, value, start, onChange, opts = {}) {
    if (!pop) build();
    if (closeCur) closeCur();
    const q = (s) => pop.querySelector(s);
    const init = value ?? start ?? '#4A63F6';
    const g0 = isGrad(init);
    const m = {
      mode: g0 ? 'grad' : 'solid',
      solid: rgb2hsv(parse(g0 ? init.stops[0] : init)),
      stops: g0 ? init.stops.map((s) => rgb2hsv(parse(s))) : [rgb2hsv(parse(init)), rgb2hsv({ ...parse(init), a: 1 })],
      angle: g0 ? degOf(init) : 90,
      active: 0,
    };
    if (!g0) { const c = m.stops[1]; m.stops[1] = { ...c, v: c.v * 0.55 }; }   // 從單色切到漸層時，終點先給深一點的同色
    if (opts.solidOnly) m.mode = 'solid';
    q('.cp-mode').hidden = !!opts.solidOnly;
    const opaque = !!opts.opaque;
    if (opaque) [m.solid, ...m.stops].forEach((c) => (c.a = 1));
    q('.cp-alpha').hidden = q('.cp-a').hidden = opaque;
    const cur = () => (m.mode === 'solid' ? m.solid : m.stops[m.active]);
    const out = () => (m.mode === 'solid' ? toStr(hsv2rgb(m.solid)) : { type: 'linear', dir: nearDir(m.angle), angle: m.angle, stops: m.stops.map((s) => toStr(hsv2rgb(s))) });

    let raf = 0;
    const emit = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; onChange(out()); }); };

    function paint() {
      const c = cur(), rgb = hsv2rgb(c), hue = toHex(hsv2rgb({ h: c.h, s: 1, v: 1, a: 1 }));
      pop.querySelectorAll('.cp-mode button').forEach((b) => b.classList.toggle('on', b.dataset.m === m.mode));
      q('.cp-grad').hidden = q('.cp-dirtxt').hidden = m.mode !== 'grad';
      if (m.mode === 'grad') {
        const s = m.stops.map((x) => toStr(hsv2rgb(x)));
        q('.cp-bar').style.setProperty('--g', `linear-gradient(90deg, ${s[0]}, ${s[1]})`);
        pop.querySelectorAll('.cp-stop').forEach((el, i) => { el.style.setProperty('--c', s[i]); el.classList.toggle('on', i === m.active); });
        q('.cp-dir svg').style.transform = `rotate(${m.angle - 90}deg)`;
        q('.cp-dirtxt').textContent = '先選色再調整角度，在右圖拖曳可調整更多漸層方向';   // 使用者 12-09 逐字指定
      }
      q('.cp-sv').style.background = `linear-gradient(to top, #000, transparent), linear-gradient(to right, #FFF, ${hue})`;
      q('.cp-thumb').style.left = c.s * 100 + '%'; q('.cp-thumb').style.top = (1 - c.v) * 100 + '%';
      q('.cp-thumb').style.background = toHex(rgb);
      q('.cp-hue .cp-knob').style.left = (c.h / 360) * 100 + '%';
      q('.cp-hue .cp-knob').style.background = hue;
      q('.cp-alpha b').style.background = `linear-gradient(to right, transparent, ${toHex(rgb)})`;
      q('.cp-alpha .cp-knob').style.left = c.a * 100 + '%';
      const hx = q('.cp-hex input'), al = q('.cp-a input');
      if (document.activeElement !== hx) hx.value = toHex(rgb).slice(1);
      if (document.activeElement !== al) al.value = Math.round(c.a * 100);
    }
    const set = (patch) => { Object.assign(cur(), patch); paint(); emit(); };

    pop.querySelectorAll('.cp-mode button').forEach((b) => (b.onclick = () => {
      if (m.mode === b.dataset.m) return;
      m.mode = b.dataset.m;
      if (m.mode === 'grad') { m.stops[0] = { ...m.solid }; m.active = 0; } else m.solid = { ...m.stops[m.active] };
      paint(); emit(); gradDrag(m.mode === 'grad');
    }));
    pop.querySelectorAll('.cp-stop').forEach((el) => (el.onclick = () => { m.active = +el.dataset.i; paint(); }));
    q('.cp-dir').onclick = () => { m.angle = (Math.floor(m.angle / 90) * 90 + 90) % 360; paint(); emit(); };   // 轉到下一個 90°
    q('.cp-swap').onclick = () => { m.stops.reverse(); paint(); emit(); };
    dragOn(q('.cp-sv'), (x, y) => set({ s: x, v: 1 - y }));
    dragOn(q('.cp-hue'), (x) => set({ h: Math.min(x * 360, 359.9) }));
    dragOn(q('.cp-alpha'), (x) => set({ a: Math.round(x * 100) / 100 }));
    q('.cp-eye').onclick = () => pickScreen(q('.cp-hex input').value ? '#' + q('.cp-hex input').value : null, (hex) => { const c = parse(hex); set({ ...rgb2hsv({ ...c, a: cur().a }) }); });
    q('.cp-hex input').oninput = (e) => {
      const v = e.target.value.replace(/[^0-9a-f]/gi, '');
      if (v.length === 6 || v.length === 3) set({ ...rgb2hsv({ ...parse(v), a: cur().a }) });
    };
    q('.cp-a input').oninput = (e) => {
      const n = parseInt(e.target.value, 10);
      if (!Number.isNaN(n)) set({ a: clamp(n, 0, 100) / 100 });
    };
    pop.querySelectorAll('.cp-fields input').forEach((i) => (i.onblur = paint));

    // 漸層：在預覽圖上拖曳＝從按下的點拉到放開的點就是漸層方向（使用者 2026-12-09 要）；按住 Shift 每 45° 對齊
    let line = null;
    const isPv = (el) => el && el.tagName === 'CANVAS' && /^cv-/.test(el.id);
    const gDown = (e) => {
      if (!isPv(e.target) || e.button !== 0) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      const x0 = e.clientX, y0 = e.clientY;
      if (!line) { line = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); line.setAttribute('class', 'cp-gline'); document.body.appendChild(line); }
      const mv = (ev) => {
        const dx = ev.clientX - x0, dy = ev.clientY - y0;
        if (Math.hypot(dx, dy) < 6) return;
        let deg = Math.round((Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360);
        if (ev.shiftKey) deg = Math.round(deg / 45) * 45 % 360;
        m.angle = deg; paint(); emit();
        line.innerHTML = `<line x1="${x0}" y1="${y0}" x2="${ev.clientX}" y2="${ev.clientY}"/><circle cx="${x0}" cy="${y0}" r="6" style="fill:${toStr(hsv2rgb(m.stops[0]))}"/><circle cx="${ev.clientX}" cy="${ev.clientY}" r="6" style="fill:${toStr(hsv2rgb(m.stops[1]))}"/>`;
        line.style.display = 'block';
      };
      const up = () => { line.style.display = 'none'; removeEventListener('pointermove', mv, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); };
      addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    };
    function gradDrag(on) {
      document.documentElement.classList.toggle('cp-gradmode', on);
      removeEventListener('pointerdown', gDown, true);
      if (on) addEventListener('pointerdown', gDown, true);
    }

    // 位置：貼在按鈕下方，超出視窗就往上或往左擠
    function place() {
      const r = anchor.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
      let left = r.left, top = r.bottom + 8;
      if (left + pw > innerWidth - 8) left = innerWidth - pw - 8;
      if (top + ph > innerHeight - 8) top = Math.max(8, r.top - ph - 8);
      pop.style.left = Math.max(8, left) + 'px'; pop.style.top = top + 'px';
    }
    const onDown = (e) => { if (!anchor.contains(e.target)) close(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    function close() {
      pop.hidden = true; closeCur = null; gradDrag(false);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      removeEventListener('scroll', place, true); removeEventListener('resize', place);
    }
    closeCur = close;
    pop.hidden = false; paint(); place(); gradDrag(m.mode === 'grad');
    setTimeout(() => document.addEventListener('pointerdown', onDown));
    document.addEventListener('keydown', onKey);
    addEventListener('scroll', place, true); addEventListener('resize', place);
  }

  // 吸色（使用者 2026-12-09：點滴管不要跳出整個面板）：網站自己的滴管，各瀏覽器都一樣
  // 滑鼠變十字＋旁邊小圓顯示目前顏色；只吸得到網頁裡的圖（預覽圖、封面縮圖）；點圖以外的地方或按 Esc＝取消
  const hx2 = (n) => n.toString(16).padStart(2, '0');
  function colorAt(el, x, y) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    let src = el, sw, sh, sx, sy;
    if (el.tagName === 'CANVAS') {
      sw = el.width; sh = el.height; sx = (x - r.left) / r.width * sw; sy = (y - r.top) / r.height * sh;
    } else if (el.tagName === 'IMG' && el.complete && el.naturalWidth) {
      sw = el.naturalWidth; sh = el.naturalHeight;
      const fit = getComputedStyle(el).objectFit;
      let k = [r.width / sw, r.height / sh];
      if (fit === 'cover') k = [Math.max(...k), Math.max(...k)];
      else if (fit === 'contain') k = [Math.min(...k), Math.min(...k)];
      const ox = (r.width - sw * k[0]) / 2, oy = (r.height - sh * k[1]) / 2;
      sx = (x - r.left - ox) / k[0]; sy = (y - r.top - oy) / k[1];
    } else return null;
    if (sx < 0 || sy < 0 || sx >= sw || sy >= sh) return null;
    try {
      const t = document.createElement('canvas'); t.width = 1; t.height = 1;
      const c = t.getContext('2d', { willReadFrequently: true });
      c.drawImage(src, Math.floor(sx), Math.floor(sy), 1, 1, 0, 0, 1, 1);
      const d = c.getImageData(0, 0, 1, 1).data;
      if (d[3] === 0) return null;   // 透明的地方不算
      return ('#' + hx2(d[0]) + hx2(d[1]) + hx2(d[2])).toUpperCase();
    } catch (e) { return null; }   // 讀不到像素的圖（例如本機直接開的素材）就略過
  }
  function pickScreen(start, onColor) {
    let chip = document.querySelector('.cp-loupe');
    if (!chip) { chip = document.createElement('div'); chip.className = 'cp-loupe'; document.body.appendChild(chip); }
    document.documentElement.classList.add('cp-picking');
    const under = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); return el ? colorAt(el, e.clientX, e.clientY) : null; };
    const stop = (e) => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
    const move = (e) => {
      const c = under(e);
      chip.hidden = !c; if (!c) return;
      chip.style.background = c; chip.style.left = e.clientX + 16 + 'px'; chip.style.top = e.clientY + 16 + 'px';
    };
    const down = (e) => { stop(e); const c = under(e); end(); if (c) onColor(c); };
    const key = (e) => { if (e.key === 'Escape') { stop(e); end(); } };
    function end() {
      chip.hidden = true; document.documentElement.classList.remove('cp-picking');
      removeEventListener('pointermove', move, true); removeEventListener('pointerdown', down, true);
      removeEventListener('keydown', key, true);
      // 吃掉這次放開滑鼠的點擊，免得點到底下的按鈕；吃完（或 1 秒後）就拿掉
      const eat = (e) => { stop(e); removeEventListener('click', eat, true); };
      removeEventListener('click', stop, true); addEventListener('click', eat, true);
      setTimeout(() => removeEventListener('click', eat, true), 1000);
    }
    chip.hidden = true;
    setTimeout(() => {   // 等點滴管鈕的這下結束才開始
      addEventListener('pointermove', move, true); addEventListener('pointerdown', down, true);
      addEventListener('click', stop, true); addEventListener('keydown', key, true);
    }, 0);
  }

  return { fill, css, open, isGrad, pickScreen };
})();
