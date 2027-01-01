// Optics Battle — Persistent Player State, Story Progression, Upgrades & Gacha System

import {
  OPTIC_TYPES,
  RARITIES,
  GACHA_COSTS,
  getFlashlightStats,
  getOpticUpgradeCost,
  getOpticPowerMultiplier,
} from './data.js';

const STORAGE_KEY = 'optics_battle_save_v1';

function createInitialState() {
  const starterOptics = [
    { uid: 'init_prism_1', type: 'prism', rarity: 'R', level: 1, equipped: true },
    { uid: 'init_mirror_1', type: 'plane_mirror', rarity: 'R', level: 1, equipped: true },
    { uid: 'init_convex_1', type: 'convex_lens', rarity: 'R', level: 1, equipped: true },
    { uid: 'init_oneway_1', type: 'oneway_mirror', rarity: 'R', level: 1, equipped: true },
  ];

  return {
    coins: 260,
    gems: 1600, // Enough for an immediate 10-pull demo experience!
    flashlightLevel: 1,
    challengeStars: {}, // { [levelId]: 1|2|3 }
    storyCleared: {},   // { [stageId]: true }
    inventory: starterOptics,
    nextUid: 100,
    gachaPitySSR: 0,
    soundMuted: false,
  };
}

class StateManager {
  constructor() {
    this.state = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      return { ...createInitialState(), ...parsed };
    } catch (_) {
      return createInitialState();
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (_) {}
  }

  resetSave() {
    this.state = createInitialState();
    this.save();
  }

  addDemoBonus() {
    this.state.gems += 1600;
    this.state.coins += 1000;
    this.save();
  }

  getEquippedOptics() {
    return this.state.inventory.filter((item) => item.equipped);
  }

  getTeamPower() {
    const fl = getFlashlightStats(this.state.flashlightLevel);
    const equipped = this.getEquippedOptics();
    const opticScore = equipped.reduce((acc, item) => {
      return acc + Math.round(45 * getOpticPowerMultiplier(item.rarity, item.level));
    }, 0);
    return Math.round(fl.dps * 2.2 + fl.battery * 12 + opticScore);
  }

  toggleEquip(uid) {
    const item = this.state.inventory.find((x) => x.uid === uid);
    if (!item) return { ok: false, reason: '找不到鏡片' };
    if (item.equipped) {
      item.equipped = false;
      this.save();
      return { ok: true };
    }
    const equippedCount = this.getEquippedOptics().length;
    if (equippedCount >= 6) {
      return { ok: false, reason: '故事模式最多裝備 6 塊鏡片，請先卸下其中一塊' };
    }
    item.equipped = true;
    this.save();
    return { ok: true };
  }

  upgradeFlashlight() {
    const stats = getFlashlightStats(this.state.flashlightLevel);
    if (this.state.flashlightLevel >= 20) {
      return { ok: false, reason: '白光電筒已達最高等級 Lv.20' };
    }
    if (this.state.coins < stats.upgradeCost) {
      return { ok: false, reason: '代幣不足' };
    }
    this.state.coins -= stats.upgradeCost;
    this.state.flashlightLevel += 1;
    this.save();
    return { ok: true, newLevel: this.state.flashlightLevel };
  }

  upgradeOptic(uid) {
    const item = this.state.inventory.find((x) => x.uid === uid);
    if (!item) return { ok: false, reason: '找不到鏡片' };
    if (item.level >= 15) return { ok: false, reason: '已達最高等級 Lv.15' };
    const cost = getOpticUpgradeCost(item.rarity, item.level);
    if (this.state.coins < cost) return { ok: false, reason: '代幣不足' };
    this.state.coins -= cost;
    item.level += 1;
    this.save();
    return { ok: true, item };
  }

  recordChallengeWin(levelId, stars) {
    const prev = this.state.challengeStars[levelId] || 0;
    const isFirst = prev === 0;
    if (stars > prev) {
      this.state.challengeStars[levelId] = stars;
    }
    // Small gem reward on first clear of a Challenge puzzle
    let bonusGems = 0;
    if (isFirst) {
      bonusGems = 80;
      this.state.gems += bonusGems;
    }
    this.save();
    return { isFirst, bonusGems };
  }

  recordStoryWin(stage) {
    const isFirst = !this.state.storyCleared[stage.id];
    this.state.storyCleared[stage.id] = true;
    const coins = stage.rewardCoins;
    const gems = stage.rewardGems + (isFirst ? stage.firstClearGems : 0);
    this.state.coins += coins;
    this.state.gems += gems;
    this.save();
    return { isFirst, coins, gems };
  }

  rollSingleRarity(guaranteeSR = false) {
    this.state.gachaPitySSR += 1;
    // Soft/Hard pity: every 20 pulls guarantees at least SSR
    if (this.state.gachaPitySSR >= 20) {
      this.state.gachaPitySSR = 0;
      return Math.random() < 0.22 ? 'UR' : 'SSR';
    }
    const r = Math.random();
    if (r < RARITIES.UR.rate) {
      this.state.gachaPitySSR = 0;
      return 'UR';
    }
    if (r < RARITIES.UR.rate + RARITIES.SSR.rate) {
      this.state.gachaPitySSR = 0;
      return 'SSR';
    }
    if (guaranteeSR || r < RARITIES.UR.rate + RARITIES.SSR.rate + RARITIES.SR.rate) {
      return 'SR';
    }
    return 'R';
  }

  rollOpticType(rarity) {
    const entries = Object.values(OPTIC_TYPES);
    // Boost hex_prism & advanced optics chance on SSR/UR
    const weights = entries.map((e) => {
      if ((rarity === 'UR' || rarity === 'SSR') && (e.id === 'hex_prism' || e.id === 'convex_lens' || e.id === 'prism')) {
        return e.gachaWeight * 2.2;
      }
      return e.gachaWeight;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let roll = Math.random() * total;
    for (let i = 0; i < entries.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return entries[i].id;
    }
    return entries[0].id;
  }

  pullGacha(count = 1) {
    const cost = count === 10 ? GACHA_COSTS.ten : GACHA_COSTS.single;
    if (this.state.gems < cost) {
      return { ok: false, reason: '稜鏡結晶（寶石）不足！可通關故事模式或領取試玩寶石。' };
    }
    this.state.gems -= cost;

    const results = [];
    let hasSRPlus = false;
    for (let i = 0; i < count; i++) {
      const guaranteeSR = count === 10 && i === count - 1 && !hasSRPlus;
      const rarity = this.rollSingleRarity(guaranteeSR);
      if (rarity !== 'R') hasSRPlus = true;
      const type = this.rollOpticType(rarity);
      this.state.nextUid += 1;
      const item = {
        uid: `opt_${this.state.nextUid}`,
        type,
        rarity,
        level: 1,
        equipped: false,
      };
      this.state.inventory.push(item);
      results.push(item);
    }

    // Sort inventory: UR > SSR > SR > R, then level desc
    const rank = { UR: 4, SSR: 3, SR: 2, R: 1 };
    this.state.inventory.sort((a, b) => {
      if (rank[b.rarity] !== rank[a.rarity]) return rank[b.rarity] - rank[a.rarity];
      if (b.level !== a.level) return b.level - a.level;
      return a.type.localeCompare(b.type);
    });

    this.save();
    return { ok: true, results };
  }
}

export const store = new StateManager();
