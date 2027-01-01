// Optics Battle — Main Application Controller, Touch Arena Loop, UI & Gacha

import {
  ARENA_RADIUS,
  COLORS,
  OPTIC_TYPES,
  RARITIES,
  CHALLENGE_LEVELS,
  CHALLENGE_TOTAL_STAGES,
  STORY_STAGES,
  getFlashlightStats,
  getOpticUpgradeCost,
  getOpticPowerMultiplier,
} from './data.js';
import { traceOpticalSystem } from './optics.js';
import { ArenaRenderer, ROTATE_HANDLE_DIST } from './renderer.js';
import { store } from './state.js';
import { sound } from './audio.js';

// ==================== MINI SVG ICONS FOR OPTICS ====================
function opticIconSVG(type) {
  switch (type) {
    case 'plane_mirror':
      return `<svg viewBox="0 0 36 36" width="26" height="26"><line x1="6" y1="26" x2="30" y2="10" stroke="#e2e8f0" stroke-width="3.2" stroke-linecap="round"/><line x1="8" y1="29" x2="32" y2="13" stroke="#475569" stroke-width="2.5"/></svg>`;
    case 'oneway_mirror':
      return `<svg viewBox="0 0 36 36" width="26" height="26"><line x1="6" y1="26" x2="30" y2="10" stroke="#7dd3fc" stroke-width="3" stroke-dasharray="4 2"/><polygon points="15,12 11,17 19,17" fill="#bae6fd"/></svg>`;
    case 'prism':
      return `<svg viewBox="0 0 36 36" width="26" height="26"><polygon points="18,6 6,29 30,29" fill="rgba(248,250,252,0.18)" stroke="#f8fafc" stroke-width="2.2"/><line x1="23" y1="16" x2="33" y2="12" stroke="#ff3b4e" stroke-width="1.8"/><line x1="24" y1="20" x2="33" y2="20" stroke="#2ee67a" stroke-width="1.8"/><line x1="23" y1="24" x2="33" y2="28" stroke="#38a8ff" stroke-width="1.8"/></svg>`;
    case 'convex_lens':
      return `<svg viewBox="0 0 36 36" width="26" height="26"><path d="M18,5 Q27,18 18,31 Q9,18 18,5 Z" fill="rgba(147,197,253,0.28)" stroke="#93c5fd" stroke-width="2.2"/></svg>`;
    case 'concave_lens':
      return `<svg viewBox="0 0 36 36" width="26" height="26"><path d="M11,6 Q17,18 11,30 L25,30 Q19,18 25,6 Z" fill="rgba(110,231,183,0.24)" stroke="#6ee7b7" stroke-width="2.2"/></svg>`;
    case 'concave_mirror':
      return `<svg viewBox="0 0 36 36" width="26" height="26"><path d="M12,7 Q24,18 12,29" fill="none" stroke="#475569" stroke-width="5" stroke-linecap="round"/><path d="M13,7 Q25,18 13,29" fill="none" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/></svg>`;
    case 'convex_mirror':
      return `<svg viewBox="0 0 36 36" width="26" height="26"><path d="M24,7 Q12,18 24,29" fill="none" stroke="#475569" stroke-width="5" stroke-linecap="round"/><path d="M23,7 Q11,18 23,29" fill="none" stroke="#93c5fd" stroke-width="2.4" stroke-linecap="round"/></svg>`;
    case 'hex_prism':
      return `<svg viewBox="0 0 36 36" width="26" height="26"><polygon points="18,4 30,11 30,25 18,32 6,25 6,11" fill="rgba(255,255,255,0.2)" stroke="#f8fafc" stroke-width="2"/><line x1="18" y1="4" x2="18" y2="32" stroke="rgba(255,255,255,0.28)" stroke-width="1"/><line x1="6" y1="11" x2="30" y2="25" stroke="rgba(255,255,255,0.28)" stroke-width="1"/></svg>`;
    default:
      return '';
  }
}

// ==================== DOM REFERENCES ====================
const $ = (id) => document.getElementById(id);

const views = {
  home: $('view-home'),
  'challenge-map': $('view-challenge-map'),
  'story-map': $('view-story-map'),
  armory: $('view-armory'),
  gacha: $('view-gacha'),
  battle: $('view-battle'),
};

let currentView = 'home';
let toastTimer = null;

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
}

function openModal(title, htmlBody, actions) {
  $('modal-title').textContent = title;
  $('modal-body').innerHTML = htmlBody;
  const actEl = $('modal-actions');
  actEl.innerHTML = '';
  for (const act of actions) {
    const btn = document.createElement('button');
    btn.className = `modal-btn ${act.primary ? 'modal-btn-primary' : ''}`;
    btn.textContent = act.label;
    btn.addEventListener('click', () => {
      closeModal();
      if (act.onClick) act.onClick();
    });
    actEl.appendChild(btn);
  }
  $('modal-overlay').classList.remove('hidden');
}

function closeModal() {
  $('modal-overlay').classList.add('hidden');
}

function navigate(target) {
  if (currentView === 'battle' && target !== 'battle') {
    stopBattleLoop();
  }
  Object.entries(views).forEach(([key, el]) => {
    el.classList.toggle('active', key === target);
  });
  currentView = target;
  refreshView(target);
}

