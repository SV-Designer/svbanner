/* 選色工具（仿 Figma）：單色／漸層、色盤＋色相條＋透明度條、滴管、色碼輸入
   顏色的存法（存進製作檔也是這樣）：
     單色＝字串 '#RRGGBB'（不透明）或 'rgba(r,g,b,a)'（半透明）
     漸層＝{ type: 'linear', dir: 'lr'|'tb'|'rl'|'bt', stops: [起點色, 終點色] }
       dir：lr 左→右、tb 上→下、rl 右→左、bt 下→上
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
  function ends(dir, x, y, w, h) {
    return { lr: [x, y, x + w, y], rl: [x + w, y, x, y], tb: [x, y, x, y + h], bt: [x, y + h, x, y] }[dir] || [x, y, x + w, y];
  }
  // 回傳可以直接丟給 ctx.fillStyle 的值；漸層會鋪在 (x, y, w, h) 這塊範圍
  function fill(ctx, v, x, y, w, h) {
    if (!isGrad(v)) return v;
    const g = ctx.createLinearGradient(...ends(v.dir, x, y, w, h));
    g.addColorStop(0, v.stops[0]); g.addColorStop(1, v.stops[1]);
    return g;
  }
  // 給網頁元素用的 CSS background
  function css(v) {
    if (!isGrad(v)) return v;
    const deg = { lr: 90, rl: 270, tb: 180, bt: 0 }[v.dir] ?? 90;
    return `linear-gradient(${deg}deg, ${v.stops[0]}, ${v.stops[1]})`;
  }

  /* ───────── 選色面板 ───────── */
  const DIRS = ['lr', 'tb', 'rl', 'bt'];
  const DIR_NAME = { lr: '左→右', tb: '上→下', rl: '右→左', bt: '下→上' };
  const DIR_ROT = { lr: 0, tb: 90, rl: 180, bt: 270 };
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
    if (!window.EyeDropper) pop.querySelector('.cp-eye').hidden = true;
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
      dir: g0 ? init.dir : 'lr',
      active: 0,
    };
    if (!g0) { const c = m.stops[1]; m.stops[1] = { ...c, v: c.v * 0.55 }; }   // 從單色切到漸層時，終點先給深一點的同色
    const opaque = !!opts.opaque;
    if (opaque) [m.solid, ...m.stops].forEach((c) => (c.a = 1));
    q('.cp-alpha').hidden = q('.cp-a').hidden = opaque;
    const cur = () => (m.mode === 'solid' ? m.solid : m.stops[m.active]);
    const out = () => (m.mode === 'solid' ? toStr(hsv2rgb(m.solid)) : { type: 'linear', dir: m.dir, stops: m.stops.map((s) => toStr(hsv2rgb(s))) });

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
        q('.cp-dir svg').style.transform = `rotate(${DIR_ROT[m.dir]}deg)`;
        q('.cp-dirtxt').textContent = `方向：${DIR_NAME[m.dir]}　點色塊上的小方塊切換要調哪一個顏色`;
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
      paint(); emit();
    }));
    pop.querySelectorAll('.cp-stop').forEach((el) => (el.onclick = () => { m.active = +el.dataset.i; paint(); }));
    q('.cp-dir').onclick = () => { m.dir = DIRS[(DIRS.indexOf(m.dir) + 1) % 4]; paint(); emit(); };
    q('.cp-swap').onclick = () => { m.stops.reverse(); paint(); emit(); };
    dragOn(q('.cp-sv'), (x, y) => set({ s: x, v: 1 - y }));
    dragOn(q('.cp-hue'), (x) => set({ h: Math.min(x * 360, 359.9) }));
    dragOn(q('.cp-alpha'), (x) => set({ a: Math.round(x * 100) / 100 }));
    q('.cp-eye').onclick = async () => {
      try { const r = await new window.EyeDropper().open(); const c = parse(r.sRGBHex); set({ ...rgb2hsv({ ...c, a: cur().a }) }); } catch (e) { /* 按 Esc 取消 */ }
    };
    q('.cp-hex input').oninput = (e) => {
      const v = e.target.value.replace(/[^0-9a-f]/gi, '');
      if (v.length === 6 || v.length === 3) set({ ...rgb2hsv({ ...parse(v), a: cur().a }) });
    };
    q('.cp-a input').oninput = (e) => {
      const n = parseInt(e.target.value, 10);
      if (!Number.isNaN(n)) set({ a: clamp(n, 0, 100) / 100 });
    };
    pop.querySelectorAll('.cp-fields input').forEach((i) => (i.onblur = paint));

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
      pop.hidden = true; closeCur = null;
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      removeEventListener('scroll', place, true); removeEventListener('resize', place);
    }
    closeCur = close;
    pop.hidden = false; paint(); place();
    setTimeout(() => document.addEventListener('pointerdown', onDown));
    document.addEventListener('keydown', onKey);
    addEventListener('scroll', place, true); addEventListener('resize', place);
  }

  return { fill, css, open, isGrad };
})();
