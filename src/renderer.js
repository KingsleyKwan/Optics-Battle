// Optics Battle — High-DPI Circular Tabletop Arena Canvas Renderer

import { ARENA_RADIUS, COLORS, OPTIC_TYPES, RARITIES } from './data.js';
import { getPolygonVertices } from './optics.js';

export const ROTATE_HANDLE_DIST = 44;

export class ArenaRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.size = 360;
    this.scale = 1;
    this.cx = 180;
    this.cy = 180;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const cssSize = Math.max(240, Math.min(rect.width, rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(cssSize * dpr);
    this.canvas.height = Math.round(cssSize * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.size = cssSize;
    this.cx = cssSize / 2;
    this.cy = cssSize / 2;
    // Leave margin around ARENA_RADIUS (200) for the circular rail & flashlight carriage
    this.scale = (cssSize * 0.435) / ARENA_RADIUS;
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.cx) / this.scale,
      y: (sy - this.cy) / this.scale,
    };
  }

  render(frame) {
    const {
      time,
      flashlightAngleDeg,
      beamOn,
      batteryRatio,
      optics,
      selectedOpticId,
      invalidOpticId,
      monsters,
      obstacles,
      rayResult,
      particles,
      popups,
      isStoryMode,
    } = frame;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.size, this.size);

    ctx.save();
    ctx.translate(this.cx, this.cy);
    ctx.scale(this.scale, this.scale);

    // 1. Dark room subtle outer halo & circular optical table surface
    this.drawTableSurface(ctx, beamOn);

    // 2. When OFF: subtle aiming dashed line from flashlight toward center
    if (!beamOn) {
      this.drawAimGuide(ctx, flashlightAngleDeg);
    }

    // 3. Obstacles (matte dark monolith pillars)
    for (const obs of obstacles) {
      this.drawObstacle(ctx, obs);
    }

    // 4. Glowing spectral light beams (when ON)
    if (beamOn && rayResult && rayResult.segments.length > 0) {
      this.drawBeams(ctx, rayResult.segments, time);
    }

    // 5. Placed Optical Components
    for (const opt of optics) {
      const lit = beamOn && rayResult?.opticActivations?.has(opt.id);
      const selected = !beamOn && opt.id === selectedOpticId;
      const invalid = opt.id === invalidOpticId;
      this.drawOptic(ctx, opt, { lit, selected, invalid, isStoryMode, time });
    }

    // 6. Monsters (color-coded + HP ring + reactive animation)
    for (const m of monsters) {
      if (m.hp <= 0) continue;
      this.drawMonster(ctx, m, time);
    }

    // 7. Hit sparks & death particles
    this.drawParticles(ctx, particles);

    // 8. Circular Metallic Rim Rail & Movable White-Light Flashlight Carriage
    this.drawRailAndFlashlight(ctx, flashlightAngleDeg, beamOn, batteryRatio, time);

    // 9. Floating combat feedback popups ("反射免疫", "互補暴擊", "需色光")
    this.drawPopups(ctx, popups);

    ctx.restore();
  }

  drawTableSurface(ctx, beamOn) {
    // Outer soft drop shadow
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS + 14, 0, Math.PI * 2);
    ctx.fillStyle = '#06080c';
    ctx.fill();

    // Matte obsidian optical table surface (gets slightly deeper when lights are OFF for laser pop!)
    const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, ARENA_RADIUS);
    if (beamOn) {
      grad.addColorStop(0, '#101621');
      grad.addColorStop(0.72, '#0a0e15');
      grad.addColorStop(1, '#070a10');
    } else {
      grad.addColorStop(0, '#161e2b');
      grad.addColorStop(0.75, '#0f151f');
      grad.addColorStop(1, '#0b0f17');
    }
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle concentric optical bench calibration rings
    ctx.strokeStyle = beamOn ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.065)';
    ctx.lineWidth = 1;
    for (const r of [65, 130]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center optical crosshair dot (helps player see exact center where flashlight always aims!)
    ctx.strokeStyle = beamOn ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.moveTo(0, -7);
    ctx.lineTo(0, 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = beamOn ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.35)';
    ctx.fill();

    ctx.restore();
  }

  drawAimGuide(ctx, angleDeg) {
    const rad = (angleDeg * Math.PI) / 180;
    const sx = Math.cos(rad) * (ARENA_RADIUS - 6);
    const sy = Math.sin(rad) * (ARENA_RADIUS - 6);
    const ex = -Math.cos(rad) * (ARENA_RADIUS - 6);
    const ey = -Math.sin(rad) * (ARENA_RADIUS - 6);

    ctx.save();
    ctx.setLineDash([6, 7]);
    ctx.lineWidth = 1.6;
    const grad = ctx.createLinearGradient(sx, sy, ex, ey);
    grad.addColorStop(0, 'rgba(240, 248, 255, 0.52)');
    grad.addColorStop(0.5, 'rgba(240, 248, 255, 0.22)');
    grad.addColorStop(1, 'rgba(240, 248, 255, 0.06)');
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.restore();
  }

  drawObstacle(ctx, obs) {
    ctx.save();
    // Base shadow
    ctx.beginPath();
    ctx.arc(obs.x, obs.y + 3, obs.r + 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fill();

    // Matte dark monolith pillar with beveled rim
    const grad = ctx.createRadialGradient(
      obs.x - obs.r * 0.3,
      obs.y - obs.r * 0.3,
      obs.r * 0.1,
      obs.x,
      obs.y,
      obs.r
    );
    grad.addColorStop(0, '#363f4e');
    grad.addColorStop(0.65, '#202631');
    grad.addColorStop(1, '#141922');

    ctx.beginPath();
    ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 2;
    ctx.strokeStyle = '#475569';
    ctx.stroke();

    // Subtle matte block hatch inside
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(obs.x, obs.y, obs.r * 0.58, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  drawBeams(ctx, segments, time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const pulse = 0.94 + Math.sin(time * 0.014) * 0.06;

    for (const seg of segments) {
      const c = COLORS[seg.color] || COLORS.white;
      const alpha = Math.min(1, 0.35 + seg.intensity * 0.45) * pulse;
      const w = Math.max(1.8, seg.width * Math.min(1.45, 0.72 + seg.intensity * 0.32));

      // Wide ambient dispersion bloom
      ctx.strokeStyle = c.hex;
      ctx.globalAlpha = Math.min(0.24, alpha * 0.28);
      ctx.lineWidth = w * 4.4;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Medium saturated glow
      ctx.globalAlpha = Math.min(0.65, alpha * 0.65);
      ctx.lineWidth = w * 2.0;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();

      // Bright crisp inner core
      ctx.strokeStyle = seg.color === 'white' ? '#ffffff' : '#ffffff';
      ctx.globalAlpha = Math.min(0.92, alpha * 0.85);
      ctx.lineWidth = Math.max(1.1, w * 0.58);
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawOptic(ctx, opt, { lit, selected, invalid, isStoryMode, time }) {
    const spec = OPTIC_TYPES[opt.type];
    if (!spec) return;

    ctx.save();
    ctx.translate(opt.x, opt.y);

    // Selection aura & orbit rotation handle (only in OFF / edit mode)
    if (selected) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, spec.radius + 10, 0, Math.PI * 2);
      ctx.strokeStyle = invalid ? '#ef4444' : 'rgba(248, 250, 252, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbit rotation knob along optic angle
      const hx = Math.cos(opt.angle) * ROTATE_HANDLE_DIST;
      const hy = Math.sin(opt.angle) * ROTATE_HANDLE_DIST;
      ctx.beginPath();
      ctx.moveTo(Math.cos(opt.angle) * (spec.radius + 10), Math.sin(opt.angle) * (spec.radius + 10));
      ctx.lineTo(hx, hy);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(hx, hy, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      // Tiny rotate arrow glyph
      ctx.beginPath();
      ctx.arc(hx, hy, 4.5, 0.3, Math.PI * 1.6);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    } else if (invalid) {
      ctx.beginPath();
      ctx.arc(0, 0, spec.radius + 6, 0, Math.PI * 2);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Rarity subtle base ring in Story Mode
    if (isStoryMode && opt.rarity && RARITIES[opt.rarity]) {
      const rColor = RARITIES[opt.rarity].color;
      ctx.beginPath();
      ctx.arc(0, 0, spec.radius + 3, 0, Math.PI * 2);
      ctx.strokeStyle = rColor;
      ctx.globalAlpha = lit ? 0.55 : 0.25;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.rotate(opt.angle);

    if (opt.type === 'plane_mirror') {
      const h = spec.halfLen;
      // Dark metallic backing
      ctx.fillStyle = '#334155';
      ctx.fillRect(-h, 0, h * 2, 6);
      // Bright silver reflective surface
      ctx.fillStyle = lit ? '#ffffff' : '#e2e8f0';
      ctx.fillRect(-h, -3.5, h * 2, 4);
      // Back hatch ticks
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.2;
      for (let x = -h + 5; x <= h - 5; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, 6);
        ctx.lineTo(x - 3, 10);
        ctx.stroke();
      }
    } else if (opt.type === 'oneway_mirror') {
      const h = spec.halfLen;
      // Semi-transparent dichroic pane
      ctx.fillStyle = lit ? 'rgba(125, 211, 252, 0.72)' : 'rgba(125, 211, 252, 0.35)';
      ctx.fillRect(-h, -3, h * 2, 6);
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-h, -3, h * 2, 6);
      // Small front-side indicator triangle (splits on this side)
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(-4, -4);
      ctx.lineTo(4, -4);
      ctx.closePath();
      ctx.fill();
    } else if (opt.type === 'convex_lens') {
      const h = spec.halfLen;
      ctx.beginPath();
      ctx.moveTo(-h, 0);
      ctx.quadraticCurveTo(0, -13, h, 0);
      ctx.quadraticCurveTo(0, 13, -h, 0);
      ctx.closePath();
      ctx.fillStyle = lit ? 'rgba(186, 230, 253, 0.55)' : 'rgba(148, 210, 255, 0.24)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = lit ? '#ffffff' : '#93c5fd';
      ctx.stroke();
      // Inner specular highlight
      ctx.beginPath();
      ctx.moveTo(-h * 0.55, -2.5);
      ctx.quadraticCurveTo(0, -7, h * 0.55, -2.5);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    } else if (opt.type === 'concave_lens') {
      const h = spec.halfLen;
      ctx.beginPath();
      ctx.moveTo(-h, -9);
      ctx.quadraticCurveTo(0, -2.5, h, -9);
      ctx.lineTo(h, 9);
      ctx.quadraticCurveTo(0, 2.5, -h, 9);
      ctx.closePath();
      ctx.fillStyle = lit ? 'rgba(167, 243, 208, 0.5)' : 'rgba(110, 231, 183, 0.22)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = lit ? '#ffffff' : '#6ee7b7';
      ctx.stroke();
    } else if (opt.type === 'concave_mirror') {
      const h = spec.halfLen;
      // Curved dark backing
      ctx.beginPath();
      ctx.moveTo(-h, -7);
      ctx.quadraticCurveTo(0, 9, h, -7);
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#334155';
      ctx.lineCap = 'round';
      ctx.stroke();
      // Bright inner reflective bowl
      ctx.beginPath();
      ctx.moveTo(-h, -8);
      ctx.quadraticCurveTo(0, 7, h, -8);
      ctx.lineWidth = 3;
      ctx.strokeStyle = lit ? '#fef08a' : '#f1f5f9';
      ctx.stroke();
    } else if (opt.type === 'convex_mirror') {
      const h = spec.halfLen;
      // Curved dark backing
      ctx.beginPath();
      ctx.moveTo(-h, 7);
      ctx.quadraticCurveTo(0, -9, h, 7);
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#334155';
      ctx.lineCap = 'round';
      ctx.stroke();
      // Bright outer domed mirror
      ctx.beginPath();
      ctx.moveTo(-h, 5);
      ctx.quadraticCurveTo(0, -11, h, 5);
      ctx.lineWidth = 3;
      ctx.strokeStyle = lit ? '#93c5fd' : '#f1f5f9';
      ctx.stroke();
    } else if (opt.type === 'prism') {
      const verts = getPolygonVertices(0, 0, spec.radius, 0, 3);
      ctx.beginPath();
      ctx.moveTo(verts[0].x, verts[0].y);
      ctx.lineTo(verts[1].x, verts[1].y);
      ctx.lineTo(verts[2].x, verts[2].y);
      ctx.closePath();

      const grad = ctx.createLinearGradient(-spec.radius, -spec.radius, spec.radius, spec.radius);
      if (lit) {
        grad.addColorStop(0, 'rgba(255, 80, 100, 0.45)');
        grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.55)');
        grad.addColorStop(1, 'rgba(70, 175, 255, 0.48)');
      } else {
        grad.addColorStop(0, 'rgba(226, 232, 240, 0.28)');
        grad.addColorStop(1, 'rgba(148, 163, 184, 0.14)');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = lit ? '#ffffff' : '#cbd5e1';
      ctx.stroke();

      // Orientation vertex marker so rotation direction is super intuitive
      ctx.beginPath();
      ctx.arc(verts[0].x * 0.55, verts[0].y * 0.55, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    } else if (opt.type === 'hex_prism') {
      const verts = getPolygonVertices(0, 0, spec.radius, 0, 6);
      ctx.beginPath();
      verts.forEach((v, idx) => (idx === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
      ctx.closePath();

      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, spec.radius);
      if (lit) {
        const hueShift = (time * 0.12) % 360;
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.55, `hsla(${hueShift}, 95%, 65%, 0.58)`);
        grad.addColorStop(1, `hsla(${(hueShift + 140) % 360}, 90%, 60%, 0.35)`);
      } else {
        grad.addColorStop(0, 'rgba(241, 245, 249, 0.38)');
        grad.addColorStop(1, 'rgba(148, 163, 184, 0.16)');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = lit ? '#ffffff' : '#e2e8f0';
      ctx.stroke();

      // Internal crystal facet lines
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(verts[i].x, verts[i].y);
        ctx.lineTo(verts[i + 3].x, verts[i + 3].y);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  drawMonster(ctx, m, time) {
    const c = COLORS[m.color] || COLORS.yellow;
    const hitShake = m.hitFlash > 0 ? Math.sin(time * 0.08) * 2.4 : 0;
    const mx = m.x + hitShake;
    const my = m.y;
    const hpRatio = Math.max(0, m.hp / m.maxHp);

    ctx.save();
    ctx.translate(mx, my);

    // Subtle colored ground aura
    const aura = ctx.createRadialGradient(0, 0, m.r * 0.3, 0, 0, m.r * 1.65);
    aura.addColorStop(0, c.glow);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.globalAlpha = m.hitFlash > 0 ? 0.65 : 0.28;
    ctx.beginPath();
    ctx.arc(0, 0, m.r * 1.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Boss crown / spiked silhouette
    const breathe = 1 + Math.sin(time * 0.004 + m.x) * 0.035;
    ctx.save();
    ctx.scale(breathe, breathe);

    const spikes = m.isBoss ? 10 : 7;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i * Math.PI) / spikes + time * 0.0005;
      const rad = i % 2 === 0 ? m.r * 1.03 : m.r * 0.84;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const bodyGrad = ctx.createRadialGradient(-m.r * 0.25, -m.r * 0.25, 2, 0, 0, m.r);
    if (m.hitFlash > 0) {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(1, c.hex);
    } else if (m.color === 'shadow') {
      bodyGrad.addColorStop(0, '#525d70');
      bodyGrad.addColorStop(1, '#1c212b');
    } else {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(0.28, c.hex);
      bodyGrad.addColorStop(1, '#111622');
    }
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.lineWidth = m.reflectFlash > 0 ? 3.5 : 2;
    ctx.strokeStyle = m.reflectFlash > 0 ? '#ffffff' : c.hex;
    ctx.stroke();

    // Monster expressive eyes
    const eyeY = -m.r * 0.12;
    const eyeOff = m.r * 0.28;
    ctx.fillStyle = '#0b0f17';
    if (m.hitFlash > 0) {
      // Squinting > < eyes when taking burn damage!
      ctx.strokeStyle = '#0b0f17';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-eyeOff - 3, eyeY - 3);
      ctx.lineTo(-eyeOff + 2, eyeY);
      ctx.lineTo(-eyeOff - 3, eyeY + 3);
      ctx.moveTo(eyeOff + 3, eyeY - 3);
      ctx.lineTo(eyeOff - 2, eyeY);
      ctx.lineTo(eyeOff + 3, eyeY + 3);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-eyeOff, eyeY, m.r * 0.14, 0, Math.PI * 2);
      ctx.arc(eyeOff, eyeY, m.r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-eyeOff + 1, eyeY - 1, m.r * 0.055, 0, Math.PI * 2);
      ctx.arc(eyeOff + 1, eyeY - 1, m.r * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Circular HP Ring around monster
    const ringR = m.r + 6;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpRatio);
    ctx.strokeStyle = hpRatio > 0.4 ? '#f8fafc' : '#fb7185';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Clear color label pill below monster (e.g. "黃", "紅", "暗") so reflection rule is instant
    ctx.font = '700 10px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tagY = m.r + 16;
    const tagText = m.isBoss ? `BOSS·${c.short}` : c.short;
    const tagW = m.isBoss ? 48 : 22;
    ctx.fillStyle = 'rgba(10, 14, 22, 0.86)';
    ctx.beginPath();
    ctx.roundRect(-tagW / 2, tagY - 7.5, tagW, 15, 7);
    ctx.fill();
    ctx.strokeStyle = c.hex;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = m.color === 'shadow' ? '#cbd5e1' : c.hex;
    ctx.fillText(tagText, 0, tagY + 0.5);

    ctx.restore();
  }

  drawRailAndFlashlight(ctx, angleDeg, beamOn, batteryRatio, time) {
    ctx.save();

    // Outer circular track ring (inspired by the model-train circular rail in the IG Reel!)
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS + 4, 0, Math.PI * 2);
    ctx.strokeStyle = '#242d3d';
    ctx.lineWidth = 12;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS + 4, 0, Math.PI * 2);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS - 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Degree tick marks around the circular rail
    for (let deg = 0; deg < 360; deg += 15) {
      const r = (deg * Math.PI) / 180;
      const major = deg % 45 === 0;
      const r1 = ARENA_RADIUS + (major ? 10 : 7);
      const r2 = ARENA_RADIUS + 14;
      ctx.beginPath();
      ctx.moveTo(Math.cos(r) * r1, Math.sin(r) * r1);
      ctx.lineTo(Math.cos(r) * r2, Math.sin(r) * r2);
      ctx.strokeStyle = major ? 'rgba(226,232,240,0.45)' : 'rgba(148,163,184,0.22)';
      ctx.lineWidth = major ? 1.6 : 1;
      ctx.stroke();
    }

    // Flashlight carriage riding on the circular track, ALWAYS pointing inward toward (0,0)
    const rad = (angleDeg * Math.PI) / 180;
    const fx = Math.cos(rad) * (ARENA_RADIUS + 4);
    const fy = Math.sin(rad) * (ARENA_RADIUS + 4);

    ctx.translate(fx, fy);
    ctx.rotate(rad + Math.PI); // Local +X points directly to center (0,0)

    // Interactive grab halo when OFF
    if (!beamOn) {
      const pulseR = 23 + Math.sin(time * 0.005) * 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.26)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Flashlight chassis (sleek aluminum cylinder)
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = beamOn ? '#f8fafc' : '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-16, -11, 26, 22, 6);
    ctx.fill();
    ctx.stroke();

    // Battery indicator LED strip on flashlight body
    const ledColor = batteryRatio > 0.4 ? '#38bdf8' : batteryRatio > 0.18 ? '#fbbf24' : '#f43f5e';
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-11, -3, 14, 6);
    ctx.fillStyle = ledColor;
    ctx.fillRect(-11, -3, Math.max(0, 14 * batteryRatio), 6);

    // Emitter lens nozzle facing center
    ctx.fillStyle = beamOn ? '#ffffff' : '#cbd5e1';
    ctx.beginPath();
    ctx.roundRect(8, -8, 6, 16, 2);
    ctx.fill();

    if (beamOn) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const muzzle = ctx.createRadialGradient(13, 0, 1, 13, 0, 24);
      muzzle.addColorStop(0, 'rgba(255,255,255,0.95)');
      muzzle.addColorStop(0.5, 'rgba(220,240,255,0.45)');
      muzzle.addColorStop(1, 'rgba(220,240,255,0)');
      ctx.fillStyle = muzzle;
      ctx.beginPath();
      ctx.arc(13, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  drawParticles(ctx, particles) {
    if (!particles.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawPopups(ctx, popups) {
    if (!popups.length) return;
    ctx.save();
    ctx.font = '700 11px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    for (const pop of popups) {
      const a = Math.min(1, pop.life / 0.35);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(7, 10, 16, 0.72)';
      ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }
}