function refreshView(name) {
  if (name === 'home') renderHome();
  else if (name === 'challenge-map') renderChallengeMap();
  else if (name === 'story-map') renderStoryMap();
  else if (name === 'armory') renderArmory();
  else if (name === 'gacha') renderGacha();
}

// ==================== RENDER NON-BATTLE VIEWS ====================
function renderHome() {
  const s = store.state;
  $('home-coins').textContent = s.coins;
  $('home-gems').textContent = s.gems;
  const clearedCount = Object.keys(s.challengeStars).length;
  $('home-challenge-progress').textContent = `${clearedCount} / ${CHALLENGE_LEVELS.length} 試玩關`;
  $('home-story-progress').textContent = `電筒 Lv.${s.flashlightLevel} · 戰力 ${store.getTeamPower()}`;
  $('btn-sound-home').textContent = s.soundMuted ? '🔇' : '🔊';
  sound.setMuted(s.soundMuted);
}

function renderChallengeMap() {
  const s = store.state;
  const totalStars = Object.values(s.challengeStars).reduce((a, b) => a + b, 0);
  $('challenge-stars-total').textContent = `★ ${totalStars} / ${CHALLENGE_LEVELS.length * 3}`;

  const grid = $('challenge-grid');
  grid.innerHTML = '';
  for (const lv of CHALLENGE_LEVELS) {
    const stars = s.challengeStars[lv.id] || 0;
    const btn = document.createElement('button');
    btn.className = `stage-tile ${stars > 0 ? 'cleared' : ''}`;
    btn.innerHTML = `
      <div class="stage-tile-top">
        <span class="stage-num mono">STAGE ${String(lv.id).padStart(2, '0')}</span>
        <span class="stage-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>
      </div>
      <div class="stage-name">${lv.name}</div>
      <div class="stage-sub">${lv.subtitle}</div>
    `;
    btn.addEventListener('click', () => startBattle('challenge', lv));
    grid.appendChild(btn);
  }

  const roadmap = $('challenge-roadmap');
  const blocks = [
    '13–25 雙稜鏡混色迷宮',
    '26–40 單面鏡連鎖同步',
    '41–60 凹凸曲面聚焦陣',
    '61–80 六角晶體多層折射',
    '81–100 終極電量極限謎題',
  ];
  roadmap.innerHTML = `
    <div>挑戰模式總計規劃 <strong>${CHALLENGE_TOTAL_STAGES} 關</strong>，所有關卡皆為標準化鏡片純解謎。本網頁 Demo 優先開放前 12 關驗證全部 8 種光學元件與手機手感：</div>
    <div class="roadmap-pills">
      ${blocks.map((b) => `<span class="roadmap-pill">🔒 ${b}</span>`).join('')}
    </div>
  `;
}

function renderStoryMap() {
  const s = store.state;
  const fl = getFlashlightStats(s.flashlightLevel);
  const power = store.getTeamPower();

  $('story-coins').textContent = s.coins;
  $('story-power').textContent = power;
  $('story-flashlight-stat').textContent = `Lv.${fl.level} · ${fl.dps} DPS · ${fl.battery}s`;

  const eqStrip = $('story-equipped-strip');
  const equipped = store.getEquippedOptics();
  if (!equipped.length) {
    eqStrip.innerHTML = `<span class="eq-badge">尚未裝備鏡片（請到工坊裝備）</span>`;
  } else {
    eqStrip.innerHTML = equipped
      .map((item) => {
        const spec = OPTIC_TYPES[item.type];
        const r = RARITIES[item.rarity];
        return `<span class="eq-badge"><span style="color:${r.color};font-weight:700">${r.label}</span> ${spec.short} <span class="mono">Lv.${item.level}</span></span>`;
      })
      .join('');
  }

  const list = $('story-stage-list');
  list.innerHTML = '';
  for (const st of STORY_STAGES) {
    const cleared = !!s.storyCleared[st.id];
    const warn = power < st.recommendedPower;
    const row = document.createElement('button');
    row.className = `story-row ${st.isBoss ? 'is-boss' : ''}`;
    row.innerHTML = `
      <div class="story-row-left">
        <div>
          <span class="story-code mono">${st.code}</span>
          <span class="story-name">${st.name}</span>
          ${cleared ? '<span style="color:#34d399;font-size:11px;margin-left:6px">✓ 已通關</span>' : ''}
        </div>
        <div class="story-meta">
          <span class="${warn ? 'power-warn' : 'power-ok'} mono">建議戰力 ${st.recommendedPower}${warn ? '（偏高）' : ''}</span>
          <span class="mono">獎勵 ${st.rewardCoins}代幣 · ${cleared ? st.rewardGems : st.rewardGems + st.firstClearGems}結晶</span>
        </div>
      </div>
      <span class="story-play-tag">出擊 →</span>
    `;
    row.addEventListener('click', () => startBattle('story', st));
    list.appendChild(row);
  }
}

