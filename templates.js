/* ═══════════════════════════════════════════════════════════
   模版設定檔（要改版面、加選項，只改這個檔）
   數值全部照 Figma「SV行銷_模版原檔」Feature Banner 頁，單位 px。
   怎麼改 → 看同資料夾的「怎麼改.md」
   ═══════════════════════════════════════════════════════════ */

window.SV_CONFIG = {

  /* 一般歌單還沒上傳封面時，Title／音樂人空著的話預覽先顯示的範例字（只在預覽，不會被下載） */
  sample: { title: '不聽老人言', subtitle: '巨大的轟鳴' },

  /* 上傳圖片後自動抓出的建議色最多幾個（一般歌單、小樹共用） */
  suggestColors: 4,

  /* 左上角標籤：網站下拉選單裡的選項（name＝選單上顯示的字，text＝圖上印的 4 個字） */
  // full: true ＝ 滿版也能選這個標籤（滿版只給打勾的那幾個）
  labels: [
    { name: '推薦單曲', text: '推薦單曲' },
    { name: '推薦專輯', text: '推薦專輯' },
    { name: '主題歌單', text: '主題歌單', full: true },
    { name: '特別企劃', text: '特別企劃', full: true },
    // { name: '小樹歌單', text: '小樹歌單' },   // 不放這裡：小樹有自己一種分頁（使用者指定）
    { name: '新歌搶聽', text: '新歌搶聽' },
  ],

  /* 小膠囊（Box）底色 */
  boxColor: '#28CF9C',

  /* 主標題「必須一行」：先把字距擠緊，最多擠到字級的 -3%（跟 Figma 字距 -3% 一樣）；
     還放不下才換下一級字級（H1→H2→H3），H3 擠到底還放不下就擋下 */
  oneLineMinTracking: -0.03,

  /* 自動抓色的限制：底色太亮白字會看不清，所以亮度上限 0～1（越小越暗） */
  bgMaxLightness: 0.42,
  bgMaxSaturation: 0.72,

  /* 背景：封面放大鋪滿、透明度、模糊 */
  bgImageOpacity: 0.3,

  /* 「模糊範圍」滑桿拉到最右時，模糊漸層整段往左移多少（0～1，0.6＝移 60% 畫面寬） */
  blurShiftMax: 0.6,

  fontFamily: "'Noto Sans TC'",

  /* 兩種輸出尺寸 */
  sizes: {
    web: {
      name: '網頁版',
      width: 2000, height: 960,
      blur: 50,                // 模糊強度（Figma 背景模糊 100 ＝ 網頁 50）
      blurGradient: [0, 1],    // 漸層模糊：從左邊 0% 開始變糊，到 100% 最糊（照 Figma）
      // 文字區＋封面這一整排
      textWidth: 921,          // 文字區寬度（文字靠右對齊）
      gapTextCover: 116,       // 文字跟封面的距離
      rowOffsetX: 1.5,         // 整排往右偏移（Figma 原值）
      textGap: 24,             // 文字上下行之間的距離
      cover: { size: 670, radius: 39 },
      // 主標題字級階梯：字太多就往下一級跳（H1→H2→H3），最小一級還放不下就擋下
      title: [
        { name: 'H1', size: 108, lineHeight: 130, maxLines: 1 },
        { name: 'H2', size: 100, lineHeight: 120, maxLines: 2 },
        { name: 'H3', size: 82,  lineHeight: 100, maxLines: 2 },
      ],
      status:   { size: 54, lineHeight: 68, weight: 700 },   // 合作／ft.
      subtitle: { size: 60, lineHeight: 80, weight: 500 },   // 歌手／副標
      box:      { height: 68, padX: 26, size: 40, tracking: 3.2, nudgeY: -3 },   // nudgeY：膠囊裡的字上下微調（負數＝往上）
      label: {
        width: 272.2, height: 199.42,
        path: 'M0 198.328C0.024 200.848 42.208 198.256 45.144 197.976C66.64 195.92 87.992 191.56 108.272 184.048C141.848 171.616 172.864 150.136 192.536 119.816C201.808 105.52 207.032 89.44 212.848 73.576C223.824 43.584 243.424 15.184 272.2 0H0C0 0 0 198.296 0 198.328Z',
        textCenterX: 91, textCenterY: 90,   // 標籤文字中心點
        size: 46, lineHeight: 55.561, tracking: 2.3,
      },
    },
    app: {
      name: 'App 版',
      width: 1500, height: 780,
      blur: 37.5,              // Figma 背景模糊 75
      blurGradient: [0, 0.8],  // App 版到 80% 就最糊（照 Figma）
      textWidth: 698,
      gapTextCover: 80,
      rowOffsetX: 0,
      textGap: 20,
      cover: { size: 502, radius: 39 },
      title: [
        { name: 'H1', size: 108, lineHeight: 130, maxLines: 1 },
        { name: 'H2', size: 84,  lineHeight: 98,  maxLines: 2 },
        { name: 'H3', size: 66,  lineHeight: 82,  maxLines: 2 },
      ],
      status:   { size: 46, lineHeight: 68, weight: 700 },
      subtitle: { size: 50, lineHeight: 80, weight: 500 },
      box:      { height: 68, padX: 26, size: 40, tracking: 3.2, nudgeY: -3 },   // nudgeY：膠囊裡的字上下微調（負數＝往上）
      label: {
        width: 255, height: 186.819,
        path: 'M0 185.796C0.0224835 188.157 39.5409 185.728 42.2914 185.466C62.4291 183.54 82.4319 179.456 101.43 172.418C132.885 160.772 161.941 140.649 180.37 112.245C189.056 98.8523 193.95 83.7884 199.398 68.9268C209.681 40.83 228.042 14.2245 255 0H0C0 0 0 185.766 0 185.796Z',
        textCenterX: 86, textCenterY: 87.5,
        size: 43, lineHeight: 55.561, tracking: 2.15,
      },
    },
  },

  /* 標籤底的兩種顏色：深＝黑 50%、淺＝白 15% */
  labelStyles: {
    dark:  'rgba(0,0,0,0.5)',
    light: 'rgba(255,255,255,0.15)',
  },
};

