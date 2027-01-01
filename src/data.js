// Optics Battle — Core Game Data, Color Physics Matrix, Optics Catalog, Levels & Gacha

export const COLORS = {
  white:  { id: 'white',  name: '白光', short: '白', hex: '#f5f8ff', glow: 'rgba(240, 248, 255, 0.85)', hue: null },
  red:    { id: 'red',    name: '紅',   short: '紅', hex: '#ff3b4e', glow: 'rgba(255, 59, 78, 0.85)',   hue: 0 },
  orange: { id: 'orange', name: '橙',   short: '橙', hex: '#ff922b', glow: 'rgba(255, 146, 43, 0.85)',  hue: 30 },
  yellow: { id: 'yellow', name: '黃',   short: '黃', hex: '#ffd43b', glow: 'rgba(255, 212, 59, 0.85)',  hue: 52 },
  green:  { id: 'green',  name: '綠',   short: '綠', hex: '#2ee67a', glow: 'rgba(46, 230, 122, 0.85)',  hue: 145 },
  blue:   { id: 'blue',   name: '藍',   short: '藍', hex: '#38a8ff', glow: 'rgba(56, 168, 255, 0.85)',  hue: 205 },
  violet: { id: 'violet', name: '紫',   short: '紫', hex: '#b66bff', glow: 'rgba(182, 107, 255, 0.85)', hue: 272 },
  shadow: { id: 'shadow', name: '暗影', short: '暗', hex: '#343b48', glow: 'rgba(120, 134, 156, 0.5)',  hue: null },
};

// Complementary color pairs for maximum absorption (1.5x critical damage)
export const COMPLEMENTARY = {
  red:    ['green', 'blue'],
  orange: ['blue'],
  yellow: ['blue', 'violet'],
  green:  ['red', 'violet'],
  blue:   ['yellow', 'orange'],
  violet: ['yellow', 'green'],
};

/**
 * Computes light-to-monster absorption physics:
 * - Shadow monster: absorbs ALL light (including white) at 1.0x.
 * - Colored monster: reflects its OWN color (0x damage + beam reflects off!),
 *   barely absorbs raw white light (0.12x chip — forces chromatic splitting!),
 *   strongly absorbs complementary colors (1.5x crit!),
 *   absorbs other non-matching spectral colors normally (1.0x).
 */
export function evaluateColorInteraction(rayColor, monsterColor) {
  if (monsterColor === 'shadow') {
    return { multiplier: 1.0, type: 'absorb', reflects: false, label: '' };
  }
  if (rayColor === monsterColor) {
    return { multiplier: 0.0, type: 'reflect', reflects: true, label: '反射免疫' };
  }
  if (rayColor === 'white') {
    return { multiplier: 0.12, type: 'weak_white', reflects: false, label: '白光弱效' };
  }
  const comps = COMPLEMENTARY[monsterColor] || [];
  if (comps.includes(rayColor)) {
    return { multiplier: 1.5, type: 'crit', reflects: false, label: '互補暴擊' };
  }
  return { multiplier: 1.0, type: 'absorb', reflects: false, label: '' };
}

export const RARITIES = {
  STD: { id: 'STD', label: '標準', mult: 1.0,  color: '#94a3b8', bg: 'rgba(148,163,184,0.16)', rate: 0 },
  R:   { id: 'R',   label: 'R',    mult: 1.0,  color: '#7dd3fc', bg: 'rgba(125,211,252,0.16)', rate: 0.55 },
  SR:  { id: 'SR',  label: 'SR',   mult: 1.28, color: '#4ade80', bg: 'rgba(74,222,128,0.16)',  rate: 0.30 },
  SSR: { id: 'SSR', label: 'SSR',  mult: 1.62, color: '#fbbf24', bg: 'rgba(251,191,36,0.18)',  rate: 0.12 },
  UR:  { id: 'UR',  label: 'UR',   mult: 2.1,  color: '#fb7185', bg: 'rgba(251,113,133,0.2)',  rate: 0.03 },
};