function renderArmory() {
  const s = store.state;
  const fl = getFlashlightStats(s.flashlightLevel);
  const eqCount = store.getEquippedOptics().length;

  $('armory-coins').textContent = s.coins;
  $('armory-fl-title').textContent = `白光圓周電筒 Lv.${fl.level}`;
  $('armory-fl-dps').textContent = `${fl.dps}`;
  $('armory-fl-bat').textContent = `${fl.battery}s`;
  $('armory-equip-count').textContent = `${eqCount} / 6`;

  const upBtn = $('btn-upgrade-flashlight');
  if (fl.level >= 20) {
    upBtn.textContent = '已滿級';
    upBtn.disabled = true;
  } else {
    upBtn.textContent = `升級 (${fl.upgradeCost} 代幣)`;
    upBtn.disabled = s.coins < fl.upgradeCost;
  }

  const invEl = $('armory-inventory');
  invEl.innerHTML = '';
  for (const item of s.inventory) {
    const spec = OPTIC_TYPES[item.type];
    const r = RARITIES[item.rarity] || RARITIES.R;
    const mult = getOpticPowerMultiplier(item.rarity, item.level).toFixed(2);
    const upCost = getOpticUpgradeCost(item.rarity, item.level);

    const card = document.createElement('div');
    card.className = `inv-card ${item.equipped ? 'equipped' : ''}`;
    card.innerHTML = `
      <div class="inv-icon">${opticIconSVG(item.type)}</div>
      <div class="inv-info">
        <div class="inv-title-row">
          <span class="rarity-tag" style="color:${r.color};background:${r.bg}">${r.label}</span>
          <span class="inv-name">${spec.name}</span>
          <span class="inv-lv mono">Lv.${item.level} · ×${mult}</span>
        </div>
        <div class="inv-desc">${spec.desc}</div>
      </div>
      <div class="inv-btns">
        <button class="inv-btn ${item.equipped ? 'is-eq' : ''}" data-action="equip">${item.equipped ? '已上陣' : '裝備'}</button>
        <button class="inv-btn up-btn" data-action="upgrade" ${item.level >= 15 ? 'disabled' : ''}>
          ${item.level >= 15 ? 'MAX' : `升Lv (${upCost})`}
        </button>
      </div>
    `;
    card.querySelector('[data-action="equip"]').addEventListener('click', () => {
      const res = store.toggleEquip(item.uid);
      if (!res.ok) showToast(res.reason);
      else {
        sound.playPlace();
        renderArmory();
      }
    });
    card.querySelector('[data-action="upgrade"]').addEventListener('click', () => {
      const res = store.upgradeOptic(item.uid);
      if (!res.ok) showToast(res.reason);
      else {
        sound.playPlace();
        showToast(`${spec.name} 升至 Lv.${res.item.level}！`);
        renderArmory();
      }
    });
    invEl.appendChild(card);
  }
}

function renderGacha(pullResults = null) {
  const s = store.state;
  $('gacha-gems').textContent = s.gems;
  $('gacha-pity').textContent = `距離 SSR+ 保底還差 ${Math.max(1, 20 - s.gachaPitySSR)} 抽`;

  if (pullResults) {
    $('gacha-results-wrap').classList.remove('hidden');
    const grid = $('gacha-results');
    grid.innerHTML = '';
    pullResults.forEach((item, idx) => {
      const spec = OPTIC_TYPES[item.type];
      const r = RARITIES[item.rarity];
      const card = document.createElement('div');
      card.className = 'gacha-pull-card';
      card.style.animationDelay = `${idx * 45}ms`;
      card.style.borderColor = r.color;
      card.innerHTML = `
        <div class="inv-icon" style="width:36px;height:36px">${opticIconSVG(item.type)}</div>
        <div style="min-width:0">
          <span class="rarity-tag" style="color:${r.color};background:${r.bg}">${r.label}</span>
          <div style="font-size:13px;font-weight:800;margin-top:2px">${spec.name}</div>
        </div>
      `;
      grid.appendChild(card);
    });
  }
}

// ==================== BATTLE ENGINE & INTERACTION ====================
let renderer = null;
let battle = null;
let rafId = null;
let lastFrameTime = 0;

function startBattle(mode, config) {
  const isStory = mode === 'story';
  const flStats = getFlashlightStats(store.state.flashlightLevel);

  const batteryMax = isStory ? flStats.battery : config.battery;
  const beamDps = isStory ? flStats.dps : config.beamDps;

  // Build available tray items
  let trayItems = [];
  if (isStory) {
    trayItems = store.getEquippedOptics().map((item) => ({
      id: item.uid,
      type: item.type,
      rarity: item.rarity,
      level: item.level,
      placed: false,
    }));
  } else {
    trayItems = config.optics.map((o, idx) => ({
      id: `ch_${config.id}_${idx}`,
      type: o.type,
      rarity: 'STD',
      level: 1,
      placed: false,
    }));
  }

  battle = {
    mode,
    isStory,
    config,
    flashlightAngleDeg: config.startAngle ?? -90,
    beamOn: false,
    batteryMax,
    batteryLeft: batteryMax,
    beamDps,
    trayItems,
    placedOptics: [],
    selectedOpticId: null,
    invalidOpticId: null,
    monsters: config.monsters.map((m) => ({
      ...m,
      maxHp: m.hp,
      hitFlash: 0,
      reflectFlash: 0,
      popupCooldown: 0,
    })),
    obstacles: config.obstacles.map((o) => ({ ...o })),
    rayResult: null,
    particles: [],
    popups: [],
    ended: false,
    drag: null, // { mode: 'flashlight' | 'optic' | 'rotate', opticId, offsetX, offsetY }
  };

  navigate('battle');
  if (!renderer) {
    renderer = new ArenaRenderer($('arena-canvas'));
  } else {
    renderer.resize();
  }

  // Update Battle HUD text
  $('battle-stage-title').textContent = isStory
    ? `故事 ${config.code} · ${config.name}`
    : `挑戰 ${String(config.id).padStart(2, '0')} · ${config.name}`;
  $('battle-stage-sub').textContent = isStory
    ? `電筒 Lv.${flStats.level} (${flStats.dps} DPS) · 可隨時關燈調鏡`
    : config.subtitle;

  updateBattleUI();
  startBattleLoop();
}