/* ═══════════════════════════════════════════════════════════
   小樹歌單（分頁選「小樹」時用）
   數值照 Figma「SV行銷_模版原檔」小樹歌單頁；素材在 assets/tree/，改完跑 tools/build-tree-assets.sh 打包
   換年份（Sound of 2026 → 2027）：到 Figma 改好標題，重新匯出 assets/tree/title.svg，再跑 tools/build-tree-assets.sh
   ═══════════════════════════════════════════════════════════ */
window.SV_TREE = {
  // 背景漸層（由下往上）：下方顏色 → 上方顏色，數字是從底部算起的位置 0～1
  gradient: { bottom: '#8596F4', bottomAt: 0.5505, top: '#4A63F6', topAt: 0.8193 },
  bgImageOpacity: 0.3,
  parts: 10,                      // Part 可選 1～10
  minCovers: 7, maxCovers: 10,    // 封面 7～10 張照排；超過 10 張只放前 10 張，兩側淡出
  // 還沒上傳的封面位置（只在預覽出現）：白色邊框＋10% 白填色
  coverPlaceholder: { fill: 'rgba(255,255,255,0.1)', line: '#FFFFFF', lineWidth: 3 },

  sizes: {
    web: {
      name: '網頁版', width: 2000, height: 960, blur: 50, blurGradient: [0, 1],
      bg: 'bg-web', label: true,
      logo:  { src: 'logo-web', x: 539, y: 176, w: 347.91 },
      title: { x: 931, y: 242, w: 491 },
      part:  { x: 1226, y: 404, w: 209 },
      liner: { height: 296, bottomAlpha: 0.357 },   // 底部白色漸層
      covers: { size: 190, gap: 18, radius: 22, top: 726 },
    },
    app: {
      name: 'App 版', width: 1500, height: 780, blur: 37.5, blurGradient: [0, 0.8],
      bg: 'bg-app', label: true,
      logo:  { src: 'logo-app', x: 329, y: 190.63, w: 340 },
      title: { x: 710, y: 255, w: 482 },
      part:  { x: 1001, y: 412, w: 209 },
    },
    cover: {
      name: '封面', width: 1080, height: 1080, blur: 41.5, blurGradient: [0.15, 1],
      bg: 'bg-cover', label: false,
      logo:  { src: 'logo-cover', x: 85, y: 330, w: 358.912 },
      title: { x: 473.96, y: 405.47, w: 484 },
      part:  { x: 759.96, y: 562.68, w: 215 },
    },
  },
};