export const OPTIC_TYPES = {
  plane_mirror: {
    id: 'plane_mirror',
    name: '平面鏡',
    short: '平面鏡',
    desc: '精準反射光束，用嚟繞過障礙物改變光路。',
    radius: 26,
    halfLen: 26,
    baseEfficiency: 0.94,
    gachaWeight: 18,
  },
  prism: {
    id: 'prism',
    name: '三角鏡',
    short: '三角鏡',
    desc: '將白光色散出紅、黃、綠、藍、紫五道色光；單色光通過會偏折。',
    radius: 24,
    baseEfficiency: 0.92,
    gachaWeight: 20,
  },
  oneway_mirror: {
    id: 'oneway_mirror',
    name: '單面鏡',
    short: '單面鏡',
    desc: '正面半透半反一分為二；背面單向穿透，適合雙線同時攻擊。',
    radius: 26,
    halfLen: 26,
    baseEfficiency: 0.95,
    gachaWeight: 14,
  },
  convex_lens: {
    id: 'convex_lens',
    name: '凸透鏡',
    short: '凸透鏡',
    desc: '聚焦光束並大幅強化傷害倍率（×1.65），省電爆傷必備。',
    radius: 26,
    halfLen: 26,
    baseEfficiency: 1.65,
    gachaWeight: 15,
  },
  concave_lens: {
    id: 'concave_lens',
    name: '凹透鏡',
    short: '凹透鏡',
    desc: '將單條光束發散成 3 條扇形光束，同時覆蓋多隻怪獸。',
    radius: 26,
    halfLen: 26,
    baseEfficiency: 0.95,
    gachaWeight: 12,
  },
  concave_mirror: {
    id: 'concave_mirror',
    name: '凹鏡',
    short: '凹鏡',
    desc: '弧形聚焦反射！繞過障礙物之餘同時強化光束能量（×1.35）。',
    radius: 26,
    halfLen: 26,
    baseEfficiency: 1.35,
    gachaWeight: 10,
  },
  convex_mirror: {
    id: 'convex_mirror',
    name: '凸鏡',
    short: '凸鏡',
    desc: '廣角反射展開成 3 條扇形反射光，繞過障礙兼範圍輸出。',
    radius: 26,
    halfLen: 26,
    baseEfficiency: 0.92,
    gachaWeight: 7,
  },
  hex_prism: {
    id: 'hex_prism',
    name: '六角鏡',
    short: '六角鏡',
    desc: '多面光學水晶！將白光朝多方向折射爆出華麗七彩光陣。',
    radius: 24,
    baseEfficiency: 0.96,
    gachaWeight: 4,
  },
};

export function getOpticPowerMultiplier(rarity = 'STD', level = 1) {
  const r = RARITIES[rarity] || RARITIES.STD;
  const levelBonus = 1 + (Math.max(1, level) - 1) * 0.09;
  return r.mult * levelBonus;
}

export function getFlashlightStats(level = 1) {
  const lv = Math.max(1, level);
  return {
    level: lv,
    dps: Math.round(36 * (1 + (lv - 1) * 0.16)),
    battery: Number((6.0 + (lv - 1) * 0.25).toFixed(2)), // seconds of beam time
    upgradeCost: Math.round(90 * Math.pow(1.38, lv - 1)),
  };
}

export function getOpticUpgradeCost(rarity, level) {
  const baseByRarity = { R: 60, SR: 95, SSR: 145, UR: 210 };
  const base = baseByRarity[rarity] || 60;
  return Math.round(base * Math.pow(1.36, Math.max(1, level) - 1));
}

// Arena normalized coordinate system:
// Arena circle is centered at (0, 0) with logical radius R = 200.
// All monster/obstacle coordinates are in [-180, 180] within r <= 170.
export const ARENA_RADIUS = 200;

/**
 * Challenge Mode: 100-Stage roadmap; Stages 1-12 are handcrafted playable puzzles
 * with standardized optics (no rarity/level bonuses) & tight battery budgets.
 */