function stopBattleLoop() {
  sound.stopBeamHum();
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function startBattleLoop() {
  stopBattleLoop();
  lastFrameTime = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    if (battle && currentView === 'battle') {
      updateBattleSimulation(dt, now);
      renderer.render({
        time: now,
        flashlightAngleDeg: battle.flashlightAngleDeg,
        beamOn: battle.beamOn,
        batteryRatio: battle.batteryLeft / battle.batteryMax,
        optics: battle.placedOptics,
        selectedOpticId: battle.selectedOpticId,
        invalidOpticId: battle.invalidOpticId,
        monsters: battle.monsters,
        obstacles: battle.obstacles,
        rayResult: battle.rayResult,
        particles: battle.particles,
        popups: battle.popups,
        isStoryMode: battle.isStory,
      });
    }
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
}

function spawnParticles(x, y, hexColor, count = 4, speed = 65) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.35 + Math.random() * 0.85);
    battle.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: 1.8 + Math.random() * 2.4,
      color: hexColor,
      life: 0.25 + Math.random() * 0.3,
      maxLife: 0.55,
    });
  }
}

function spawnPopup(x, y, text, color) {
  battle.popups.push({ x, y, text, color, life: 0.85 });
}

function updateBattleSimulation(dt, now) {
  // Decay flashes & cooldowns
  for (const m of battle.monsters) {
    m.hitFlash = Math.max(0, m.hitFlash - dt * 4);
    m.reflectFlash = Math.max(0, m.reflectFlash - dt * 4);
    m.popupCooldown = Math.max(0, m.popupCooldown - dt);
  }

  // Update particles
  for (let i = battle.particles.length - 1; i >= 0; i--) {
    const p = battle.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= dt;
    if (p.life <= 0) battle.particles.splice(i, 1);
  }

  // Update floating popups
  for (let i = battle.popups.length - 1; i >= 0; i--) {
    const pop = battle.popups[i];
    pop.y -= 24 * dt;
    pop.life -= dt;
    if (pop.life <= 0) battle.popups.splice(i, 1);
  }

  if (battle.ended) return;

  if (battle.beamOn) {
    // Drain battery
    battle.batteryLeft = Math.max(0, battle.batteryLeft - dt);

    // Run real-time optical ray trace
    battle.rayResult = traceOpticalSystem({
      flashlightAngleDeg: battle.flashlightAngleDeg,
      optics: battle.placedOptics,
      monsters: battle.monsters,
      obstacles: battle.obstacles,
      isStoryMode: battle.isStory,
    });

    // Apply damage from hits
    for (const hit of battle.rayResult.hits) {
      const m = battle.monsters.find((x) => x.id === hit.monsterId);
      if (!m || m.hp <= 0) continue;

      const { multiplier, type, label } = hit.interaction;
      const rayHex = (COLORS[hit.color] || COLORS.white).hex;

      if (type === 'reflect') {
        m.reflectFlash = 1;
        if (Math.random() < 0.35) spawnParticles(hit.x, hit.y, rayHex, 1, 50);
        if (m.popupCooldown <= 0) {
          spawnPopup(m.x, m.y - m.r - 12, label, COLORS[m.color].hex);
          m.popupCooldown = 0.7;
        }
      } else {
        const dmg = battle.beamDps * hit.intensity * multiplier * dt;
        m.hp = Math.max(0, m.hp - dmg);
        m.hitFlash = type === 'weak_white' ? 0.35 : 1;

        if (Math.random() < (type === 'crit' ? 0.55 : 0.28)) {
          spawnParticles(hit.x, hit.y, rayHex, type === 'crit' ? 2 : 1, 70);
        }

        if (m.popupCooldown <= 0 && (type === 'crit' || type === 'weak_white')) {
          spawnPopup(
            m.x,
            m.y - m.r - 12,
            label,
            type === 'crit' ? '#fde047' : '#cbd5e1'
          );
          m.popupCooldown = 0.8;
        }

        if (m.hp <= 0) {
          sound.playMonsterKill();
          spawnParticles(m.x, m.y, COLORS[m.color].hex, 24, 130);
          spawnPopup(m.x, m.y, '擊破！', '#34d399');
        }
      }
    }

    updateBatteryHUD();

    // Check win condition (all monsters defeated!)
    const allDead = battle.monsters.every((m) => m.hp <= 0);
    if (allDead) {
      handleBattleVictory();
      return;
    }

    // Check battery depleted
    if (battle.batteryLeft <= 0) {
      handleBattleDefeat();
      return;
    }
  }
}

function setBeamState(on) {
  if (!battle || battle.ended) return;
  if (on && battle.batteryLeft <= 0) return;

  battle.beamOn = on;
  sound.playSwitch(on);
  if (on) {
    battle.selectedOpticId = null; // Hide edit handles while firing
    sound.startBeamHum();
  } else {
    battle.rayResult = null;
    sound.stopBeamHum();
  }
  updateBattleUI();
}

