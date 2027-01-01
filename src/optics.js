// Optics Battle — 2D Analytical Optical Ray-Tracing & Dispersion Engine

import { ARENA_RADIUS, OPTIC_TYPES, evaluateColorInteraction, getOpticPowerMultiplier } from './data.js';

const EPS = 1.6;
const MAX_DEPTH = 10;
const MAX_SEGMENTS = 185;
const MIN_INTENSITY = 0.08;

// Spectral colors emitted when white light passes through a prism
const PRISM_SPECTRUM = [
  { color: 'red',    angleOffset: -0.44, weight: 0.72 },
  { color: 'yellow', angleOffset: -0.22, weight: 0.72 },
  { color: 'green',  angleOffset:  0.00, weight: 0.74 },
  { color: 'blue',   angleOffset:  0.22, weight: 0.74 },
  { color: 'violet', angleOffset:  0.44, weight: 0.72 },
];

// Single-color refractive bend angle through prism (dispersion by wavelength)
const COLOR_PRISM_BEND = {
  red:    -0.28,
  orange: -0.18,
  yellow: -0.10,
  green:   0.04,
  blue:    0.18,
  violet:  0.30,
};

function norm(x, y) {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}

function dot(ax, ay, bx, by) {
  return ax * bx + ay * by;
}

function rotateVec(x, y, rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return { x: x * c - y * s, y: x * s + y * c };
}

function reflectVec(dx, dy, nx, ny) {
  const d = dot(dx, dy, nx, ny);
  return norm(dx - 2 * d * nx, dy - 2 * d * ny);
}

// Ray-Circle intersection: returns smallest t > EPS, or null
function intersectRayCircle(ox, oy, dx, dy, cx, cy, r) {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t1 = (-b - sq) / 2;
  const t2 = (-b + sq) / 2;
  if (t1 > EPS) return t1;
  if (t2 > EPS) return t2;
  return null;
}

// Ray-Arena inner boundary intersection (origin is inside or on boundary)
function intersectArenaWall(ox, oy, dx, dy, R) {
  const b = 2 * (ox * dx + oy * dy);
  const c = ox * ox + oy * oy - R * R;
  const disc = b * b - 4 * c;
  if (disc < 0) return R * 2;
  const t = (-b + Math.sqrt(disc)) / 2;
  return t > EPS ? t : R * 2;
}

// Ray-LineSegment intersection: segment from (ax,ay) to (bx,by)
function intersectRaySegment(ox, oy, dx, dy, ax, ay, bx, by) {
  const sx = bx - ax;
  const sy = by - ay;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-6) return null;
  const qpx = ax - ox;
  const qpy = ay - oy;
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * dy - qpy * dx) / denom;
  if (t > EPS && u >= 0 && u <= 1) {
    // Normal perpendicular to segment
    let nx = -sy;
    let ny = sx;
    const nLen = Math.hypot(nx, ny) || 1;
    nx /= nLen;
    ny /= nLen;
    // Track which side we hit (front = normal aligns against ray)
    const frontFace = dot(dx, dy, nx, ny) < 0;
    if (!frontFace) {
      nx = -nx;
      ny = -ny;
    }
    return { t, u, nx, ny, frontFace };
  }
  return null;
}

// Build polygon vertices for triangle (3) or hexagon (6)
export function getPolygonVertices(cx, cy, radius, angleRad, sides) {
  const verts = [];
  for (let i = 0; i < sides; i++) {
    const a = angleRad + (i * Math.PI * 2) / sides;
    verts.push({
      x: cx + Math.cos(a) * radius,
      y: cy + Math.sin(a) * radius,
    });
  }
  return verts;
}

function intersectRayPolygon(ox, oy, dx, dy, verts) {
  let best = null;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    const hit = intersectRaySegment(ox, oy, dx, dy, a.x, a.y, b.x, b.y);
    if (hit && (!best || hit.t < best.t)) {
      best = { ...hit, edgeIndex: i };
    }
  }
  return best;
}

function getOpticSegment(optic) {
  const spec = OPTIC_TYPES[optic.type];
  const half = spec.halfLen || 25;
  const cos = Math.cos(optic.angle);
  const sin = Math.sin(optic.angle);
  return {
    ax: optic.x - cos * half,
    ay: optic.y - sin * half,
    bx: optic.x + cos * half,
    by: optic.y + sin * half,
  };
}

/**
 * Traces all optical rays starting from the circular-rail flashlight aiming straight at (0,0).
 * Returns:
 *   segments: Array<{ x1, y1, x2, y2, color, intensity, width }>
 *   hits: Array<{ monsterId, x, y, color, intensity, interaction }>
 *   opticActivations: Set<string> (optic IDs hit by light for visual glow)
 */