export const CHALLENGE_TOTAL_STAGES = 100;

export const CHALLENGE_LEVELS = [
  {
    id: 1,
    name: '初見光束',
    subtitle: '拖動外圈電筒瞄準圓心',
    hint: '沿住圓形外框拖動白光電筒，令光束繞過柱體直射暗影怪，再撳「開燈」！',
    startAngle: -90,
    battery: 5.0,
    beamDps: 40,
    optics: [],
    monsters: [
      { id: 'm1', x: 0, y: 0, r: 22, color: 'shadow', hp: 110 },
    ],
    obstacles: [
      { type: 'circle', x: 0, y: -95, r: 26 },
    ],
  },
  {
    id: 2,
    name: '折射繞柱',
    subtitle: '用平面鏡轉彎繞過障礙',
    hint: '中央有大柱擋路！放一塊平面鏡喺圓心附近轉 45°，將光彈去右邊嘅暗影怪。',
    startAngle: -90,
    battery: 5.0,
    beamDps: 42,
    optics: [
      { type: 'plane_mirror' },
    ],
    monsters: [
      { id: 'm1', x: 108, y: 0, r: 21, color: 'shadow', hp: 115 },
    ],
    obstacles: [
      { type: 'circle', x: 0, y: 65, r: 28 },
      { type: 'circle', x: 58, y: -72, r: 24 },
      { type: 'circle', x: -58, y: -72, r: 24 },
    ],
  },
  {
    id: 3,
    name: '色散初試',
    subtitle: '黃怪反射黃光，用三稜鏡分光',
    hint: '黃色怪獸會反射黃光、白光又傷唔到佢！擺塊三角鏡喺光路中，將白光色散出藍／紅光射佢。',
    startAngle: 180,
    battery: 5.5,
    beamDps: 42,
    optics: [
      { type: 'prism' },
    ],
    monsters: [
      { id: 'm1', x: 96, y: 42, r: 22, color: 'yellow', hp: 135 },
    ],
    obstacles: [
      { type: 'circle', x: 50, y: -62, r: 22 },
    ],
  },
  {
    id: 4,
    name: '雙色對峙',
    subtitle: '藍光打黃怪，紅光打藍怪',
    hint: '三稜鏡會將紅光同藍紫光分向兩邊！調整電筒角度同三稜鏡方向，一次過用互補色雙殺。',
    startAngle: 180,
    battery: 6.0,
    beamDps: 44,
    optics: [
      { type: 'prism' },
      { type: 'plane_mirror' },
    ],
    monsters: [
      { id: 'm1', x: 105, y: -56, r: 20, color: 'blue', hp: 120 },
      { id: 'm2', x: 105, y: 56, r: 20, color: 'yellow', hp: 120 },
    ],
    obstacles: [
      { type: 'circle', x: 82, y: 0, r: 20 },
    ],
  },
  {
    id: 5,
    name: '聚焦破甲',
    subtitle: '電量緊絀！用凸透鏡強化火力',
    hint: '電量得 3.4 秒，淨係三稜鏡唔夠力打爆厚血紅怪！將凸透鏡放喺色光路徑上聚焦加傷（×1.65）。',
    startAngle: 180,
    battery: 3.6,
    beamDps: 42,
    optics: [
      { type: 'prism' },
      { type: 'convex_lens' },
    ],
    monsters: [
      { id: 'm1', x: 112, y: 0, r: 23, color: 'red', hp: 195 },
    ],
    obstacles: [
      { type: 'circle', x: 42, y: -80, r: 22 },
      { type: 'circle', x: 42, y: 80, r: 22 },
    ],
  },
  {
    id: 6,
    name: '一分為二',
    subtitle: '單面鏡同時貫穿兼反射',
    hint: '單面鏡可以令一半光穿過去、一半光反射出去！一箭雙鵰同時打兩隻暗影怪，慳返一半電。',
    startAngle: 180,
    battery: 4.8,
    beamDps: 44,
    optics: [
      { type: 'oneway_mirror' },
      { type: 'convex_lens' },
    ],
    monsters: [
      { id: 'm1', x: 122, y: 0, r: 20, color: 'shadow', hp: 120 },
      { id: 'm2', x: 0, y: -118, r: 20, color: 'shadow', hp: 120 },
    ],
    obstacles: [
      { type: 'circle', x: 65, y: -65, r: 22 },
    ],
  },
  {
    id: 7,
    name: '扇形散射',
    subtitle: '凹透鏡一口氣橫掃三怪',
    hint: '三隻綠怪排成弧形！先用三稜鏡出紅／紫光，再經凹透鏡散開成三束光同時燒！',
    startAngle: 180,
    battery: 5.5,
    beamDps: 44,
    optics: [
      { type: 'prism' },
      { type: 'concave_lens' },
    ],
    monsters: [
      { id: 'm1', x: 118, y: -58, r: 18, color: 'green', hp: 95 },
      { id: 'm2', x: 132, y: 0, r: 18, color: 'green', hp: 95 },
      { id: 'm3', x: 118, y: 58, r: 18, color: 'green', hp: 95 },
    ],
    obstacles: [
      { type: 'circle', x: -35, y: -88, r: 20 },
    ],
  },
  {
    id: 8,
    name: '弧面聚能',
    subtitle: '凹面鏡轉彎兼增幅威力',
    hint: '正面被兩道柱牆封死！先用三稜鏡分光，再用凹鏡喺上方反射入去兼加傷（×1.35）打穿紫怪。',
    startAngle: 180,
    battery: 4.5,
    beamDps: 44,
    optics: [
      { type: 'prism' },
      { type: 'concave_mirror' },
    ],
    monsters: [
      { id: 'm1', x: 98, y: 62, r: 22, color: 'violet', hp: 180 },
    ],
    obstacles: [
      { type: 'circle', x: 46, y: 36, r: 26 },
      { type: 'circle', x: 16, y: 92, r: 24 },
      { type: 'circle', x: 120, y: -30, r: 22 },
    ],
  },
  {
    id: 9,
    name: '廣角反擊',
    subtitle: '凸面鏡廣角覆蓋死角',
    hint: '兩隻黃怪躲喺石柱後面！利用三稜鏡色散＋凸鏡將反射光展開成三束，掃清石柱背後。',
    startAngle: -90,
    battery: 5.5,
    beamDps: 44,
    optics: [
      { type: 'prism' },
      { type: 'convex_mirror' },
    ],
    monsters: [
      { id: 'm1', x: -96, y: 56, r: 19, color: 'yellow', hp: 105 },
      { id: 'm2', x: -50, y: 112, r: 19, color: 'yellow', hp: 105 },
    ],
    obstacles: [
      { type: 'circle', x: -48, y: 20, r: 25 },
      { type: 'circle', x: 64, y: -40, r: 22 },
    ],
  },
  {
    id: 10,
    name: '六角星爆',
    subtitle: '六角鏡重現七彩霓虹光陣',
    hint: '將六角鏡擺喺圓心！白光射入會爆出四方七彩光束，再配平面鏡補刀漏網之魚。',
    startAngle: -90,
    battery: 6.2,
    beamDps: 46,
    optics: [
      { type: 'hex_prism' },
      { type: 'plane_mirror' },
    ],
    monsters: [
      { id: 'm1', x: 105, y: 32, r: 19, color: 'yellow', hp: 110 },
      { id: 'm2', x: -105, y: 32, r: 19, color: 'blue', hp: 110 },
      { id: 'm3', x: 0, y: 118, r: 19, color: 'red', hp: 110 },
    ],
    obstacles: [
      { type: 'circle', x: 56, y: -68, r: 19 },
      { type: 'circle', x: -56, y: -68, r: 19 },
    ],
  },
  {
    id: 11,
    name: '斷電轉陣',
    subtitle: '善用「關燈改位再開燈」分段擊殺',
    hint: '兩隻異色厚血怪隔開好遠！可以先用一半電射爆左邊嗰隻，即刻撳「關燈」轉電筒同鏡再射右邊。',
    startAngle: 90,
    battery: 6.0,
    beamDps: 44,
    optics: [
      { type: 'prism' },
      { type: 'convex_lens' },
    ],
    monsters: [
      { id: 'm1', x: -115, y: -45, r: 21, color: 'red', hp: 150 },
      { id: 'm2', x: 115, y: -45, r: 21, color: 'blue', hp: 150 },
    ],
    obstacles: [
      { type: 'circle', x: 0, y: -78, r: 26 },
      { type: 'circle', x: 0, y: 65, r: 24 },
    ],
  },
  {
    id: 12,
    name: '光學終試',
    subtitle: '綜合折射、分光、聚焦嘅終極考驗',
    hint: '四隻唔同色嘅怪獸圍成光陣！用六角鏡核心爆散＋單面鏡／凸透鏡強化，或者分段關燈調位全清。',
    startAngle: -90,
    battery: 7.5,
    beamDps: 46,
    optics: [
      { type: 'hex_prism' },
      { type: 'convex_lens' },
      { type: 'oneway_mirror' },
      { type: 'plane_mirror' },
    ],
    monsters: [
      { id: 'm1', x: 112, y: -40, r: 19, color: 'yellow', hp: 135 },
      { id: 'm2', x: -112, y: -40, r: 19, color: 'green', hp: 135 },
      { id: 'm3', x: 74, y: 102, r: 19, color: 'red', hp: 135 },
      { id: 'm4', x: -74, y: 102, r: 19, color: 'violet', hp: 135 },
    ],
    obstacles: [
      { type: 'circle', x: 0, y: 58, r: 20 },
      { type: 'circle', x: 64, y: 18, r: 18 },
      { type: 'circle', x: -64, y: 18, r: 18 },
    ],
  },
];