function handleBattleVictory() {
  battle.ended = true;
  battle.beamOn = false;
  sound.stopBeamHum();
  sound.playVictory();
  updateBattleUI();

  const remRatio = battle.batteryLeft / battle.batteryMax;
  const stars = remRatio >= 0.35 ? 3 : remRatio >= 0.15 ? 2 : 1;

  if (!battle.isStory) {
    const res = store.recordChallengeWin(battle.config.id, stars);
    const nextLv = CHALLENGE_LEVELS.find((l) => l.id === battle.config.id + 1);
    const body = `
      <div style="text-align:center;font-size:26px;color:#fbbf24;letter-spacing:4px;margin-bottom:6px">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <p>所有怪獸已吸收光能消滅！</p>
      <div class="modal-highlight mono">
        剩餘電量：${battle.batteryLeft.toFixed(2)}s / ${battle.batteryMax.toFixed(1)}s (${Math.round(remRatio * 100)}%)
        ${res.bonusGems > 0 ? `<br/>首次通關獎勵：+${res.bonusGems} 稜鏡結晶` : ''}
      </div>
    `;
    const actions = [
      { label: '返回關卡', onClick: () => navigate('challenge-map') },
      { label: '再挑戰', onClick: () => startBattle('challenge', battle.config) },
    ];
    if (nextLv) {
      actions.push({ label: '下一關 →', primary: true, onClick: () => startBattle('challenge', nextLv) });
    }
    openModal(`挑戰 ${String(battle.config.id).padStart(2, '0')} 通關！`, body, actions);
  } else {
    const res = store.recordStoryWin(battle.config);
    const nextSt = STORY_STAGES.find((s) => s.id === battle.config.id + 1);
    const body = `
      <p>成功肅清 ${battle.config.code}「${battle.config.name}」！</p>
      <div class="modal-highlight mono">
        剩餘電量：${battle.batteryLeft.toFixed(2)}s<br/>
        獲得光學代幣：+${res.coins}<br/>
        獲得稜鏡結晶：+${res.gems}${res.isFirst ? '（含首通獎勵！）' : ''}
      </div>
    `;
    const actions = [
      { label: '工坊升級', onClick: () => navigate('armory') },
      { label: '去抽蛋', onClick: () => navigate('gacha') },
    ];
    if (nextSt) {
      actions.push({ label: `下一關 ${nextSt.code} →`, primary: true, onClick: () => startBattle('story', nextSt) });
    } else {
      actions.push({ label: '返回章節', primary: true, onClick: () => navigate('story-map') });
    }
    openModal('故事關卡勝利！', body, actions);
  }
}

function handleBattleDefeat() {
  battle.ended = true;
  battle.beamOn = false;
  sound.stopBeamHum();
  sound.playDefeat();
  updateBattleUI();

  const aliveCount = battle.monsters.filter((m) => m.hp > 0).length;
  const extraHint = battle.isStory
    ? '故事模式電量有限，建議升級白光電筒、抽取更高階（SR/SSR/UR）鏡片，或用「關燈調位」分段擊殺！'
    : '試下善用「開燈 → 關燈改鏡／轉電筒 → 再開燈」，或者用凸透鏡／互補色（例如藍光打黃怪 ×1.5）提升輸出！';

  const body = `
    <p>電筒電力已耗盡，場上仍有 <strong>${aliveCount}</strong> 隻怪獸存活。</p>
    <div class="modal-highlight">${extraHint}</div>
  `;
  const actions = battle.isStory
    ? [
        { label: '工坊強化', onClick: () => navigate('armory') },
        { label: '光學抽蛋', onClick: () => navigate('gacha') },
        { label: '重新挑戰', primary: true, onClick: () => startBattle('story', battle.config) },
      ]
    : [
        { label: '返回關卡', onClick: () => navigate('challenge-map') },
        { label: '重新佈陣', primary: true, onClick: () => startBattle('challenge', battle.config) },
      ];
  openModal('電力耗盡！', body, actions);
}

function updateBatteryHUD() {
  if (!battle) return;
  const ratio = Math.max(0, battle.batteryLeft / battle.batteryMax);
  const fill = $('battle-battery-fill');
  fill.style.width = `${(ratio * 100).toFixed(1)}%`;
  fill.classList.toggle('warn', ratio <= 0.4 && ratio > 0.18);
  fill.classList.toggle('low', ratio <= 0.18);
  $('battle-battery-text').textContent = `${battle.batteryLeft.toFixed(1)}s / ${battle.batteryMax.toFixed(1)}s`;
  const normDeg = ((Math.round(battle.flashlightAngleDeg) % 360) + 360) % 360;
  $('battle-angle-readout').textContent = `電筒 ${normDeg}°`;
}