export function traceOpticalSystem({
  flashlightAngleDeg,
  optics,
  monsters,
  obstacles,
  isStoryMode = false,
}) {
  const rad = (flashlightAngleDeg * Math.PI) / 180;
  // Flashlight sits on the circular rim and ALWAYS shoots toward the exact center (0, 0)
  const startX = Math.cos(rad) * (ARENA_RADIUS - 4);
  const startY = Math.sin(rad) * (ARENA_RADIUS - 4);
  const dirX = -Math.cos(rad);
  const dirY = -Math.sin(rad);

  const queue = [
    {
      ox: startX,
      oy: startY,
      dx: dirX,
      dy: dirY,
      color: 'white',
      intensity: 1.0,
      width: 5.5,
      depth: 0,
      lastOpticId: null,
    },
  ];

  const segments = [];
  const hits = [];
  const opticActivations = new Set();

  while (queue.length > 0 && segments.length < MAX_SEGMENTS) {
    const ray = queue.shift();
    if (ray.depth > MAX_DEPTH || ray.intensity < MIN_INTENSITY) continue;

    let closestT = intersectArenaWall(ray.ox, ray.oy, ray.dx, ray.dy, ARENA_RADIUS);
    let hitInfo = { kind: 'wall' };

    // 1. Obstacles
    for (const obs of obstacles) {
      if (obs.type === 'circle') {
        const t = intersectRayCircle(ray.ox, ray.oy, ray.dx, ray.dy, obs.x, obs.y, obs.r);
        if (t !== null && t < closestT) {
          closestT = t;
          hitInfo = { kind: 'obstacle', obj: obs };
        }
      }
    }

    // 2. Alive Monsters
    for (const m of monsters) {
      if (m.hp <= 0) continue;
      const t = intersectRayCircle(ray.ox, ray.oy, ray.dx, ray.dy, m.x, m.y, m.r);
      if (t !== null && t < closestT) {
        closestT = t;
        const hx = ray.ox + ray.dx * t;
        const hy = ray.oy + ray.dy * t;
        const n = norm(hx - m.x, hy - m.y);
        hitInfo = { kind: 'monster', obj: m, nx: n.x, ny: n.y };
      }
    }

    // 3. Placed Optical Components
    for (const opt of optics) {
      if (opt.id === ray.lastOpticId && ray.depth > 0) continue;
      const spec = OPTIC_TYPES[opt.type];
      if (!spec) continue;

      if (opt.type === 'prism' || opt.type === 'hex_prism') {
        const sides = opt.type === 'prism' ? 3 : 6;
        const verts = getPolygonVertices(opt.x, opt.y, spec.radius, opt.angle, sides);
        const h = intersectRayPolygon(ray.ox, ray.oy, ray.dx, ray.dy, verts);
        if (h && h.t < closestT) {
          closestT = h.t;
          hitInfo = { kind: 'optic', obj: opt, ...h };
        }
      } else {
        const seg = getOpticSegment(opt);
        const h = intersectRaySegment(ray.ox, ray.oy, ray.dx, ray.dy, seg.ax, seg.ay, seg.bx, seg.by);
        if (h && h.t < closestT) {
          closestT = h.t;
          hitInfo = { kind: 'optic', obj: opt, ...h };
        }
      }
    }

    const endX = ray.ox + ray.dx * closestT;
    const endY = ray.oy + ray.dy * closestT;

    segments.push({
      x1: ray.ox,
      y1: ray.oy,
      x2: endX,
      y2: endY,
      color: ray.color,
      intensity: ray.intensity,
      width: ray.width,
    });

    // Resolve interaction at hit point
    if (hitInfo.kind === 'monster') {
      const m = hitInfo.obj;
      const interaction = evaluateColorInteraction(ray.color, m.color);
      hits.push({
        monsterId: m.id,
        x: endX,
        y: endY,
        color: ray.color,
        intensity: ray.intensity,
        interaction,
      });

      // Physically accurate: if monster reflects this color, bounce the ray off!
      if (interaction.reflects && ray.depth < MAX_DEPTH) {
        const refl = reflectVec(ray.dx, ray.dy, hitInfo.nx, hitInfo.ny);
        queue.push({
          ox: endX + refl.x * EPS,
          oy: endY + refl.y * EPS,
          dx: refl.x,
          dy: refl.y,
          color: ray.color,
          intensity: ray.intensity * 0.72,
          width: Math.max(2.5, ray.width * 0.85),
          depth: ray.depth + 1,
          lastOpticId: null,
        });
      }
    } else if (hitInfo.kind === 'optic') {
      const opt = hitInfo.obj;
      opticActivations.add(opt.id);
      const spec = OPTIC_TYPES[opt.type];
      const tierMult = isStoryMode ? getOpticPowerMultiplier(opt.rarity, opt.level) : 1.0;
      // Efficiency scales cleanly with rarity & level in Story Mode, capped sensibly
      const eff = spec.baseEfficiency * Math.min(2.8, 0.85 + 0.15 * tierMult);
      const powerBoost = isStoryMode ? tierMult : 1.0;
      const nextDepth = ray.depth + 1;

      if (opt.type === 'plane_mirror') {
        const refl = reflectVec(ray.dx, ray.dy, hitInfo.nx, hitInfo.ny);
        queue.push({
          ox: endX + refl.x * EPS,
          oy: endY + refl.y * EPS,
          dx: refl.x,
          dy: refl.y,
          color: ray.color,
          intensity: Math.min(2.6, ray.intensity * Math.min(1.18, spec.baseEfficiency * (0.9 + 0.1 * powerBoost))),
          width: ray.width,
          depth: nextDepth,
          lastOpticId: opt.id,
        });
      } else if (opt.type === 'oneway_mirror') {
        // Front face: 50/50 split (transmit + reflect); Back face: one-way transmit only!
        const splitInt = Math.min(2.4, ray.intensity * 0.76 * (0.85 + 0.15 * powerBoost));
        // Transmitted ray
        queue.push({
          ox: endX + ray.dx * (EPS + 1),
          oy: endY + ray.dy * (EPS + 1),
          dx: ray.dx,
          dy: ray.dy,
          color: ray.color,
          intensity: hitInfo.frontFace ? splitInt : Math.min(2.4, ray.intensity * 0.96),
          width: Math.max(2.6, ray.width * 0.88),
          depth: nextDepth,
          lastOpticId: opt.id,
        });
        if (hitInfo.frontFace) {
          const refl = reflectVec(ray.dx, ray.dy, hitInfo.nx, hitInfo.ny);
          queue.push({
            ox: endX + refl.x * EPS,
            oy: endY + refl.y * EPS,
            dx: refl.x,
            dy: refl.y,
            color: ray.color,
            intensity: splitInt,
            width: Math.max(2.6, ray.width * 0.88),
            depth: nextDepth,
            lastOpticId: opt.id,
          });
        }
      } else if (opt.type === 'convex_lens') {
        // Focuses & amplifies beam power! Slight pull toward the lens optical axis
        const offsetFromCenter = (hitInfo.u - 0.5) * 2; // -1..1
        const bend = -offsetFromCenter * 0.22 * (hitInfo.frontFace ? 1 : -1);
        const dir = rotateVec(ray.dx, ray.dy, bend);
        queue.push({
          ox: endX + dir.x * (EPS + 1),
          oy: endY + dir.y * (EPS + 1),
          dx: dir.x,
          dy: dir.y,
          color: ray.color,
          intensity: Math.min(3.5, ray.intensity * spec.baseEfficiency * (0.75 + 0.25 * powerBoost)),
          width: Math.max(2.4, ray.width * 0.72), // narrower, brighter focused laser
          depth: nextDepth,
          lastOpticId: opt.id,
        });
      } else if (opt.type === 'concave_lens') {
        // Diverges into 3 fan beams
        const spreadAngles = [-0.26, 0, 0.26];
        const fanInt = Math.min(2.2, ray.intensity * 0.66 * (0.8 + 0.2 * powerBoost));
        for (const a of spreadAngles) {
          const dir = rotateVec(ray.dx, ray.dy, a);
          queue.push({
            ox: endX + dir.x * (EPS + 1),
            oy: endY + dir.y * (EPS + 1),
            dx: dir.x,
            dy: dir.y,
            color: ray.color,
            intensity: fanInt,
            width: Math.max(2.4, ray.width * 0.76),
            depth: nextDepth,
            lastOpticId: opt.id,
          });
        }
      } else if (opt.type === 'concave_mirror') {
        // Curved mirror: reflects with focus convergence + power boost (1.35x+)
        const offsetFromCenter = (hitInfo.u - 0.5) * 2;
        const curvedNormal = rotateVec(hitInfo.nx, hitInfo.ny, -offsetFromCenter * 0.16);
        const refl = reflectVec(ray.dx, ray.dy, curvedNormal.x, curvedNormal.y);
        queue.push({
          ox: endX + refl.x * EPS,
          oy: endY + refl.y * EPS,
          dx: refl.x,
          dy: refl.y,
          color: ray.color,
          intensity: Math.min(3.2, ray.intensity * spec.baseEfficiency * (0.78 + 0.22 * powerBoost)),
          width: Math.max(2.6, ray.width * 0.8),
          depth: nextDepth,
          lastOpticId: opt.id,
        });
      } else if (opt.type === 'convex_mirror') {
        // Wide-angle diverging mirror: reflects into 3 fanned rays
        const baseRefl = reflectVec(ray.dx, ray.dy, hitInfo.nx, hitInfo.ny);
        const spreads = [-0.30, 0, 0.30];
        const fanInt = Math.min(2.2, ray.intensity * 0.65 * (0.8 + 0.2 * powerBoost));
        for (const a of spreads) {
          const dir = rotateVec(baseRefl.x, baseRefl.y, a);
          queue.push({
            ox: endX + dir.x * EPS,
            oy: endY + dir.y * EPS,
            dx: dir.x,
            dy: dir.y,
            color: ray.color,
            intensity: fanInt,
            width: Math.max(2.4, ray.width * 0.76),
            depth: nextDepth,
            lastOpticId: opt.id,
          });
        }
      } else if (opt.type === 'prism') {
        // Emit dispersed beams from the prism center outward so angle tuning feels ultra-clean & predictable!
        // Base exit direction blends incident ray with prism orientation
        const prismDir = norm(Math.cos(opt.angle), Math.sin(opt.angle));
        // Blend forward direction with prism axis for intuitive rotation control
        const baseAngle = Math.atan2(ray.dy, ray.dx) + Math.sin(opt.angle - Math.atan2(ray.dy, ray.dx)) * 0.55;

        if (ray.color === 'white') {
          for (const band of PRISM_SPECTRUM) {
            const outRad = baseAngle + band.angleOffset;
            const outDir = { x: Math.cos(outRad), y: Math.sin(outRad) };
            // Exit from prism rim in that direction
            const ex = opt.x + outDir.x * (spec.radius + 1.5);
            const ey = opt.y + outDir.y * (spec.radius + 1.5);
            // Short internal crystal glow segment
            segments.push({
              x1: endX,
              y1: endY,
              x2: ex,
              y2: ey,
              color: band.color,
              intensity: ray.intensity * 0.55,
              width: 2.5,
            });
            queue.push({
              ox: ex,
              oy: ey,
              dx: outDir.x,
              dy: outDir.y,
              color: band.color,
              intensity: Math.min(2.6, ray.intensity * band.weight * eff),
              width: 3.6,
              depth: nextDepth,
              lastOpticId: opt.id,
            });
          }
        } else {
          // Monochromatic light bends according to wavelength + prism orientation
          const bend = (COLOR_PRISM_BEND[ray.color] || 0) + Math.sin(opt.angle - Math.atan2(ray.dy, ray.dx)) * 0.45;
          const outDir = rotateVec(ray.dx, ray.dy, bend);
          const ex = opt.x + outDir.x * (spec.radius + 1.5);
          const ey = opt.y + outDir.y * (spec.radius + 1.5);
          segments.push({
            x1: endX,
            y1: endY,
            x2: ex,
            y2: ey,
            color: ray.color,
            intensity: ray.intensity * 0.7,
            width: 3.0,
          });
          queue.push({
            ox: ex,
            oy: ey,
            dx: outDir.x,
            dy: outDir.y,
            color: ray.color,
            intensity: Math.min(2.6, ray.intensity * 0.92 * (0.85 + 0.15 * powerBoost)),
            width: ray.width,
            depth: nextDepth,
            lastOpticId: opt.id,
          });
        }
      } else if (opt.type === 'hex_prism') {
        // Multi-directional rainbow star-burst crystal (inspired by the IG Reel!)
        const hexColors =
          ray.color === 'white'
            ? ['red', 'yellow', 'green', 'blue', 'violet', 'orange']
            : [ray.color, ray.color, ray.color, ray.color];
        const count = hexColors.length;
        const perBeamInt = Math.min(
          2.4,
          ray.intensity * (ray.color === 'white' ? 0.68 : 0.56) * eff
        );
        for (let i = 0; i < count; i++) {
          const outRad = opt.angle + (i * Math.PI * 2) / count;
          const outDir = { x: Math.cos(outRad), y: Math.sin(outRad) };
          const ex = opt.x + outDir.x * (spec.radius + 1.5);
          const ey = opt.y + outDir.y * (spec.radius + 1.5);
          segments.push({
            x1: opt.x,
            y1: opt.y,
            x2: ex,
            y2: ey,
            color: hexColors[i],
            intensity: perBeamInt * 0.6,
            width: 2.4,
          });
          queue.push({
            ox: ex,
            oy: ey,
            dx: outDir.x,
            dy: outDir.y,
            color: hexColors[i],
            intensity: perBeamInt,
            width: 3.4,
            depth: nextDepth,
            lastOpticId: opt.id,
          });
        }
      }
    }
  }

  return { segments, hits, opticActivations };
}