/**
 * Story Mode (Chapter 1): Uses player's Flashlight Level & Gacha/Upgraded Optics!
 * Tight battery + rising HP drives upgrades & Gacha progression.
 */
export const STORY_STAGES = [
  {
    id: 1,
    chapter: 1,
    code: '1-1',
    name: '暗房蘇醒',
    recommendedPower: 100,
    startAngle: -90,
    rewardCoins: 140,
    rewardGems: 180,
    firstClearGems: 300,
    monsters: [
      { id: 's1', x: 0, y: 18, r: 22, color: 'shadow', hp: 140 },
      { id: 's2', x: 88, y: 50, r: 20, color: 'yellow', hp: 130 },
    ],
    obstacles: [
      { type: 'circle', x: -58, y: -58, r: 22 },
    ],
  },
  {
    id: 2,
    chapter: 1,
    code: '1-2',
    name: '黃影迷宮',
    recommendedPower: 145,
    startAngle: 180,
    rewardCoins: 190,
    rewardGems: 120,
    firstClearGems: 240,
    monsters: [
      { id: 's1', x: 96, y: -52, r: 21, color: 'yellow', hp: 190 },
      { id: 's2', x: 96, y: 58, r: 21, color: 'red', hp: 190 },
    ],
    obstacles: [
      { type: 'circle', x: 44, y: 0, r: 24 },
    ],
  },
  {
    id: 3,
    chapter: 1,
    code: '1-3',
    name: '棱鏡防線',
    recommendedPower: 210,
    startAngle: -90,
    rewardCoins: 250,
    rewardGems: 140,
    firstClearGems: 260,
    monsters: [
      { id: 's1', x: -92, y: 38, r: 21, color: 'blue', hp: 250 },
      { id: 's2', x: 92, y: 38, r: 21, color: 'green', hp: 250 },
      { id: 's3', x: 0, y: 112, r: 20, color: 'yellow', hp: 210 },
    ],
    obstacles: [
      { type: 'circle', x: -52, y: -48, r: 22 },
      { type: 'circle', x: 52, y: -48, r: 22 },
    ],
  },
  {
    id: 4,
    chapter: 1,
    code: '1-4',
    name: '電力考驗',
    recommendedPower: 300,
    startAngle: 180,
    rewardCoins: 340,
    rewardGems: 160,
    firstClearGems: 300,
    monsters: [
      { id: 's1', x: 108, y: 0, r: 24, color: 'violet', hp: 420 },
      { id: 's2', x: 24, y: -102, r: 20, color: 'red', hp: 260 },
    ],
    obstacles: [
      { type: 'circle', x: 32, y: -32, r: 24 },
      { type: 'circle', x: 42, y: 66, r: 22 },
    ],
  },
  {
    id: 5,
    chapter: 1,
    code: '1-5',
    name: '三原色衛隊',
    recommendedPower: 420,
    startAngle: -90,
    rewardCoins: 450,
    rewardGems: 180,
    firstClearGems: 340,
    monsters: [
      { id: 's1', x: -104, y: -20, r: 21, color: 'red', hp: 360 },
      { id: 's2', x: 0, y: 106, r: 21, color: 'green', hp: 360 },
      { id: 's3', x: 104, y: -20, r: 21, color: 'blue', hp: 360 },
    ],
    obstacles: [
      { type: 'circle', x: -56, y: 46, r: 22 },
      { type: 'circle', x: 56, y: 46, r: 22 },
    ],
  },
  {
    id: 6,
    chapter: 1,
    code: '1-6',
    name: '晶體要塞',
    recommendedPower: 560,
    startAngle: 180,
    rewardCoins: 600,
    rewardGems: 200,
    firstClearGems: 400,
    monsters: [
      { id: 's1', x: 102, y: -62, r: 22, color: 'yellow', hp: 480 },
      { id: 's2', x: 102, y: 62, r: 22, color: 'violet', hp: 480 },
      { id: 's3', x: -18, y: 112, r: 20, color: 'blue', hp: 380 },
    ],
    obstacles: [
      { type: 'circle', x: 48, y: 0, r: 26 },
      { type: 'circle', x: -64, y: 54, r: 22 },
    ],
  },
  {
    id: 7,
    chapter: 1,
    code: '1-7',
    name: '折射深淵',
    recommendedPower: 740,
    startAngle: 90,
    rewardCoins: 780,
    rewardGems: 240,
    firstClearGems: 460,
    monsters: [
      { id: 's1', x: -102, y: -68, r: 22, color: 'green', hp: 620 },
      { id: 's2', x: 102, y: -68, r: 22, color: 'red', hp: 620 },
      { id: 's3', x: 0, y: -118, r: 23, color: 'yellow', hp: 680 },
    ],
    obstacles: [
      { type: 'circle', x: -46, y: -22, r: 24 },
      { type: 'circle', x: 46, y: -22, r: 24 },
      { type: 'circle', x: 0, y: 68, r: 20 },
    ],
  },
  {
    id: 8,
    chapter: 1,
    code: '1-8',
    name: 'BOSS：光譜吞噬者',
    isBoss: true,
    recommendedPower: 980,
    startAngle: -90,
    rewardCoins: 1200,
    rewardGems: 350,
    firstClearGems: 800,
    monsters: [
      { id: 'boss', x: 0, y: 56, r: 32, color: 'yellow', hp: 1450, isBoss: true },
      { id: 'g1', x: -105, y: 12, r: 19, color: 'blue', hp: 520 },
      { id: 'g2', x: 105, y: 12, r: 19, color: 'red', hp: 520 },
    ],
    obstacles: [
      { type: 'circle', x: -58, y: -56, r: 21 },
      { type: 'circle', x: 58, y: -56, r: 21 },
    ],
  },
];

export const GACHA_COSTS = {
  single: 160,
  ten: 1440,
};