function updateBattleUI() {
  if (!battle) return;
  updateBatteryHUD();

  // Power button state
  const pBtn = $('btn-power-toggle');
  const pLabel = $('power-btn-label');
  const statusPill = $('battle-status-pill');

  if (battle.beamOn) {
    pBtn.className = 'power-btn power-on';
    pLabel.textContent = '關燈調整（暫停耗電）';
    statusPill.textContent = '發射中：耗電燒灼怪獸（可隨時關燈改位）';
    statusPill.classList.add('firing');
  } else {
    pBtn.className = 'power-btn power-off';
    pLabel.textContent =
      battle.batteryLeft < battle.batteryMax
        ? '再開電筒射擊（續耗電力）'
        : '開燈射擊（消耗電力）';
    statusPill.textContent = '佈陣模式：拖動外圈電筒、擺鏡及調角度';
    statusPill.classList.remove('firing');
  }

  // Fine-tune bar
  const ftBar = $('finetune-bar');
  const sel = !battle.beamOn && battle.placedOptics.find((o) => o.id === battle.selectedOpticId);
  if (sel) {
    ftBar.classList.remove('hidden');
    const spec = OPTIC_TYPES[sel.type];
    const deg = ((Math.round((sel.angle * 180) / Math.PI) % 360) + 360) % 360;
    $('ft-name').textContent = `${spec.name}${battle.isStory ? ` (${sel.rarity} Lv.${sel.level})` : ''}`;
    $('ft-deg').textContent = `${deg}°`;
    $('ft-slider').value = deg;
  } else {
    ftBar.classList.add('hidden');
  }

  // Optics Tray
  const tray = $('optics-tray');
  tray.innerHTML = '';
  if (battle.trayItems.length === 0) {
    tray.innerHTML = `<div class="tray-empty">${
      battle.isStory
        ? '尚未裝備鏡片！請返回「光學工坊」裝備鏡片'
        : '本關無需鏡片 — 直接拖動外圈白光電筒瞄準圓心！'
    }</div>`;
    return;
  }

  for (const t of battle.trayItems) {
    const spec = OPTIC_TYPES[t.type];
    const isSel = battle.selectedOpticId === t.id;
    const r = RARITIES[t.rarity];
    const btn = document.createElement('button');
    btn.className = `tray-item ${t.placed ? 'placed' : ''} ${isSel ? 'selected' : ''}`;
    btn.innerHTML = `
      ${opticIconSVG(t.type)}
      <span class="tray-item-name">${spec.short}</span>
      <span class="tray-item-meta">${
        battle.isStory
          ? `<span style="color:${r.color}">${r.label}</span> Lv.${t.level}`
          : t.placed
          ? '已放置'
          : '點擊擺放'
      }</span>
    `;
    btn.addEventListener('click', () => {
      if (battle.beamOn) {
        showToast('請先撳「關燈調整」再擺放或移動鏡片');
        return;
      }
      if (t.placed) {
        battle.selectedOpticId = t.id;
        updateBattleUI();
        return;
      }
      placeOpticFromTray(t);
    });
    tray.appendChild(btn);
  }
}

function isValidOpticPosition(x, y, ignoreOpticId = null) {
  if (Math.hypot(x, y) > ARENA_RADIUS - 26) return false;
  for (const obs of battle.obstacles) {
    if (Math.hypot(x - obs.x, y - obs.y) < obs.r + 22) return false;
  }
  for (const m of battle.monsters) {
    if (m.hp <= 0) continue;
    if (Math.hypot(x - m.x, y - m.y) < m.r + 22) return false;
  }
  for (const opt of battle.placedOptics) {
    if (opt.id === ignoreOpticId) continue;
    if (Math.hypot(x - opt.x, y - opt.y) < 34) return false;
  }
  return true;
}

function findOpenSpawnSpot() {
  const candidates = [
    { x: 0, y: 0 },
    { x: -45, y: 0 },
    { x: 45, y: 0 },
    { x: 0, y: -45 },
    { x: 0, y: 45 },
    { x: -55, y: -55 },
    { x: 55, y: -55 },
    { x: -55, y: 55 },
    { x: 55, y: 55 },
    { x: 0, y: -95 },
    { x: 0, y: 95 },
    { x: -95, y: 0 },
    { x: 95, y: 0 },
  ];
  for (const c of candidates) {
    if (isValidOpticPosition(c.x, c.y)) return c;
  }
  // Spiral fallback
  for (let r = 20; r < ARENA_RADIUS - 35; r += 18) {
    for (let a = 0; a < Math.PI * 2; a += 0.5) {
      const cx = Math.cos(a) * r;
      const cy = Math.sin(a) * r;
      if (isValidOpticPosition(cx, cy)) return { x: cx, y: cy };
    }
  }
  return { x: 0, y: 0 };
}

function placeOpticFromTray(trayItem) {
  const pos = findOpenSpawnSpot();
  const placed = {
    id: trayItem.id,
    type: trayItem.type,
    rarity: trayItem.rarity,
    level: trayItem.level,
    x: pos.x,
    y: pos.y,
    angle: trayItem.type === 'plane_mirror' || trayItem.type === 'oneway_mirror' ? Math.PI / 4 : 0,
  };
  trayItem.placed = true;
  battle.placedOptics.push(placed);
  battle.selectedOpticId = placed.id;
  sound.playPlace();
  updateBattleUI();
}

function removeSelectedOptic() {
  if (!battle || battle.beamOn || !battle.selectedOpticId) return;
  const id = battle.selectedOpticId;
  battle.placedOptics = battle.placedOptics.filter((o) => o.id !== id);
  const t = battle.trayItems.find((x) => x.id === id);
  if (t) t.placed = false;
  battle.selectedOpticId = null;
  sound.playPlace();
  updateBattleUI();
}

