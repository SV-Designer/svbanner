/* SV Banner｜畫圖引擎（一般不用改；版面數值在 templates.js） */
(() => {
  const C = window.SV_CONFIG, TREE = window.SVTree, SHOP = window.SVShop, SH = window.SV_SHOP;
  const $ = (id) => document.getElementById(id);
  const FONT = C.fontFamily;

  // 每一張圖是一個 item；state＝目前正在編輯的那張
  const newItem = (from) => ({
    // cover＝一般歌單、full＝滿版、tree＝小樹；電商：sEntry＝入口、sCB＝CB＋霸方、sFeat＝Feature
    mode: from && SHOP.is(from.mode) ? from.mode : 'cover',
    label: from ? from.label : C.labels[0].text,
    labelStyle: from ? from.labelStyle : 'dark',
    img: null, imgUrl: '',    // 上傳的圖片
    colors: [],               // 從圖抓出的候選底色
    bg: from && SHOP.is(from.mode) ? SHOP.defaultBg(from.mode) : '#8E8E93',   // 目前底色（還沒上傳圖時的預設＝Apple HIG systemGray；電商＝Figma 原本的色）
    blurShift: 0,             // 模糊往左推的程度 0～1（滑桿）
    bgPos: { z: 1, x: 0, y: 0 },       // 12-09 一般歌單背景（模糊封面）的縮放＋移動
    treeBgPos: { z: 1, x: 0, y: 0 },   // 12-09 小樹換底圖的縮放＋移動
    box: '', title: '', status: '', subtitle: '',
    detail: '', artist: '', body: '',   // 電商：Detail（Feature 網頁版）、霸方的音樂人／內文
    pillColor: from ? from.pillColor : null,   // 電商 CB＋霸方：黃色框框的顏色（null＝原本的黃）
    pillTextColor: from ? from.pillTextColor : null,   // 電商 CB＋霸方：框框裡「周邊商品」的字色（null＝原本的黑 90%；使用者 12-09 要可調）
    boxColor: from ? from.boxColor : null,
    boxTextColor: from ? from.boxTextColor : null,   // Box 膠囊裡的字色（null＝白色）；新分頁沿用上一張
    oneLine: false,           // 主標題「必須一行」
    part: from ? from.part : 1, covers: [],   // 小樹：Part 幾＋歌曲封面 [{ blob, img, url }]
    treeBg: null,             // 小樹：自己上傳的背景圖（沒有＝用 Figma 的水彩紋路）
    treeColors: [], treeColor: null,   // 小樹：從背景圖抓的候選色、目前底色（null＝Figma 預設藍色漸層）
    blocked: { web: true, app: true }, why: '',
  });
  // 這一頁是哪個網站：行銷版（index.html）或電商版（B/index.html，<html data-app="shop">；使用者 2026-12-09 要兩個網站分開）
  const APP = document.documentElement.dataset.app === 'shop' ? 'shop' : 'feature';
  // 兩串分頁：Feature（行銷）、電商；每個網站只用自己那一串
  const shopItem = (mode) => { const it = newItem(); it.mode = mode; it.label = SH.label; it.bg = SHOP.defaultBg(mode); return it; };
  const lists = { feature: [newItem()], shop: [shopItem('sFeat')] };
  const cur = { feature: null, shop: null };   // 各站切走前停在哪一張
  let site = 'feature';
  let items = lists.feature;
  let state = items[0];

  /* ───────── 介面 ───────── */
  // 頂列 Feature／TKK 切換（使用者 2026-12-09 加；TKK 還沒做內容，目前只切按鈕外觀）
  $('siteSeg').querySelectorAll('button').forEach((b) => (b.onclick = () => { pick($('siteSeg'), b); window.SVTKK.show(b.dataset.site === 'tkk'); }));
  if (APP === 'shop') {   // 電商網站：沒有 Feature／TKK 切換鈕，站名不同
    $('siteSeg').hidden = true;
    document.querySelector('.top h1').textContent = document.title = 'SV電商 Banner';
    site = 'shop'; items = lists.shop; state = items[0];
  }
  // 換成某一站的分頁
  function switchSite(s) {
    if (site === s) return;
    cur[site] = state; site = s; items = lists[s];
    state = items.includes(cur[s]) ? cur[s] : items[0];
    syncUI(); refreshAll();
  }
  window.SVTKK.init();
  const labelsEl = $('labels');
  C.labels.forEach((l) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = l.name; b.dataset.text = l.text; b.dataset.full = l.full ? '1' : '';
    b.onclick = () => { state.label = l.text; syncUI(); render(); };
    labelsEl.appendChild(b);
  });
  function pick(group, btn) { group.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === btn)); }

  document.querySelectorAll('#modeSeg button[data-mode]').forEach((b) => {
    b.onclick = () => {
      state.mode = b.dataset.mode;
      if (state.mode === 'full') state.label = '特別企劃';   // 滿版預設標籤
      syncUI(); render();
    };
  });

  // 電商：入口｜CB＋霸方｜Feature（切的是目前這張）；還沒傳圖、底色還是原本的 → 換成新種類的原本色
  document.querySelectorAll('#shopSeg button[data-mode]').forEach((b) => {
    b.onclick = () => {
      if (state.bg === SHOP.defaultBg(state.mode)) state.bg = SHOP.defaultBg(b.dataset.mode);
      state.mode = b.dataset.mode; syncUI(); render();
    };
  });
  // 電商的文字欄（data-k＝存到這張的哪個欄位）
  document.querySelectorAll('[data-k]').forEach((el) => el.addEventListener('input', (e) => { state[el.dataset.k] = e.target.value; if (el.dataset.k === 'box') syncBoxColor(); if (el.dataset.k === 'title') syncOneLine(); render(); }));

  $('labelStyle').querySelectorAll('button').forEach((b) => {
    b.onclick = () => { state.labelStyle = b.dataset.v; syncUI(); render(); };
  });

  ['box', 'title', 'status', 'subtitle'].forEach((id) => $(id).addEventListener('input', (e) => { state[id] = e.target.value; if (id === 'title') syncOneLine(); if (id === 'box') syncBoxColor(); render(); }));
  // Box 有填字才出現 Box 顏色
  function syncBoxColor() { $('boxColorRow').hidden = $('sBoxColorRow').hidden = !state.box.trim(); }
  // 自己按 Enter 換行了，就不需要「必須一行」→ 藏起來
  function syncOneLine() { $('oneLineBox').hidden = $('sOneLineBox').hidden = state.title.replace(/\r/g, '').trim().includes('\n'); }
  ['oneLine', 'sOneLine'].forEach((id) => $(id).addEventListener('change', (e) => { state.oneLine = e.target.checked; render(); }));   // 電商同一個設定（使用者 12-09 要）
  /* 12-09 底圖縮放＋移動：滑桿縮放、預覽圖上拖曳移動、「回到置中」 */
  const panKey = () => (state.mode === 'tree' ? (state.treeBg ? 'treeBgPos' : null) : (state.mode === 'cover' || SHOP.is(state.mode)) && state.img ? 'bgPos' : null);
  const panImg = () => (state.mode === 'tree' ? state.treeBg && state.treeBg.img : state.img);
  const P0 = () => ({ z: 1, x: 0, y: 0 });
  [['bgZoom', 'bgPos'], ['treeBgZoom', 'treeBgPos']].forEach(([id, k]) => $(id).addEventListener('input', (e) => { state[k] = { ...(state[k] || P0()), z: e.target.value / 100 }; render(); }));
  [['bgReset', 'bgPos'], ['treeBgPosReset', 'treeBgPos']].forEach(([id, k]) => ($(id).onclick = () => { state[k] = P0(); syncUI(); render(); }));
  let panRaf = 0;
  ['cv-web', 'cv-app', 'cv-cover', 'cv-eweb', 'cv-eapp', 'cv-cb', 'cv-big', 'cv-small'].forEach((cid) => {
    const cv = $(cid);
    let drag = null;
    const can = () => !!panKey() && !(state.mode === 'cover' && cid === 'cv-cover');   // 一般歌單的封面圖那張沒有背景，不給拖
    cv.addEventListener('pointerenter', () => cv.classList.toggle('pannable', can()));
    cv.addEventListener('pointerdown', (e) => {
      if (!can()) return;
      cv.setPointerCapture(e.pointerId); cv.classList.add('panning');
      drag = { x: e.clientX, y: e.clientY, k: panKey() };
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const im = panImg(); if (!im) return;
      const rect = cv.getBoundingClientRect(), k = cv.width / rect.width;   // 螢幕上移動的距離 → 畫布像素
      const dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
      drag.x = e.clientX; drag.y = e.clientY;
      const p = { ...(state[drag.k] || P0()) };
      const r = TREE.panRect(im.naturalWidth, im.naturalHeight, cv.width, cv.height, p);
      const rx = (im.naturalWidth - r.sw) / 2, ry = (im.naturalHeight - r.sh) / 2;   // 左右／上下各還能移多少（原圖像素）
      const cl = (v) => Math.max(-1, Math.min(1, v));
      if (rx > 0.5) p.x = cl(p.x + dx / r.s / rx);
      if (ry > 0.5) p.y = cl(p.y + dy / r.s / ry);
      state[drag.k] = p;
      if (!panRaf) panRaf = requestAnimationFrame(() => { panRaf = 0; render(); });
    });
    const end = () => { drag = null; cv.classList.remove('panning'); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  });

  $('safeOn').addEventListener('change', (e) => document.querySelector('.preview').classList.toggle('show-safe', e.target.checked));   // 滿版安全範圍框開關（只是看，不存進製作檔）
  ['blurRange', 'treeBlurRange'].forEach((id) => $(id).addEventListener('input', (e) => { state.blurShift = e.target.value / 100; render(); }));

  /* ───────── 小樹：Part、封面清單 ───────── */
  for (let i = 1; i <= TREE.T.parts; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = `Part.${i}`; b.dataset.v = i;
    b.onclick = () => { state.part = i; syncUI(); render(); };
    $('parts').appendChild(b);
  }
  async function toCover(blob) {
    const url = URL.createObjectURL(blob), img = await TREE.loadImg(url);
    return img ? { blob, img, url } : null;
  }
  async function addCovers(files) {
    for (const f of files.filter((x) => x && x.type.startsWith('image/'))) {
      const c = await toCover(f); if (c) state.covers.push(c);
    }
    syncUI(); render();
  }
  const treeDrop = $('treeDrop');
  $('treeFile').onchange = (e) => { addCovers([...e.target.files]); e.target.value = ''; };
  treeDrop.addEventListener('dragover', (e) => { e.preventDefault(); treeDrop.classList.add('over'); });
  treeDrop.addEventListener('dragleave', () => treeDrop.classList.remove('over'));
  treeDrop.addEventListener('drop', (e) => { e.preventDefault(); treeDrop.classList.remove('over'); addCovers([...e.dataTransfer.files]); });
  // 小樹背景圖（選填）：上傳就整片換掉 Figma 預設的藍色背景
  const treeBgDrop = $('treeBgDrop');
  async function setTreeBg(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const c = await toCover(file);
    if (!c) { alert('這張圖打不開，請換 JPG 或 PNG 圖片'); return; }
    state.treeBg = c; state.treeBgPos = { z: 1, x: 0, y: 0 };
    state.treeColors = extractColors(c.img); state.treeColor = state.treeColors[0];   // 跟一般歌單一樣：上傳就自動挑好底色
    syncUI(); render();
  }
  $('treeBgFile').onchange = (e) => { setTreeBg(e.target.files[0]); e.target.value = ''; };
  treeBgDrop.addEventListener('dragover', (e) => { e.preventDefault(); treeBgDrop.classList.add('over'); });
  treeBgDrop.addEventListener('dragleave', () => treeBgDrop.classList.remove('over'));
  treeBgDrop.addEventListener('drop', (e) => { e.preventDefault(); treeBgDrop.classList.remove('over'); setTreeBg(e.dataTransfer.files[0]); });
  $('treeBgReset').onclick = () => { state.treeBg = null; state.treeColors = []; state.treeColor = null; syncUI(); render(); };
  let coverFrom = -1;   // 正在拖的封面是第幾張
  function syncTree() {
    const T = TREE.T;
    pick($('parts'), $('parts').querySelector(`[data-v="${state.part}"]`));
    const ol = $('coverList'); ol.innerHTML = '';
    state.covers.forEach((c, i) => {
      const li = document.createElement('li');
      if (i >= T.maxCovers) li.className = 'extra';
      const im = document.createElement('img'); im.src = c.url; im.alt = '';
      const n = document.createElement('span'); n.textContent = i + 1;
      im.draggable = false;
      // 右上角刪除鈕（跟分頁的 X 同一種畫法）
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'x'; x.title = '拿掉這張'; x.setAttribute('aria-label', '拿掉這張');
      x.innerHTML = '<svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
      x.onclick = () => { state.covers.splice(i, 1); syncUI(); render(); };
      li.append(im, n, x);
      // 拖曳換順序：放在某張的左半邊＝插到它前面，右半邊＝插到它後面
      if (state.covers.length > 1) {
        li.draggable = true; li.title = '拖曳可以換順序';
        li.ondragstart = (e) => { coverFrom = i; li.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'cover'); };
        li.ondragend = () => { coverFrom = -1; ol.querySelectorAll('li').forEach((y) => y.classList.remove('dragging', 'drop-l', 'drop-r')); };
        li.ondragover = (e) => {
          if (coverFrom < 0) return;
          e.preventDefault();
          const r = li.getBoundingClientRect(), left = e.clientX < r.left + r.width / 2;
          li.classList.toggle('drop-l', left); li.classList.toggle('drop-r', !left);
        };
        li.ondragleave = () => li.classList.remove('drop-l', 'drop-r');
        li.ondrop = (e) => {
          e.preventDefault(); e.stopPropagation();
          if (coverFrom < 0) return;
          const r = li.getBoundingClientRect();
          let to = e.clientX < r.left + r.width / 2 ? i : i + 1;
          const c = state.covers, [moved] = c.splice(coverFrom, 1);
          if (coverFrom < to) to--;
          c.splice(to, 0, moved);
          coverFrom = -1; syncUI(); render();
        };
      }
      ol.appendChild(li);
    });
    const bg = state.treeBg;
    $('treeBgThumb').hidden = !bg; if (bg) $('treeBgThumb').src = bg.url; else $('treeBgThumb').removeAttribute('src');
    treeBgDrop.classList.toggle('has', !!bg);
    $('treeBgTxt').innerHTML = bg ? '換一張' : '<svg class="up-ic" viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="選圖片"><path d="M12 15V4"/><path d="m7 9 5-5 5 5"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg><small>可選取或拖曳一張圖</small>';
    $('treeBgReset').hidden = !bg;
    const n = state.covers.length, m = $('coverMsg');
    if (!n) { m.textContent = ''; }
    else if (n < T.minCovers) { m.textContent = `${n} / ${T.minCovers} 張 ，最多 ${T.maxCovers} 張`; m.className = 'msg err'; }   // 格式是使用者逐字指定的
    else if (n > T.maxCovers) { m.textContent = `目前 ${n} 張：網頁版只放前 ${T.maxCovers} 張，兩側淡出（灰色的不會出現）`; m.className = 'msg'; }
    else { m.textContent = `目前 ${n} 張`; m.className = 'msg'; }
  }

  // 把目前這張的設定填回畫面（切換分頁時用）
  function syncUI() {
    pick($('modeSeg'), $('modeSeg').querySelector(`[data-mode="${state.mode}"]`));
    document.querySelectorAll('[data-cover]').forEach((el) => (el.hidden = state.mode !== 'cover'));
    document.querySelectorAll('[data-full]').forEach((el) => (el.hidden = state.mode !== 'full'));
    document.querySelectorAll('[data-tree]').forEach((el) => (el.hidden = state.mode !== 'tree'));
    document.querySelectorAll('[data-notree]').forEach((el) => (el.hidden = state.mode === 'tree'));
    document.querySelectorAll('[data-m]').forEach((el) => (el.hidden = !el.dataset.m.split(' ').includes(state.mode)));   // data-m＝哪幾種要顯示
    const sb = $('shopSeg').querySelector(`[data-mode="${state.mode}"]`); if (sb) pick($('shopSeg'), sb);
    document.querySelector('.preview').classList.toggle('is-tree', state.mode === 'tree');
    syncTree();
    // 滿版只能選 templates.js 裡標 full: true 的標籤；選到不能用的就換成第一個能用的
    [...labelsEl.children].forEach((x) => (x.hidden = state.mode === 'full' && !x.dataset.full));
    if (state.mode === 'full' && !C.labels.some((l) => l.full && l.text === state.label)) state.label = (C.labels.find((l) => l.full) || C.labels[0]).text;
    pick(labelsEl, [...labelsEl.children].find((x) => x.dataset.text === state.label));
    pick($('labelStyle'), $('labelStyle').querySelector(`[data-v="${state.labelStyle}"]`));
    ['box', 'title', 'status', 'subtitle'].forEach((id) => ($(id).value = state[id]));
    document.querySelectorAll('[data-k]').forEach((el) => (el.value = state[el.dataset.k] || ''));
    // 電商欄位的灰色提示字＝預覽圖的範例字（templates.js 的 SV_SHOP.sample；使用者 12-09 要同步）
    const smp = SH.sample[{ sFeat: 'feat', sEntry: 'entry', sCB: 'cb' }[state.mode]];
    if (smp) [['sTitle', 'title'], ['sSub', 'subtitle'], ['sArtist', 'artist'], ['sBody', 'body']].forEach(([id, k]) => { if (smp[k]) $(id).placeholder = '例：' + smp[k]; });
    $('oneLine').checked = $('sOneLine').checked = state.oneLine; syncOneLine();
    $('blurRange').value = $('treeBlurRange').value = Math.round(state.blurShift * 100);
    // 12-09 底圖縮放：有圖才出現
    $('bgPan').hidden = !state.img || !(state.mode === 'cover' || SHOP.is(state.mode)); $('bgZoom').value = Math.round((state.bgPos || { z: 1 }).z * 100);
    $('treeBgPan').hidden = !state.treeBg; $('treeBgZoom').value = Math.round((state.treeBgPos || { z: 1 }).z * 100);
    const has = !!state.img;
    $('thumb').hidden = !has; if (has) $('thumb').src = state.imgUrl; else $('thumb').removeAttribute('src');
    drop.classList.toggle('has', has);
    $('dropX').hidden = !has;
    $('dropTxt').innerHTML = has ? '換一張' : '<svg class="up-ic" viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="選圖片"><path d="M12 15V4"/><path d="m7 9 5-5 5 5"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg><small>可選取和拖曳多張圖，或直接貼上（⌘V）</small>';
    drawSwatches();
    drawTabs();
  }

  // 上傳：點選、拖曳、貼上；一次多張 → 第一張放目前這格，其他自動新增分頁
  const drop = $('drop');
  $('file').onchange = (e) => { loadFiles([...e.target.files]); e.target.value = ''; };
  // 12-09 使用者要：右上角 X 刪除目前這張圖（按鈕在 label 裡，要擋掉預設才不會跳出選檔）；底色保留使用者選的，只清掉從圖抓的候選色
  $('dropX').addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    state.img = null; state.imgUrl = null; state.blob = null; state.colors = []; state.bgPos = { z: 1, x: 0, y: 0 };
    syncUI(); render();
  });
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); loadFiles([...e.dataTransfer.files]); });
  window.addEventListener('paste', (e) => {
    if (window.SVTKK.active) return;   // TKK 頁的貼上由 tkk.js 處理
    const fs = [...(e.clipboardData?.items || [])].filter((x) => x.type.startsWith('image/')).map((x) => x.getAsFile());
    if (!fs.length) return;
    e.preventDefault();
    if (state.mode === 'tree') addCovers(fs); else loadFiles(fs.slice(0, 1));
  });

  async function loadFiles(files) {
    files = files.filter((f) => f && f.type.startsWith('image/'));
    for (let i = 0; i < files.length; i++) {
      let target = state;
      if (i > 0) { target = newItem(state); target.mode = state.mode; items.push(target); }
      await loadInto(target, files[i]);
    }
    syncUI(); await refreshAll();
  }
  function loadInto(item, file) {
    return new Promise((ok) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        item.img = img; item.imgUrl = url; item.blob = file; item.bgPos = { z: 1, x: 0, y: 0 };
        item.colors = extractColors(img, SHOP.is(item.mode));
        item.bg = item.colors[0];
        ok();
      };
      img.onerror = () => { alert('有檔案打不開，請換 JPG 或 PNG 圖片'); ok(); };
      img.src = url;
    });
  }

  /* ───────── 分頁（多張圖） ───────── */
  let dragFrom = -1;
  function drawTabs() {
    const el = $('tabs'); el.innerHTML = '';
    items.forEach((it, i) => {
      const t = document.createElement('div');
      t.className = 'tab' + (it === state ? ' on' : '') + (it.why ? ' bad' : '');
      const b = document.createElement('button');
      b.type = 'button'; b.title = it.why || '';
      let mini = it.thumb;
      if (!mini) { mini = document.createElement('canvas'); mini.width = 160; mini.height = 77; }
      const name = document.createElement('span');
      name.textContent = `第 ${i + 1} 張`;
      b.append(mini, name);
      b.onclick = () => { state = it; syncUI(); render(); };
      t.appendChild(b);
      if (items.length > 1) {
        const x = document.createElement('button');
        x.type = 'button'; x.className = 'x'; x.title = '刪掉這張'; x.setAttribute('aria-label', '刪掉這張');
        x.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
        x.onclick = () => {
          if (!confirm(`確定刪掉第 ${i + 1} 張？`)) return;
          items.splice(i, 1);
          if (state === it) state = items[Math.min(i, items.length - 1)];
          syncUI(); render();
        };
        t.appendChild(x);
      }
      // 拖曳換順序（2 張以上才能拖）
      if (items.length > 1) {
        t.draggable = true;
        t.ondragstart = (e) => { dragFrom = i; t.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); };
        t.ondragend = () => { dragFrom = -1; el.querySelectorAll('.tab').forEach((x) => x.classList.remove('dragging', 'drop-l', 'drop-r')); };
        t.ondragover = (e) => {
          if (dragFrom < 0) return;
          e.preventDefault();
          const r = t.getBoundingClientRect(), left = e.clientX < r.left + r.width / 2;
          t.classList.toggle('drop-l', left); t.classList.toggle('drop-r', !left);
        };
        t.ondragleave = () => t.classList.remove('drop-l', 'drop-r');
        t.ondrop = (e) => {
          e.preventDefault();
          if (dragFrom < 0) return;
          const r = t.getBoundingClientRect();
          let to = e.clientX < r.left + r.width / 2 ? i : i + 1;
          const [moved] = items.splice(dragFrom, 1);
          if (dragFrom < to) to--;
          items.splice(to, 0, moved);
          dragFrom = -1; syncUI(); render();
        };
      }
      el.appendChild(t);
    });
    const add = document.createElement('button');
    add.type = 'button'; add.className = 'tab-add'; add.innerHTML = '<b>＋</b><span>新增一張</span>';
    add.onclick = () => { const it = newItem(state); it.mode = state.mode; items.push(it); state = it; syncUI(); render(); };
    el.appendChild(add);
  }

  // 一般歌單和小樹共用的調色盤：cfg＝{ el, msg, colors, get, set, defaultChip }
  //   defaultChip（小樹才有）：最前面多一顆「原本」＝Figma 預設藍色，get() 回傳 null 代表選它
  function swatchCfg() {
    if (state.mode === 'tree') return {
      el: $('treeSwatches'), msg: $('treeColorMsg'), colors: state.treeColors,
      get: () => state.treeColor, set: (c) => (state.treeColor = c),
      defaultChip: `linear-gradient(0deg, ${window.SV_TREE.gradient.bottom}, ${window.SV_TREE.gradient.top})`,
      pickerStart: { type: 'linear', dir: 'bt', stops: [window.SV_TREE.gradient.bottom, window.SV_TREE.gradient.top] },
      opaque: true,   // 底色不給調透明度（使用者 2026-12-08 指定）
    };
    if (SHOP.is(state.mode)) {   // 電商：沒選色時＝Figma 原本的色；「原本」那顆色圈不顯示（使用者 2026-12-09 要拿掉）
      const d = SHOP.defaultBg(state.mode);
      return { el: $('swatches'), msg: $('colorMsg'), colors: state.colors, get: () => (state.bg === d ? null : state.bg), set: (c) => (state.bg = c ?? d),
        nullIsDefault: true, pickerStart: d, opaque: true };
    }
    return { el: $('swatches'), msg: $('colorMsg'), colors: state.colors, get: () => state.bg, set: (c) => (state.bg = c), opaque: true };
  }
  // 電商 CB＋霸方：黃色框框的顏色
  function pillTextCfg() {
    return {
      el: $('pillTextSwatches'), msg: $('pillTextColorMsg'), colors: ['#FFFFFF'], noRecommend: true,
      get: () => state.pillTextColor ?? null, set: (c) => (state.pillTextColor = c),
      defaultChip: '#1A1A1A', defaultTitle: '預設的黑色', pickerStart: '#000000',
    };
  }
  function pillCfg() {
    return {
      el: $('pillSwatches'), msg: $('pillColorMsg'), colors: state.colors,
      get: () => state.pillColor ?? null, set: (c) => (state.pillColor = c),
      defaultChip: SH.cb.pillColor, defaultTitle: '預設的黃色', pickerStart: SH.cb.pillColor,
    };
  }
  // Box 膠囊顏色：原本綠色＋封面抓出的候選色＋調色盤
  function boxCfg(p = '') {   // p＝'s'：電商 Feature 那一組
    return {
      el: $(p ? 'sBoxSwatches' : 'boxSwatches'), msg: $(p ? 'sBoxColorMsg' : 'boxColorMsg'), colors: state.colors,
      get: () => state.boxColor ?? null, set: (c) => (state.boxColor = c),
      defaultChip: C.boxColor, defaultTitle: '預設的綠色', pickerStart: C.boxColor,
    };
  }
  // Box 文字顏色：原本白色＋黑色＋調色盤
  function boxTextCfg(p = '') {
    return {
      el: $(p ? 'sBoxTextSwatches' : 'boxTextSwatches'), msg: $(p ? 'sBoxTextColorMsg' : 'boxTextColorMsg'), colors: ['#000000'], noRecommend: true,
      get: () => state.boxTextColor ?? null, set: (c) => (state.boxTextColor = c),
      defaultChip: '#FFFFFF', defaultTitle: '預設的白色', pickerStart: '#FFFFFF',
    };
  }
  function drawSwatches() {
    paintSwatches(swatchCfg());
    if (state.mode === 'cover' || state.mode === 'full') { paintSwatches(boxCfg()); paintSwatches(boxTextCfg()); }
    if (state.mode === 'sFeat') { paintSwatches(boxCfg('s')); paintSwatches(boxTextCfg('s')); }
    if (state.mode === 'sCB') { paintSwatches(pillCfg()); paintSwatches(pillTextCfg()); }
    syncBoxColor();
  }
  function paintSwatches(cfg) {
    const el = cfg.el; el.innerHTML = '';
    const all = () => el.querySelectorAll('button, .picker');
    const select = (node) => all().forEach((x) => x.classList.toggle('on', x === node));
    const cur = cfg.get();
    let matched = false;
    if (cfg.defaultChip) {
      const b = document.createElement('button');
      b.type = 'button'; b.style.background = cfg.defaultChip; b.title = cfg.defaultTitle || '預設的藍色'; b.dataset.tag = '預設';   // 使用者 12-09 從「原本」改「預設」
      if (cur === null) { b.classList.add('on'); matched = true; }
      b.onclick = () => { select(b); cfg.set(null); colorWarn(cfg); render(); };
      el.appendChild(b);
    }
    cfg.colors.slice(0, C.suggestColors).forEach((c, i) => {   // 舊暫存／舊製作檔可能存了 6 個，畫的時候也只取前幾個
      const b = document.createElement('button');
      b.type = 'button'; b.style.background = c; b.title = c;
      if (i === 0 && !cfg.noRecommend) b.dataset.tag = '推薦';
      if (c === cur) { b.classList.add('on'); matched = true; }
      b.onclick = () => { select(b); cfg.set(c); colorWarn(cfg); render(); };
      el.appendChild(b);
    });
    // 調色盤：自己挑色（選色工具在 colorpicker.js：單色／漸層、透明度、滴管）
    const lab = document.createElement('button');
    lab.type = 'button'; lab.className = 'picker'; lab.title = '自己調色（單色或漸層）';
    lab.appendChild(document.createElement('span'));
    lab.onclick = () => SVColor.open(lab, cfg.get(), cfg.pickerStart || '#4A63F6', (c) => { select(lab); cfg.set(c); render(); }, { opaque: cfg.opaque, solidOnly: state.mode === 'sEntry' || state.mode === 'sCB' });   // 電商入口、CB＋霸方不給漸層（使用者 12-09）
    if (!matched && !(cfg.nullIsDefault && cur === null)) lab.classList.add('on');   // 還是原本的色＝不圈任何一顆
    el.appendChild(lab);
    colorWarn(cfg);
  }
  // 顏色太亮的提醒已拿掉（使用者 2026-12-08 指定不寫）；只負責把提示欄清空
  function colorWarn(cfg = swatchCfg()) {
    cfg.msg.textContent = ''; cfg.msg.className = 'msg';
  }

  /* ───────── 自動抓色 ───────── */
  function extractColors(img, shop) {
    const n = 64, cv = document.createElement('canvas');
    cv.width = n; cv.height = n;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, n, n);
    const px = ctx.getImageData(0, 0, n, n).data;
    const buckets = new Map();
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const [h, s, l] = rgb2hsl(r, g, b);
      // 有顏色的像素權重高一點，太黑太白的低一點
      const w = 0.25 + s * (1 - Math.abs(l - 0.5) * 1.6);
      const key = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4);
      const o = buckets.get(key) || { r: 0, g: 0, b: 0, w: 0 };
      o.r += r * w; o.g += g * w; o.b += b * w; o.w += w;
      buckets.set(key, o);
    }
    const list = [...buckets.values()].map((o) => ({ r: o.r / o.w, g: o.g / o.w, b: o.b / o.w, w: o.w })).sort((a, b) => b.w - a.w);
    const picked = [];
    for (const c of list) {
      const adj = readable(c.r, c.g, c.b, shop);
      if (picked.every((p) => dist(p, adj) > 38)) picked.push(adj);
      if (picked.length >= C.suggestColors) break;
    }
    return picked.map((c) => hex(c.r, c.g, c.b));
  }
  // 調成白字看得清楚的底色：限制亮度、彩度
  function readable(r, g, b, shop) {   // shop：電商可以亮一點（範圍在 templates.js 的 SV_SHOP）
    let [h, s, l] = rgb2hsl(r, g, b);
    l = Math.min(Math.max(l, shop ? SH.bgMinLightness : 0.16), shop ? SH.bgMaxLightness : C.bgMaxLightness);
    s = Math.min(s, shop ? SH.bgMaxSaturation : C.bgMaxSaturation);
    const [R, G, B] = hsl2rgb(h, s, l);
    return { r: R, g: G, b: B };
  }
  const dist = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, s, l];
  }
  function hsl2rgb(h, s, l) {
    if (s === 0) return [l * 255, l * 255, l * 255];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  }

  /* ───────── 文字工具 ───────── */
  const mctx = document.createElement('canvas').getContext('2d');
  const font = (w, size) => `${w} ${size}px ${FONT}`;
  function measure(text, f) { mctx.font = f; return mctx.measureText(text).width; }
  /* 全形標點的空白（使用者 12-09 要調；Figma 用 Proportional alternate widths，這裡用簡單版：只處理行頭／行尾）
     hang(字串, 字型, 'L'＝靠左對齊時看第一個字｜'R'＝靠右對齊時看最後一個字) → 回傳那段空白有多寬，畫的時候往外推掉 */
  const OPEN_P = '（「『【〈《〔｛〖“‘', CLOSE_P = '）」』】〉》〕｝〗”’、。，．：；！？';
  function hang(text, f, side) {
    const cs = [...text], c = side === 'L' ? cs[0] : cs[cs.length - 1];
    if (!c || !(side === 'L' ? OPEN_P : CLOSE_P).includes(c)) return 0;
    mctx.font = f; mctx.textAlign = 'left'; const m = mctx.measureText(c);
    return Math.max(0, side === 'L' ? -m.actualBoundingBoxLeft : m.width - m.actualBoundingBoxRight);
  }
  function metrics(f, size) {
    mctx.font = f;
    const m = mctx.measureText('國Ag');
    return { asc: m.fontBoundingBoxAscent ?? size * 1.16, desc: m.fontBoundingBoxDescent ?? size * 0.288 };
  }
  // 照 CSS 的方式：字的上下高度在行高裡置中
  function baselineIn(lineTop, lh, f, size) {
    const { asc, desc } = metrics(f, size);
    return lineTop + (lh - (asc + desc)) / 2 + asc;
  }

  // 斷行：中文一字一字、英文整個單字；使用者按 Enter 的換行一定保留
  const CJK = '⺀-鿿豈-﫿＀-￯　-〿';
  const TOKEN = new RegExp(`[${CJK}]|[^\\s${CJK}]+|\\s+`, 'g');
  const NO_START = /^[，。、！？：；）」』》〉,.!?:;)\]]/;
  function wrap(text, f, maxW) {
    const out = [];
    for (const para of text.split('\n')) {
      const tokens = para.match(TOKEN) || [''];
      let line = '';
      for (const t of tokens) {
        const test = line + t;
        if (measure(test.trimEnd(), f) <= maxW || !line.trim() || NO_START.test(t)) line = test;
        else { out.push(line.trimEnd()); line = t.trimStart(); }
      }
      out.push(line.trimEnd());
    }
    return out;
  }
  // 選字級：H1 放不下 → H2 → H3；都放不下回傳 null
  function fitTitle(text, steps, maxW) {
    const manual = text.includes('\n');
    for (const st of steps) {
      if (st.maxLines === 1 && manual) continue;
      const f = font(700, st.size);
      const lines = wrap(text, f, maxW);
      if (lines.length <= st.maxLines && lines.every((l) => measure(l, f) <= maxW)) return { step: st, lines };
    }
    return null;
  }
  // 「必須一行」：每一級先擠字距（最多到 oneLineMinTracking），還不夠才換下一級；都不行回傳 null
  function tightWidth(text, f, tr) { const cs = [...text]; return cs.reduce((s, ch) => s + measure(ch, f), 0) + tr * (cs.length - 1); }
  function fitOneLine(text, steps, maxW) {
    const n = [...text].length;
    for (const st of steps) {
      const f = font(700, st.size);
      if (measure(text, f) <= maxW) return { step: st, lines: [text], tr: 0 };
      if (n < 2) continue;
      const tr = (maxW - tightWidth(text, f, 0)) / (n - 1);   // 剛好塞進去需要的字距（負數）
      if (tr >= st.size * C.oneLineMinTracking) return { step: st, lines: [text], tr: Math.min(tr, -0.01) };
    }
    return null;
  }
  // 有字距的字（標籤、膠囊）一個字一個字畫；寬度含最後一個字的字距（跟 CSS 一樣）
  function trackedWidth(text, f, tr) { return [...text].reduce((s, ch) => s + measure(ch, f) + tr, 0); }
  function drawTracked(ctx, text, x, y, f, tr) {
    ctx.font = f;
    for (const ch of text) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + tr; }
  }

  /* ───────── 畫圖 ───────── */
  const BLUR_OK = (() => { const t = document.createElement('canvas').getContext('2d'); t.filter = 'blur(2px)'; return t.filter === 'blur(2px)'; })();

  function drawBackground(ctx, S) {
    const { width: W, height: H } = S;
    const pad = Math.ceil(S.blur * 3);
    const off = document.createElement('canvas');
    off.width = W + pad * 2; off.height = H + pad * 2;
    const o = off.getContext('2d');
    o.fillStyle = SVColor.fill(o, state.bg, 0, 0, off.width, off.height); o.fillRect(0, 0, off.width, off.height);
    if (S.darken) { o.fillStyle = `rgba(0,0,0,${S.darken})`; o.fillRect(0, 0, off.width, off.height); }   // 電商 Feature：底色上蓋一層黑
    if (state.img) {
      // 封面放大鋪滿（含模糊用的外圍），30% 透明
      o.globalAlpha = C.bgImageOpacity;
      TREE.panDraw(o, state.img, 0, 0, off.width, off.height, state.bgPos);   // 12-09 可縮放＋移動
      o.globalAlpha = 1;
    }
    // 1. 先畫清楚的版本（左邊會看到這層）
    ctx.drawImage(off, -pad, -pad);

    // 2. 做一張全糊的版本
    const bl = document.createElement('canvas');
    bl.width = W; bl.height = H;
    const b = bl.getContext('2d');
    if (BLUR_OK) {
      b.filter = `blur(${S.blur}px)`;
      b.drawImage(off, -pad, -pad);
      b.filter = 'none';
    } else {
      // 舊瀏覽器：縮小再放大，近似模糊
      const k = Math.max(4, S.blur / 2), sm = document.createElement('canvas');
      sm.width = Math.ceil(off.width / k); sm.height = Math.ceil(off.height / k);
      const s = sm.getContext('2d'); s.imageSmoothingQuality = 'high';
      s.drawImage(off, 0, 0, sm.width, sm.height);
      b.imageSmoothingQuality = 'high';
      b.drawImage(sm, -pad, -pad, off.width, off.height);
    }

    // 3. 糊的版本用左→右漸層遮罩疊上去：左邊不糊、右邊最糊
    // 滑桿往右拉 → 漸層整段往左移，糊的範圍變多
    const shift = state.blurShift * C.blurShiftMax;
    const [from, to] = S.blurGradient.map((v) => v - shift);
    const g = b.createLinearGradient(from * W, 0, to * W, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,1)');
    b.globalCompositeOperation = 'destination-in';
    b.fillStyle = g; b.fillRect(0, 0, W, H);
    ctx.drawImage(bl, 0, 0);
  }
  // 像 CSS object-fit: cover 一樣裁切置中
  function coverDraw(ctx, img, x, y, w, h) {
    const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;   // canvas 沒有 naturalWidth
    const s = Math.max(w / nw, h / nh);
    const sw = w / s, sh = h / s;
    ctx.drawImage(img, (nw - sw) / 2, (nh - sh) / 2, sw, sh, x, y, w, h);
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

  function drawLabel(ctx, S) {
    const L = S.label;
    ctx.save();
    ctx.fillStyle = C.labelStyles[state.labelStyle];
    ctx.fill(new Path2D(L.path));
    const f = font(500, L.size);
    const t = [...state.label], half = Math.ceil(t.length / 2);
    const rows = [t.slice(0, half).join(''), t.slice(half).join('')];
    ctx.fillStyle = '#FFF';
    ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 8; ctx.shadowOffsetX = 0.8; ctx.shadowOffsetY = 0.8;
    const top = L.textCenterY - (L.lineHeight * rows.length) / 2;
    rows.forEach((row, i) => {
      const w = trackedWidth(row, f, L.tracking);
      drawTracked(ctx, row, L.textCenterX - w / 2, baselineIn(top + i * L.lineHeight, L.lineHeight, f, L.size), f, L.tracking);
    });
    ctx.restore();
  }

  function renderSize(key) {
    const S = C.sizes[key];
    const cv = $('cv-' + key), ctx = cv.getContext('2d');
    const { width: W, height: H } = S;
    ctx.clearRect(0, 0, W, H);
    const res = { blocked: false, msgs: {} };

    if (state.mode === 'full') {
      ctx.fillStyle = '#E5E5EA'; ctx.fillRect(0, 0, W, H);
      if (state.img) coverDraw(ctx, state.img, 0, 0, W, H);
      else placeholder(ctx, 0, 0, W, H, '滿版圖');
      drawLabel(ctx, S);
      res.blocked = !state.img;
      return res;
    }

    drawBackground(ctx, S);

    // 整排位置（文字區＋封面，置中）
    const rowW = S.textWidth + S.gapTextCover + S.cover.size;
    const rowLeft = (W - rowW) / 2 + S.rowOffsetX;
    const textRight = rowLeft + S.textWidth;
    const coverX = textRight + S.gapTextCover, coverY = (H - S.cover.size) / 2;

    // 封面＋陰影
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.2)'; ctx.shadowBlur = 25; ctx.shadowOffsetX = 5; ctx.shadowOffsetY = -5;
    roundRect(ctx, coverX, coverY, S.cover.size, S.cover.size, S.cover.radius);
    ctx.fillStyle = SVColor.fill(ctx, state.bg, coverX, coverY, S.cover.size, S.cover.size); ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, coverX, coverY, S.cover.size, S.cover.size, S.cover.radius); ctx.clip();
    if (state.img) coverDraw(ctx, state.img, coverX, coverY, S.cover.size, S.cover.size);
    else placeholder(ctx, coverX, coverY, S.cover.size, S.cover.size, '封面');
    ctx.restore();

    // 文字
    const box = state.box.trim();
    const demo = !state.img && C.sample;   // 還沒上傳封面：空的 Title／音樂人先顯示範例字（只在預覽，反正還不能下載）
    const title = state.title.replace(/\r/g, '').trim() || (demo ? C.sample.title : '');
    const status = state.status.trim();
    const subtitle = state.subtitle.trim() || (demo ? C.sample.subtitle : '');

    const oneLine = state.oneLine && title && !title.includes('\n');
    let fit = title ? (oneLine ? fitOneLine(title, S.title, S.textWidth) : fitTitle(title, S.title, S.textWidth)) : null;
    if (oneLine && !fit) {
      res.blocked = true;
      res.msgs.title = '擠到最緊也放不下一行，請刪減字數';
      const last = S.title[S.title.length - 1];
      fit = { step: last, lines: [title], tr: last.size * C.oneLineMinTracking };
    }
    if (title && !fit) {
      res.blocked = true;
      res.msgs.title = title.includes('\n') ? '字太多放不下，請刪減字數' : '字數過多，請微調或換行';   // 還沒換行的，提示可以換行
      const last = S.title[S.title.length - 1];
      fit = { step: last, lines: wrap(title, font(700, last.size), S.textWidth).slice(0, last.maxLines) };
    }
    if (!title) res.blocked = true;
    res.step = fit?.step.name;
    res.tr = fit?.tr || 0;
    // 自動換行後最後一行只剩 1～2 個字 → 提醒可以改成一行或自己換行
    res.orphan = !!(fit && !oneLine && !title.includes('\n') && fit.lines.length > 1 && [...fit.lines[fit.lines.length - 1]].length <= 2);

    const items = [];
    if (box) {
      const B = S.box, f = font(500, B.size);
      items.push({ h: B.height, draw: (y) => {
        const w = trackedWidth(box, f, B.tracking) + B.padX * 2;
        roundRect(ctx, textRight - w, y, w, B.height, B.height / 2);
        ctx.fillStyle = SVColor.fill(ctx, state.boxColor || C.boxColor, textRight - w, y, w, B.height); ctx.fill();
        ctx.fillStyle = SVColor.fill(ctx, state.boxTextColor || '#FFF', textRight - w + B.padX, y, w - B.padX * 2, B.height);
        drawTracked(ctx, box, textRight - w + B.padX, baselineIn(y, B.height, f, B.size) + (B.nudgeY || 0), f, B.tracking);
      } });
    }
    if (fit) {
      const st = fit.step, f = font(700, st.size);
      items.push({ h: st.lineHeight * fit.lines.length, draw: (y) => {
        ctx.font = f; ctx.fillStyle = '#FFF';
        if (fit.tr) {   // 擠緊字距：一個字一個字往左排（靠右對齊）
          const l = fit.lines[0], by = baselineIn(y, st.lineHeight, f, st.size);
          drawTracked(ctx, l, textRight - tightWidth(l, f, fit.tr) + hang(l, f, 'R'), by, f, fit.tr);
        } else {
          ctx.textAlign = 'right';
          fit.lines.forEach((l, i) => ctx.fillText(l, textRight + hang(l, f, 'R'), baselineIn(y + i * st.lineHeight, st.lineHeight, f, st.size)));
          ctx.textAlign = 'left';
        }
      } });
    }
    for (const [key2, val, T] of [['status', status, S.status], ['subtitle', subtitle, S.subtitle]]) {
      if (!val) continue;
      const f = font(T.weight, T.size);
      if (measure(val, f) > S.textWidth) { res.blocked = true; res.msgs[key2] = '太長了，請刪減字數'; }
      items.push({ h: T.lineHeight, draw: (y) => {
        ctx.save();
        ctx.beginPath(); ctx.rect(textRight - S.textWidth, y - 20, S.textWidth, T.lineHeight + 40); ctx.clip();
        ctx.font = f; ctx.fillStyle = '#FFF'; ctx.textAlign = 'right';
        ctx.fillText(val, textRight + hang(val, f, 'R'), baselineIn(y, T.lineHeight, f, T.size));
        ctx.restore();
      } });
    }
    const totalH = items.reduce((s, it) => s + it.h, 0) + S.textGap * Math.max(0, items.length - 1);
    let y = H / 2 - totalH / 2;
    for (const it of items) { it.draw(y); y += it.h + S.textGap; }

    drawLabel(ctx, S);
    if (!state.img) res.blocked = true;
    return res;
  }

  function placeholder(ctx, x, y, w, h, text) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x, y, w, h);   // 還沒上傳時的空封面：疊 30% 白
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = font(500, Math.round(Math.min(w, h) / 10));
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2);
    ctx.restore();
  }

  // 給 shop.js（電商）用的共用工具
  const H = {
    font, measure, hang, wrap, baselineIn, trackedWidth, drawTracked, roundRect, coverDraw, placeholder,
    panDraw: TREE.panDraw, fill: (...a) => SVColor.fill(...a),
    drawBackground: (ctx, S) => drawBackground(ctx, S), drawLabel: (ctx, key) => drawLabel(ctx, C.sizes[key]),
  };

  /* ───────── 重畫＋提示 ───────── */
  // 畫目前這張（或指定的那張），回傳能不能下載＋原因
  async function draw(item) {
    if (item.mode === 'tree') {
      // 小樹缺封面／底圖也不在這裡提示，點出圖／下載時才擋（使用者 2026-12-09，見 needFix）
      const reason = await TREE.draw(item, { web: $('cv-web'), app: $('cv-app'), cover: $('cv-cover') });
      item.why = '';
      item.blocked = { web: !!reason, app: !!reason };
      thumbOf(item);
      return { web: { msgs: {} }, app: { msgs: {} } };
    }
    if (SHOP.is(item.mode)) {   // 電商（畫法在 shop.js）
      const prev = state; state = item;
      const texts = [SH.label, item.box, item.title, item.subtitle, item.detail, item.artist, item.body, ...Object.values(SH.sample).flatMap(Object.values)].join('');
      try { await Promise.all([400, 500, 700, 800].map((w) => document.fonts.load(font(w, 100), texts))); } catch (e) { /* 字型載不到就用系統字 */ }
      state = item;
      const r = SHOP.draw(item, H);
      item.blocked = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.blocked]));
      item.why = item.img && Object.values(r).some((v) => Object.keys(v.msgs).length) ? '有欄位字太多，改好才能下載' : '';
      thumbOf(item);
      state = prev;
      return r;
    }
    const prev = state; state = item;
    const texts = [item.label, item.box, item.title, item.status, item.subtitle].join('') || '國';
    try {
      await Promise.all([document.fonts.load(font(700, 100), texts), document.fonts.load(font(500, 100), texts)]);
    } catch (e) { /* 字型載不到就用系統字 */ }
    state = item;
    const r = { web: renderSize('web'), app: renderSize('app') };
    item.blocked = { web: r.web.blocked, app: r.app.blocked };
    let why = '';
    // 沒傳圖、Title 沒填都不在這裡提示（使用者 2026-12-09：平常不顯示，點出圖／下載時才擋，見 needFix）
    if (item.img && (r.web.blocked || r.app.blocked)) why = '有欄位字太多，改好才能下載';
    item.why = why;
    thumbOf(item);
    state = prev;
    return r;
  }
  // 分頁上的小縮圖（拿剛畫好的網頁版縮小）
  function thumbOf(item) {
    if (!item.thumb) { item.thumb = document.createElement('canvas'); item.thumb.width = 160; item.thumb.height = 77; }
    const tctx = item.thumb.getContext('2d');
    tctx.clearRect(0, 0, 160, 77); coverDraw(tctx, $('cv-' + sizesOf(item)[0]), 0, 0, 160, 77);   // 比例不同的（CB）裁中間
  }

  let pending = 0;
  async function render() {
    const my = ++pending;
    const item = state;
    const r = await draw(item);
    if (my !== pending || item !== state) return;

    if (state.mode === 'cover') {
      setMsg('title', r.web.msgs.title || r.app.msgs.title, true) ||
        setMsg('title', stepHint(r.web, r.app), false);
      setMsg('status', r.web.msgs.status || r.app.msgs.status, true);
      setMsg('subtitle', r.web.msgs.subtitle || r.app.msgs.subtitle, true);
    }
    if (SHOP.is(state.mode)) {
      const all = Object.values(r);
      ['sTitle', 'sSub', 'sDetail', 'sArtist', 'sBody'].forEach((id) => setMsg(id, all.map((x) => x.msgs[id]).find(Boolean), true));
    }
    $('drop').classList.toggle('bad', !!state.needImg && !state.img && state.mode !== 'tree');   // 點過出圖才亮紅框，傳了圖就消失
    $('treeDrop').classList.toggle('bad', !!state.needCovers && state.mode === 'tree' && state.covers.length < TREE.T.minCovers);
    $('treeBgDrop').classList.toggle('bad', !!state.needBg && state.mode === 'tree' && !state.treeBg);
    $('blockMsg').textContent = state.why;
    $('blockMsg').className = 'msg err';
    document.querySelectorAll('[data-dl]').forEach((b) => (b.disabled = !!state.why));
    scheduleSave();
    // 更新分頁縮圖與紅點
    const tabs = $('tabs').querySelectorAll('.tab');
    items.forEach((it, i) => {
      const t = tabs[i]; if (!t) return;
      t.classList.toggle('bad', !!it.why);
      const old = t.querySelector('canvas');
      if (it.thumb && old !== it.thumb) old.replaceWith(it.thumb);
    });
  }
  // 多張上傳後，每張先畫一次（產生縮圖、檢查有沒有問題），最後回到目前這張
  async function refreshAll() {
    for (const it of items) if (it !== state) await draw(it);
    drawTabs(); await render();
  }
  function stepHint(rw, ra) {
    const w = rw.step, a = ra.step;
    if (!w || !a) return '';
    const one = state.oneLine && !state.title.trim().includes('\n');
    if (one) {
      if (w !== 'H1' || a !== 'H1') return '已維持一行：字距擠緊後還是太長，所以縮小了字級';
      if (rw.tr || ra.tr) return '已維持一行：字距擠緊了一點';
      return '';
    }
    if (rw.orphan || ra.orphan) return '最後一行只剩 1～2 個字：可以勾「必須一行」，或自己按 Enter 換行';
    if (w === 'H1' && a === 'H1') return '';   // 換行提示已固定寫在 Title 旁邊
    return '字比較多，已自動縮小字級';
  }
  function setMsg(id, text, isErr) {
    const el = $(id + 'Msg');
    el.textContent = text || '';
    el.className = 'msg' + (text && isErr ? ' err' : '');
    el.parentElement.classList.toggle('bad', !!(text && isErr));
    return !!text;
  }

  /* ───────── 下載 ───────── */
  const ymd = () => { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
  const safe = (t) => t.replace(/[\\/:*?"<>|\n]/g, '').trim();
  function baseName(item) {
    if (item.mode === 'tree') return `小樹歌單_Part${item.part}`;
    if (SHOP.is(item.mode)) return `${{ sEntry: '入口', sCB: 'CB霸方', sFeat: 'Feature' }[item.mode]}_${safe(item.title.split('\n')[0]) || '電商'}`;
    return safe(item.mode === 'full' ? item.label : item.title.split('\n')[0]) || 'feature';
  }
  const sizesOf = (item) => (item.mode === 'tree' ? TREE.KEYS : SHOP.is(item.mode) ? SHOP.SIZES[item.mode] : ['web', 'app']);   // 這張要出哪幾個尺寸
  const sizeName = (k) => SHOP.FILE[k] || k;   // 檔名後綴（電商的 eweb → web、big → 大霸方）
  // 把某一張的每個尺寸變成 zip 裡的檔案（呼叫前要先 draw 過那張）
  async function pngFiles(item, prefix) {
    const out = [];
    for (const k of sizesOf(item)) out.push({ name: `${prefix}${baseName(item)}_${sizeName(k)}.png`, data: new Uint8Array(await (await toBlob(k)).arrayBuffer()) });
    return out;
  }
  const toBlob = (key) => new Promise((ok) => $('cv-' + key).toBlob(ok, 'image/png'));
  function save(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  // 點出圖／下載時才檢查：①一般歌單／滿版沒傳圖 → 圖片區紅框 ②一般歌單沒填 Title → Title 欄紅框＋「必填」
  //   有問題就跳到那張、不下載（使用者 2026-12-09 指定）
  async function needFix(list) {
    //   圖和 Title 都缺 → 兩個一起標
    //   小樹：封面不足 7 張 → 選封面區紅框；沒底圖 → 換底圖區紅框（缺幾個標幾個）
    const lackImg = (x) => x.mode !== 'tree' && !x.img;
    const lackTitle = (x) => (x.mode === 'cover' || SHOP.is(x.mode)) && !x.title.trim();
    const lackArtist = (x) => x.mode === 'sCB' && !x.artist.trim();   // 電商霸方的第一行
    const lackCovers = (x) => x.mode === 'tree' && x.covers.length < TREE.T.minCovers;
    const lackBg = (x) => x.mode === 'tree' && !x.treeBg;
    const it = list.find((x) => lackImg(x) || lackTitle(x) || lackArtist(x) || lackCovers(x) || lackBg(x));
    if (!it) return false;
    const img = lackImg(it), title = lackTitle(it), artist = lackArtist(it), shop = SHOP.is(it.mode);
    if (img) it.needImg = true;
    if (lackCovers(it)) it.needCovers = true;
    if (lackBg(it)) it.needBg = true;
    if (state !== it) { state = it; syncUI(); drawTabs(); }
    await render();
    if (title) setMsg(shop ? 'sTitle' : 'title', '必填', true);
    if (artist) setMsg('sArtist', '必填', true);
    if (it.mode === 'tree') $(lackCovers(it) ? 'treeDrop' : 'treeBgDrop').scrollIntoView({ block: 'center', behavior: 'smooth' });
    else if (img) $('drop').scrollIntoView({ block: 'center', behavior: 'smooth' });
    else $(shop ? (title ? 'sTitle' : 'sArtist') : 'title').focus();
    return true;
  }
  // 下載目前這張的單一尺寸
  document.querySelectorAll('[data-dl]').forEach((b) => (b.onclick = async () => {
    if (await needFix([state])) return;
    await draw(state); save(await toBlob(b.dataset.dl), `${baseName(state)}_${sizeName(b.dataset.dl)}.png`);
  }));

  // 簡易 zip（不壓縮；PNG 本來就壓過了）
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function makeZip(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034B50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); // UTF-8 檔名
      h.setUint32(14, crc, true); h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, name.length, true);
      parts.push(h, name, f.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014B50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true); c.setUint16(28, name.length, true);
      c.setUint32(42, offset, true);
      central.push(c, name);
      offset += 30 + name.length + size;
    }
    const cSize = central.reduce((s, x) => s + x.byteLength, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054B50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cSize, true); e.setUint32(16, offset, true);
    return new Blob([...parts, ...central, e], { type: 'application/zip' });
  }
  // 匯入舊檔也吃 zip：從「出圖＋存檔」那包裡找出製作檔（電腦重新壓過的 zip 也讀得到）
  async function textFromZip(file, ext) {
    const u8 = new Uint8Array(await file.arrayBuffer()), dv = new DataView(u8.buffer), dec = new TextDecoder();
    let e = u8.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054B50) e--;
    if (e < 0) return null;
    let p = dv.getUint32(e + 16, true);
    for (let i = 0, n = dv.getUint16(e + 10, true); i < n; i++) {
      const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
      if (!name.toLowerCase().endsWith(ext) || name.includes('__MACOSX')) continue;
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = u8.subarray(start, start + size);
      if (method === 0) return dec.decode(raw);
      if (method === 8) return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    return null;
  }

  syncUI();
  render();

  /* ───────── 暫存：自動存在瀏覽器（IndexedDB）＋製作檔 ───────── */
  const KEYS = ['mode', 'label', 'labelStyle', 'bg', 'colors', 'blurShift', 'box', 'boxColor', 'boxTextColor', 'title', 'status', 'subtitle', 'part', 'oneLine', 'treeColors', 'treeColor', 'bgPos', 'treeBgPos', 'detail', 'artist', 'body', 'pillColor', 'pillTextColor'];
  const DB = { name: 'sv-feature', store: 'draft' };
  function idb(fn) {
    return new Promise((ok, no) => {
      const req = indexedDB.open(DB.name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(DB.store);
      req.onerror = () => no(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction(DB.store, 'readwrite');
        const r = fn(tx.objectStore(DB.store));
        tx.oncomplete = () => ok(r && r.result); tx.onerror = () => no(tx.error);
      };
    });
  }
  const pack = (it) => Object.fromEntries(KEYS.map((k) => [k, it[k]]));
  let saveTimer = 0, restoring = false, ready = false;   // ready：開站時先接回暫存，接完才開始存
  function scheduleSave() {
    if (restoring || !ready) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      if (restoring) return;
      try {
        // Feature 存在 'last'、電商存在 'shop'
        const one = (list, at) => ({ at: Date.now(), current: list.indexOf(at), items: list.map((it) => ({ ...pack(it), blob: it.blob || null, covers: it.covers.map((c) => c.blob), treeBg: it.treeBg ? it.treeBg.blob : null })) });
        await idb((st) => st.put(one(items, state), APP === 'shop' ? 'shop' : 'last'));   // 只存自己這個網站的
        $('saveState').textContent = '已自動暫存';
      } catch (e) { $('saveState').textContent = '此瀏覽器無自動暫存，完稿記得存檔'; }
    }, 600);
  }
  // 把存起來的資料變回分頁
  async function restore(list, current, which = site) {   // which：放進哪一站
    restoring = true;
    const out = [];
    for (const d of list) {
      const it = newItem();
      KEYS.forEach((k) => d[k] !== undefined && (it[k] = d[k]));
      if (d.blob) {
        it.blob = d.blob;
        await new Promise((ok) => {
          const url = URL.createObjectURL(d.blob), img = new Image();
          img.onload = () => { it.img = img; it.imgUrl = url; ok(); };
          img.onerror = ok; img.src = url;
        });
      }
      for (const b of d.covers || []) { const c = await toCover(b); if (c) it.covers.push(c); }
      if (d.treeBg) it.treeBg = await toCover(d.treeBg);
      out.push(it);
    }
    if (!out.length) out.push(which === 'shop' ? shopItem('sFeat') : newItem());
    lists[which] = out;
    const at = out[Math.min(Math.max(current || 0, 0), out.length - 1)];
    if (which === site) { items = out; state = at; syncUI(); await refreshAll(); } else cur[which] = at;
    restoring = false;
  }

  // 出圖＋存檔（.svbanner：圖片＋設定，可以傳給別人打開；12-09 前叫 .svfeature，舊檔照樣打得開）
  const blobToData = (b) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
  // 出圖＋存檔：一包 zip＝製作檔（.svbanner，圖片＋設定，可以傳給別人打開）＋目前每張的網頁版／App 版 PNG
  $('saveFile').onclick = async () => {
    if (window.SVTKK.active) return window.SVTKK.save({ makeZip, save }, $('saveFile'));   // TKK 頁：出 TKK 那包
    if (await needFix(items)) return;
    const btn = $('saveFile'), label = btn.innerHTML; btn.disabled = true;   // innerHTML：連圖示一起記
    try {
      const name = `${ymd()} ${site === 'shop' ? '電商' : 'Feature'} Banner`;
      const data = { app: 'sv-feature', site, version: 2, savedAt: new Date().toISOString(), current: items.indexOf(state), items: [] };
      for (const it of items) {
        const covers = [];
        for (const c of it.covers) covers.push(await blobToData(c.blob));
        data.items.push({ ...pack(it), image: it.blob ? await blobToData(it.blob) : null, covers, treeBg: it.treeBg ? await blobToData(it.treeBg.blob) : null });
      }
      const files = [{ name: `${name}.svbanner`, data: new TextEncoder().encode(JSON.stringify(data)) }];
      for (let i = 0; i < items.length; i++) {
        btn.textContent = `打包中…（${i + 1}/${items.length}）`;
        await draw(items[i]);
        if (items[i].why || (items[i].mode === 'tree' && TREE.why(items[i]))) continue;   // 還沒做好的那張只存進製作檔、不出圖
        files.push(...await pngFiles(items[i], items.length > 1 ? String(i + 1).padStart(2, '0') + '_' : ''));
      }
      save(makeZip(files), `${name}.zip`);
    } finally {
      btn.disabled = false; btn.innerHTML = label; drawTabs(); await render();
    }
  };
  $('openFile').onclick = () => $('workFile').click();
  $('workFile').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    let data;
    try {
      let txt = /\.zip$/i.test(f.name) ? (await textFromZip(f, '.svbanner')) || (await textFromZip(f, '.svfeature')) || (await textFromZip(f, '.svtree')) : await f.text();
      data = JSON.parse(txt);
    } catch (err) { data = null; }
    // 舊的小樹製作檔（.svtree）→ 變成一個小樹分頁
    if (data && data.app === 'sv-tree') data = { app: 'sv-feature', current: 0, items: [{ mode: 'tree', part: data.part, labelStyle: data.labelStyle, covers: data.covers }] };
    const isShopFile = data && data.app === 'sv-feature' && (data.site === 'shop' || (data.items || []).some((d) => SHOP.is(d.mode)));
    if (data && (data.app === 'sv-tkk' ? APP === 'shop' : isShopFile ? APP !== 'shop' : APP === 'shop')) { alert(isShopFile ? '這是電商的製作檔，請到「SV電商 Banner」網站匯入' : '這是行銷的製作檔，請到「SV Banner」網站匯入'); return; }
    if (data && data.app === 'sv-tkk') {   // TKK 的製作檔 → 切到 TKK 頁打開
      if (!confirm('打開製作檔會換掉 TKK 頁現在的內容，確定嗎？')) return;
      const b = $('siteSeg').querySelector('[data-site="tkk"]'); pick($('siteSeg'), b); window.SVTKK.show(true);
      await window.SVTKK.restore(data);
      return;
    }
    if (!data || data.app !== 'sv-feature') { alert('這不是 SV Banner 的製作檔'); return; }
    if (!confirm('打開製作檔會換掉現在畫面上的圖，確定嗎？')) return;
    if (APP === 'feature') { pick($('siteSeg'), $('siteSeg').querySelector('[data-site="feature"]')); window.SVTKK.show(false); }
    const to = APP;
    const toBlobUrl = async (u) => (await fetch(u)).blob();
    const list = [];
    for (const d of data.items) {
      const covers = [];
      for (const u of d.covers || []) covers.push(await toBlobUrl(u));
      list.push({ ...d, blob: d.image ? await toBlobUrl(d.image) : null, covers, treeBg: d.treeBg ? await toBlobUrl(d.treeBg) : null });
    }
    await restore(list, data.current, to);
    scheduleSave();
  };
  $('reset').onclick = async () => {
    if (window.SVTKK.active) { if (confirm('會清掉 TKK 頁現在的封面和文字，確定要重來嗎？')) window.SVTKK.reset(); return; }
    if (!confirm('會清掉現在所有的圖（包含暫存），確定要重來嗎？\n要留著的話，先按「出圖＋存檔」。')) return;
    await restore([site === 'shop' ? { mode: state.mode, label: SH.label, bg: SHOP.defaultBg(state.mode) } : { title: '', subtitle: '' }], 0);
    scheduleSave();
  };

  // 開網站時：有上次的暫存就接回來
  (async () => {
    try {
      const last = await idb((st) => st.get(APP === 'shop' ? 'shop' : 'last'));   // 電商網站讀自己的暫存
      if (last && last.items && last.items.some((d) => d.blob || d.title || (d.covers || []).length)) {
        await restore(last.items, last.current);
        const t = new Date(last.at);
        $('saveState').textContent = `已接回上次的進度（${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}）`;
      }
    } catch (e) { /* 不能用暫存就算了 */ }
    ready = true;
    const want = APP === 'shop' ? '' : location.hash.slice(1);
    if (want === 'cover' || want === 'full' || want === 'tree') {
      if (state.mode !== want) { state.mode = want; if (want === 'full') state.label = '特別企劃'; syncUI(); render(); }
      history.replaceState(null, '', location.pathname);
    }
  })();
})();