function nudgeSelectedOptic(deltaDeg) {
  if (!battle || battle.beamOn || !battle.selectedOpticId) return;
  const opt = battle.placedOptics.find((o) => o.id === battle.selectedOpticId);
  if (!opt) return;
  opt.angle += (deltaDeg * Math.PI) / 180;
  updateBattleUI();
}

// ==================== CANVAS POINTER / TOUCH CONTROLS ====================
function setupCanvasInteractions() {
  const canvas = $('arena-canvas');

  canvas.addEventListener('pointerdown', (e) => {
    if (!battle || battle.ended) return;
    if (battle.beamOn) {
      showToast('發射中不可移動，請先撳「關燈調整」');
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    const pt = renderer.screenToWorld(e.clientX, e.clientY);

    // 1. Check orbit rotation handle of currently selected optic
    if (battle.selectedOpticId) {
      const sel = battle.placedOptics.find((o) => o.id === battle.selectedOpticId);
      if (sel) {
        const hx = sel.x + Math.cos(sel.angle) * ROTATE_HANDLE_DIST;
        const hy = sel.y + Math.sin(sel.angle) * ROTATE_HANDLE_DIST;
        if (Math.hypot(pt.x - hx, pt.y - hy) <= 22) {
          battle.drag = { mode: 'rotate', opticId: sel.id };
          return;
        }
      }
    }

    // 2. Check clicking/touching an existing placed optic
    for (let i = battle.placedOptics.length - 1; i >= 0; i--) {
      const opt = battle.placedOptics[i];
      if (Math.hypot(pt.x - opt.x, pt.y - opt.y) <= 30) {
        battle.selectedOpticId = opt.id;
        battle.drag = {
          mode: 'optic',
          opticId: opt.id,
          offsetX: opt.x - pt.x,
          offsetY: opt.y - pt.y,
          origX: opt.x,
          origY: opt.y,
        };
        updateBattleUI();
        return;
      }
    }

    // 3. Check flashlight carriage OR outer circular rim track (super easy to grab on phone!)
    const distFromCenter = Math.hypot(pt.x, pt.y);
    const flRad = (battle.flashlightAngleDeg * Math.PI) / 180;
    const flX = Math.cos(flRad) * (ARENA_RADIUS + 4);
    const flY = Math.sin(flRad) * (ARENA_RADIUS + 4);
    if (Math.hypot(pt.x - flX, pt.y - flY) <= 38 || distFromCenter >= ARENA_RADIUS - 26) {
      battle.selectedOpticId = null;
      battle.drag = { mode: 'flashlight' };
      battle.flashlightAngleDeg = (Math.atan2(pt.y, pt.x) * 180) / Math.PI;
      updateBattleUI();
      return;
    }

    // Tapped empty arena space -> deselect
    if (battle.selectedOpticId) {
      battle.selectedOpticId = null;
      updateBattleUI();
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!battle || !battle.drag || battle.beamOn) return;
    const pt = renderer.screenToWorld(e.clientX, e.clientY);

    if (battle.drag.mode === 'flashlight') {
      battle.flashlightAngleDeg = (Math.atan2(pt.y, pt.x) * 180) / Math.PI;
      updateBatteryHUD();
    } else if (battle.drag.mode === 'rotate') {
      const opt = battle.placedOptics.find((o) => o.id === battle.drag.opticId);
      if (opt) {
        opt.angle = Math.atan2(pt.y - opt.y, pt.x - opt.x);
        const deg = ((Math.round((opt.angle * 180) / Math.PI) % 360) + 360) % 360;
        $('ft-deg').textContent = `${deg}°`;
        $('ft-slider').value = deg;
      }
    } else if (battle.drag.mode === 'optic') {
      const opt = battle.placedOptics.find((o) => o.id === battle.drag.opticId);
      if (opt) {
        let nx = pt.x + battle.drag.offsetX;
        let ny = pt.y + battle.drag.offsetY;
        const d = Math.hypot(nx, ny);
        const maxR = ARENA_RADIUS - 28;
        if (d > maxR) {
          nx = (nx / d) * maxR;
          ny = (ny / d) * maxR;
        }
        opt.x = nx;
        opt.y = ny;
        battle.invalidOpticId = isValidOpticPosition(nx, ny, opt.id) ? null : opt.id;
      }
    }
  });

  const finishDrag = () => {
    if (!battle || !battle.drag) return;
    if (battle.drag.mode === 'optic') {
      const opt = battle.placedOptics.find((o) => o.id === battle.drag.opticId);
      if (opt && !isValidOpticPosition(opt.x, opt.y, opt.id)) {
        opt.x = battle.drag.origX;
        opt.y = battle.drag.origY;
        showToast('不可與障礙物、怪獸或其他鏡片重疊');
      } else {
        sound.playPlace();
      }
      battle.invalidOpticId = null;
    }
    battle.drag = null;
  };

  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);

  window.addEventListener('resize', () => {
    if (renderer && currentView === 'battle') renderer.resize();
  });
}

// ==================== WIRE UP ALL BUTTONS ====================
function initBindings() {
  // Home navigation
  $('btn-go-challenge').addEventListener('click', () => navigate('challenge-map'));
  $('btn-go-story').addEventListener('click', () => navigate('story-map'));
  $('btn-go-armory').addEventListener('click', () => navigate('armory'));
  $('btn-go-gacha').addEventListener('click', () => navigate('gacha'));

  $('btn-sound-home').addEventListener('click', () => {
    store.state.soundMuted = !store.state.soundMuted;
    store.save();
    renderHome();
  });

  $('btn-open-guide').addEventListener('click', () => showGuideModal());

  $('btn-demo-bonus').addEventListener('click', () => {
    store.addDemoBonus();
    sound.playGacha('SR');
    showToast('已領取 +1600 結晶、+1000 代幣！');
    renderHome();
  });

  $('btn-reset-save').addEventListener('click', () => {
    openModal('重設試玩存檔？', '<p>將會清空所有關卡進度、電筒等級與抽到的鏡片，回到初始狀態。</p>', [
      { label: '取消' },
      {
        label: '確認重設',
        primary: true,
        onClick: () => {
          store.resetSave();
          renderHome();
          showToast('已重設存檔');
        },
      },
    ]);
  });

  // Back buttons
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });

  // Story shortcuts
  $('btn-story-to-armory').addEventListener('click', () => navigate('armory'));
  $('btn-story-to-gacha').addEventListener('click', () => navigate('gacha'));

  // Armory flashlight upgrade
  $('btn-upgrade-flashlight').addEventListener('click', () => {
    const res = store.upgradeFlashlight();
    if (!res.ok) showToast(res.reason);
    else {
      sound.playGacha('SR');
      showToast(`白光電筒已升至 Lv.${res.newLevel}！`);
      renderArmory();
    }
  });

  // Gacha pulls
  const handlePull = (count) => {
    const res = store.pullGacha(count);
    if (!res.ok) {
      showToast(res.reason);
      return;
    }
    const rank = { UR: 4, SSR: 3, SR: 2, R: 1 };
    const best = res.results.reduce((a, b) => (rank[b.rarity] > rank[a.rarity] ? b : a), res.results[0]);
    sound.playGacha(best.rarity);
    renderGacha(res.results);
    if (best.rarity === 'UR' || best.rarity === 'SSR') {
      showToast(`抽中 ${best.rarity} ${OPTIC_TYPES[best.type].name}！`);
    }
  };
  $('btn-pull-1').addEventListener('click', () => handlePull(1));
  $('btn-pull-10').addEventListener('click', () => handlePull(10));
  $('btn-gacha-demo-gems').addEventListener('click', () => {
    store.addDemoBonus();
    sound.playPlace();
    renderGacha();
    showToast('已補充 +1600 試玩結晶！');
  });
  $('btn-gacha-to-armory').addEventListener('click', () => navigate('armory'));

  // Battle controls
  $('btn-battle-exit').addEventListener('click', () => {
    const dest = battle?.isStory ? 'story-map' : 'challenge-map';
    navigate(dest);
  });

  $('btn-battle-reset').addEventListener('click', () => {
    if (!battle) return;
    startBattle(battle.mode, battle.config);
    showToast('已重置本關電量與佈陣');
  });

  $('btn-battle-hint').addEventListener('click', () => showGuideModal(battle?.config?.hint));

  $('btn-power-toggle').addEventListener('click', () => {
    if (!battle || battle.ended) return;
    setBeamState(!battle.beamOn);
  });

  // Fine-tune angle controls
  $('ft-remove').addEventListener('click', removeSelectedOptic);
  $('ft-dec5').addEventListener('click', () => nudgeSelectedOptic(-5));
  $('ft-dec1').addEventListener('click', () => nudgeSelectedOptic(-1));
  $('ft-inc1').addEventListener('click', () => nudgeSelectedOptic(1));
  $('ft-inc5').addEventListener('click', () => nudgeSelectedOptic(5));
  $('ft-slider').addEventListener('input', (e) => {
    if (!battle || battle.beamOn || !battle.selectedOpticId) return;
    const opt = battle.placedOptics.find((o) => o.id === battle.selectedOpticId);
    if (!opt) return;
    const deg = Number(e.target.value);
    opt.angle = (deg * Math.PI) / 180;
    $('ft-deg').textContent = `${deg}°`;
  });

  // Modal backdrop click closes non-critical modal
  $('modal-overlay').addEventListener('click', (e) => {
    if (e.target === $('modal-overlay') && (!battle || !battle.ended)) {
      closeModal();
    }
  });
}

function showGuideModal(stageHint = null) {
  const hintBlock = stageHint
    ? `<div class="modal-highlight"><strong>本關提示：</strong>${stageHint}</div>`
    : '';
  const body = `
    ${hintBlock}
    <p><strong>1. 圓周電筒：</strong>沿住外圈拖動白光電筒，光束永遠射向圓心。</p>
    <p><strong>2. 顏色吸收法則：</strong>怪獸嘅顏色代表佢會<strong>反射同色光</strong>（0 傷兼反彈！），必須用<strong>其他顏色嘅光</strong>射佢先傷到；用<strong>互補色</strong>（例如藍／紫光打黃怪、紅光打綠怪）更可觸發 <strong>×1.5 互補暴擊</strong>！白光直射彩色怪只有微弱傷害，需要用<strong>三角鏡／六角鏡</strong>分光。</p>
    <p><strong>3. 開關節奏：</strong>擺好鏡先撳「開燈射擊」，期間隨時可以「關燈」暫停耗電、改鏡位或轉電筒再開燈！</p>
  `;
  openModal('光學法則與操作說明', body, [{ label: '明白', primary: true }]);
}

// ==================== BOOT ====================
initBindings();
setupCanvasInteractions();
renderHome();
