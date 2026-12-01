// Everything the eye sees: the forest, the pond, the forager Wren, the wolves, the campfire
// light, and the HUD — all drawn on one canvas, with the sky changing as the day turns.
import { CRAFT, DAY_LENGTH, FONT, PALETTE, PHASES, PLAYER, VIEW, WORLD } from './config.js';
import { daylight, phaseOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(c1, c2, t) {
  const a = [parseInt(c1.slice(1, 3), 16), parseInt(c1.slice(3, 5), 16), parseInt(c1.slice(5, 7), 16)];
  const b = [parseInt(c2.slice(1, 3), 16), parseInt(c2.slice(3, 5), 16), parseInt(c2.slice(5, 7), 16)];
  return `rgb(${Math.round(lerp(a[0], b[0], t))}, ${Math.round(lerp(a[1], b[1], t))}, ${Math.round(lerp(a[2], b[2], t))})`;
}

/** Deterministic twinkle positions for the night stars. */
const STARS = [];
for (let i = 0; i < 90; i += 1) {
  const s = Math.sin(i * 127.1) * 43758.5453;
  const s2 = Math.sin(i * 311.7) * 12543.1234;
  STARS.push({ x: (s - Math.floor(s)) * VIEW.width, y: (s2 - Math.floor(s2)) * VIEW.height * 0.6, r: 0.6 + ((s * 7) % 1 + 1) % 1 * 1.4, tw: (i % 5) + 1 });
}

/** Turn a canvas pixel into a world position, using the same camera the renderer uses. */
export function screenToWorld(state, sx, sy) {
  const p = state.player;
  const camX = clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
  const camY = clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
  return { x: sx + camX, y: sy + camY };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = VIEW.width * dpr;
    canvas.height = VIEW.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function camera(state) {
    const p = state.player;
    return {
      x: clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
      y: clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
    };
  }

  function skyColors(phase, light) {
    if (phase === 'dawn') return ['#f2b879', '#e8a56b'];
    if (phase === 'day') return ['#8ec8e8', '#bfe3f2'];
    if (phase === 'dusk') return ['#e8865a', '#7a5a8c'];
    return ['#141c33', '#232c4a'];
  }

  function drawGround(state, cam, light, animT) {
    // Grass base with soft patches.
    ctx.fillStyle = mixColor(PALETTE.grassDark, PALETTE.grass, light * 0.7 + 0.2);
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (let i = 0; i < 40; i += 1) {
      const px = ((i * 397.3) % WORLD.width) - cam.x;
      const py = ((i * 613.1) % WORLD.height) - cam.y;
      if (px < -60 || px > VIEW.width + 60 || py < -60 || py > VIEW.height + 60) continue;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
      ctx.beginPath();
      ctx.ellipse(px, py, 60 + (i % 4) * 22, 34 + (i % 3) * 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // The pond.
    const pond = state.pond;
    const px = pond.x - cam.x;
    const py = pond.y - cam.y;
    ctx.fillStyle = mixColor(PALETTE.waterDeep, PALETTE.water, light * 0.6 + 0.3);
    ctx.beginPath();
    ctx.ellipse(px, py, pond.r, pond.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 248, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, py - 6, pond.r * 0.7, pond.r * 0.45, 0, Math.PI * 1.1, Math.PI * 1.7);
    ctx.stroke();
    // Flowers and grass tufts.
    for (const f of state.flowers) {
      const x = f.x - cam.x;
      const y = f.y - cam.y;
      if (x < -10 || x > VIEW.width + 10 || y < -10 || y > VIEW.height + 10) continue;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f6b34';
      ctx.fillRect(x - 0.7, y, 1.4, 6);
    }
    for (const t of state.tufts) {
      const x = t.x - cam.x;
      const y = t.y - cam.y;
      if (x < -10 || x > VIEW.width + 10 || y < -10 || y > VIEW.height + 10) continue;
      ctx.strokeStyle = 'rgba(46, 90, 40, 0.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y - t.size);
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + 3, y - t.size * 0.8);
      ctx.stroke();
    }
  }

  function drawTree(r, cam, animT) {
    const x = r.x - cam.x;
    const y = r.y - cam.y;
    const sway = Math.sin(animT * 1.1 + r.sway) * 2.5;
    const s = r.size;
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(x - 5 * s, y - 26 * s, 10 * s, 30 * s);
    const leaf = r.autumn ? PALETTE.treeLeafAutumn : PALETTE.treeLeaf;
    const leafLight = r.autumn ? '#dba054' : PALETTE.treeLeafLight;
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.arc(x + sway, y - 44 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(x - 16 * s + sway, y - 28 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(x + 16 * s + sway, y - 28 * s, 18 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = leafLight;
    ctx.beginPath();
    ctx.arc(x - 8 * s + sway, y - 50 * s, 12 * s, 0, Math.PI * 2);
    ctx.fill();
    if (r.hits < r.maxHits) {
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${13 * s}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('✕'.repeat(r.maxHits - r.hits), x, y - 74 * s);
    }
  }

  function drawRock(r, cam) {
    const x = r.x - cam.x;
    const y = r.y - cam.y;
    const s = r.size;
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(x - 22 * s, y + 6);
    ctx.lineTo(x - 12 * s, y - 16 * s);
    ctx.lineTo(x + 10 * s, y - 18 * s);
    ctx.lineTo(x + 22 * s, y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(x - 18 * s, y + 4);
    ctx.lineTo(x - 10 * s, y - 12 * s);
    ctx.lineTo(x + 8 * s, y - 14 * s);
    ctx.lineTo(x + 18 * s, y + 2);
    ctx.closePath();
    ctx.fill();
    if (r.hits < r.maxHits) {
      ctx.fillStyle = '#fff';
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('✕'.repeat(r.maxHits - r.hits), x, y - 24 * s);
    }
  }

  function drawBush(r, cam, animT) {
    const x = r.x - cam.x;
    const y = r.y - cam.y;
    const s = r.size;
    ctx.fillStyle = '#2f6b34';
    ctx.beginPath();
    ctx.arc(x, y - 8 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(x - 14 * s, y - 2, 13 * s, 0, Math.PI * 2);
    ctx.arc(x + 14 * s, y - 2, 13 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.berry;
    for (let i = 0; i < r.berries; i += 1) {
      const bx = x + Math.sin(i * 2.4) * 14 * s;
      const by = y - 6 * s + Math.cos(i * 1.7) * 8 * s;
      ctx.beginPath();
      ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawMushrooms(r, cam) {
    const x = r.x - cam.x;
    const y = r.y - cam.y;
    for (let i = 0; i < r.count; i += 1) {
      const mx = x + (i - (r.count - 1) / 2) * 12;
      ctx.fillStyle = '#f2e8d5';
      ctx.fillRect(mx - 2, y - 8, 4, 9);
      ctx.fillStyle = '#d96a4f';
      ctx.beginPath();
      ctx.arc(mx, y - 8, 6.5, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(mx - 2, y - 11, 1.4, 0, Math.PI * 2);
      ctx.arc(mx + 2.5, y - 9, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCampfire(b, cam, animT) {
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    const flick = Math.sin(animT * 9) * 2 + Math.sin(animT * 13.7) * 1.5;
    // Stone ring.
    ctx.fillStyle = PALETTE.rock;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 4);
    ctx.lineTo(x + 12, y - 4);
    ctx.moveTo(x + 12, y + 4);
    ctx.lineTo(x - 12, y - 4);
    ctx.stroke();
    // Flames.
    ctx.fillStyle = PALETTE.fire;
    ctx.beginPath();
    ctx.moveTo(x - 9, y);
    ctx.quadraticCurveTo(x - 10, y - 22 - flick, x, y - 30 - flick * 1.4);
    ctx.quadraticCurveTo(x + 10, y - 22 - flick, x + 9, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.quadraticCurveTo(x - 5, y - 13 - flick * 0.7, x, y - 18 - flick);
    ctx.quadraticCurveTo(x + 5, y - 13 - flick * 0.7, x + 5, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawHut(b, cam) {
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    ctx.fillStyle = PALETTE.hutWood;
    ctx.fillRect(x - 34, y - 26, 68, 34);
    ctx.fillStyle = PALETTE.hutRoof;
    ctx.beginPath();
    ctx.moveTo(x - 44, y - 24);
    ctx.lineTo(x, y - 62);
    ctx.lineTo(x + 44, y - 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2a18';
    ctx.beginPath();
    ctx.arc(x, y + 6, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath();
    ctx.arc(x - 20, y - 12, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawWolf(w, cam, animT, night) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    const bob = Math.sin(animT * 8 + w.x * 0.05) * 1.5;
    ctx.fillStyle = PALETTE.wolfDark;
    // Tail.
    ctx.beginPath();
    ctx.moveTo(x - 20, y - 4 + bob);
    ctx.quadraticCurveTo(x - 32, y - 14 + bob, x - 26, y - 22 + bob);
    ctx.lineTo(x - 20, y - 12 + bob);
    ctx.closePath();
    ctx.fill();
    // Body.
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(x, y + bob, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head.
    const face = w.x < 0 ? -1 : 1;
    ctx.beginPath();
    ctx.arc(x + 20, y - 6 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(x + 14, y - 14 + bob);
    ctx.lineTo(x + 16, y - 24 + bob);
    ctx.lineTo(x + 21, y - 15 + bob);
    ctx.closePath();
    ctx.moveTo(x + 22, y - 15 + bob);
    ctx.lineTo(x + 26, y - 24 + bob);
    ctx.lineTo(x + 29, y - 13 + bob);
    ctx.closePath();
    ctx.fill();
    // Legs.
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 8 + bob);
    ctx.lineTo(x - 12, y + 16);
    ctx.moveTo(x + 12, y + 8 + bob);
    ctx.lineTo(x + 12, y + 16);
    ctx.stroke();
    // Eyes: they glow at night.
    ctx.fillStyle = night ? '#ff5a4a' : '#2a2018';
    ctx.beginPath();
    ctx.arc(x + 23, y - 8 + bob, 2, 0, Math.PI * 2);
    ctx.fill();
    // Hurt flash.
    if (w.hp < 60) {
      ctx.fillStyle = `rgba(255, 90, 70, ${0.25 * (1 - w.hp / 60)})`;
      ctx.beginPath();
      ctx.ellipse(x, y + bob, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(state, cam, animT) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = p.moving ? Math.sin(animT * 11) * 2.5 : Math.sin(animT * 2) * 1;
    const hurt = p.hurt > 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = hurt ? '#c94f4f' : PALETTE.playerCloak;
    ctx.beginPath();
    ctx.moveTo(x, y - 26 + bob);
    ctx.quadraticCurveTo(x - 14, y + 14, x - 10, y + 15);
    ctx.lineTo(x + 10, y + 15);
    ctx.quadraticCurveTo(x + 14, y + 14, x, y - 26 + bob);
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = PALETTE.playerHood;
    ctx.beginPath();
    ctx.arc(x, y - 26 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(x + p.facing * 4, y - 24 + bob, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // Little satchel.
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(x - p.facing * 12, y - 8 + bob, 7, 9);
    // Axe while swinging.
    if (p.swing > 0) {
      const swing = 1 - p.swing / PLAYER.swingTime;
      const ang = -1.2 + swing * 2.4;
      ctx.save();
      ctx.translate(x + p.facing * 8, y - 10 + bob);
      ctx.rotate(p.facing * ang);
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(p.facing * 16, -8);
      ctx.stroke();
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath();
      ctx.moveTo(p.facing * 16, -8);
      ctx.lineTo(p.facing * 24, -14);
      ctx.lineTo(p.facing * 24, -2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Torch glow marker.
    if (state.torch) {
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.arc(x - p.facing * 14, y - 16 + bob, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawNight(state, cam, light, phase, animT) {
    const dark = clamp(1 - light, 0, 0.58);
    if (dark <= 0.02 && phase !== 'night') return;
    // Stars.
    if (phase === 'night' || phase === 'dusk') {
      const alpha = phase === 'night' ? 0.9 : 0.35;
      for (const s of STARS) {
        ctx.fillStyle = `rgba(255, 255, 240, ${alpha * (0.5 + 0.5 * Math.sin(animT * s.tw + s.x))})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Darkness, then warm pools of light punched back in with additive glow.
    ctx.fillStyle = `rgba(10, 16, 40, ${dark})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.globalCompositeOperation = 'lighter';
    const lights = [];
    for (const b of state.buildings) {
      if (b.kind === 'campfire' && b.lit) lights.push({ x: b.x - cam.x, y: b.y - cam.y, r: 280, warm: true });
    }
    lights.push({ x: state.player.x - cam.x, y: state.player.y - cam.y, r: state.torch ? 210 : 130, warm: state.torch });
    for (const l of lights) {
      const g = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
      const col = l.warm ? '255, 170, 70' : '150, 190, 255';
      g.addColorStop(0, `rgba(${col}, 0.5)`);
      g.addColorStop(0.55, `rgba(${col}, 0.18)`);
      g.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawRain(state, cam) {
    if (!state.rain.on) return;
    ctx.strokeStyle = 'rgba(190, 210, 235, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of state.rain.drops) {
      const x = d.x - cam.x;
      const y = d.y - cam.y;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y + 14);
    }
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, color, bg) {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.stroke();
  }

  function drawHeart(x, y, s) {
    ctx.fillStyle = '#ff5a6e';
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.8);
    ctx.bezierCurveTo(x - s, y, x - s * 0.5, y - s, x, y - s * 0.3);
    ctx.bezierCurveTo(x + s * 0.5, y - s, x + s, y, x, y + s * 0.8);
    ctx.fill();
  }

  function drawBerryIcon(x, y, s) {
    ctx.fillStyle = PALETTE.berry;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f6b34';
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s * 0.7, y - s * 1.6);
    ctx.lineTo(x + s * 1.1, y - s * 0.8);
    ctx.closePath();
    ctx.fill();
  }

  function drawHud(state, best) {
    const pad = 14;
    // Top-left panel: health, hunger, day.
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(pad, pad, 300, 92, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawHeart(pad + 16, pad + 22, 9);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Health', pad + 34, pad + 22);
    bar(pad + 96, pad + 13, 180, 16, state.health / PLAYER.maxHealth, '#ff5a6e', '#3a2024');
    drawBerryIcon(pad + 16, pad + 52, 8);
    ctx.fillText('Hunger', pad + 34, pad + 52);
    bar(pad + 96, pad + 43, 180, 16, state.hunger / PLAYER.maxHunger, '#ff9a3c', '#3a2a1c');
    const phase = phaseOf(state.time);
    const phaseLabel = { dawn: 'Dawn', day: 'Day', dusk: 'Dusk', night: 'Night' }[phase];
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`Day ${state.day}  •  ${phaseLabel}${state.rain.on ? '  •  Rain' : ''}`, pad + 16, pad + 80);

    // Top-right panel: score and best.
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(VIEW.width - pad - 190, pad, 190, 64, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`★ ${state.score}`, VIEW.width - pad - 16, pad + 26);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`Best: ${best} day${best === 1 ? '' : 's'}`, VIEW.width - pad - 16, pad + 48);
    ctx.textAlign = 'left';

    // Bottom inventory bar.
    const slots = [
      { label: 'Wood', count: state.inventory.wood, color: '#a0714a', glyph: '🪵' },
      { label: 'Stone', count: state.inventory.stone, color: '#9a9aa2', glyph: '🪨' },
      { label: 'Berry', count: state.inventory.berry, color: PALETTE.berry, glyph: '●' },
      { label: 'Mushroom', count: state.inventory.mushroom, color: '#d96a4f', glyph: '🍄' },
    ];
    const barW = 4 * 92 + 3 * 8;
    const bx = (VIEW.width - barW) / 2;
    const by = VIEW.height - 66;
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(bx - 10, by - 8, barW + 20, 62, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    slots.forEach((slot, i) => {
      const x = bx + i * 100;
      ctx.fillStyle = slot.color;
      ctx.beginPath();
      ctx.roundRect(x, by, 84, 46, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`${slot.glyph} ${slot.count}`, x + 42, by + 18);
      ctx.font = `11px ${FONT}`;
      ctx.fillText(slot.label, x + 42, by + 36);
    });
    ctx.textAlign = 'left';

    // Craft buttons, bottom-right.
    const crafts = [
      { key: '1', kind: 'campfire', label: `Campfire ${CRAFT.campfire.wood}🪵 ${CRAFT.campfire.stone}🪨` },
      { key: '2', kind: 'hut', label: `Hut ${CRAFT.hut.wood}🪵 ${CRAFT.hut.stone}🪨` },
      { key: '3', kind: 'torch', label: `Torch ${CRAFT.torch.wood}🪵` },
    ];
    let cy = VIEW.height - 150;
    for (const c of crafts) {
      const recipe = CRAFT[c.kind];
      const afford = state.inventory.wood >= recipe.wood && state.inventory.stone >= recipe.stone && !(c.kind === 'torch' && state.torch);
      ctx.fillStyle = afford ? 'rgba(216, 201, 138, 0.92)' : PALETTE.panel;
      ctx.beginPath();
      ctx.roundRect(VIEW.width - 208, cy, 194, 30, 8);
      ctx.fill();
      ctx.fillStyle = afford ? '#241d10' : PALETTE.muted;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`[${c.key}] ${c.label}`, VIEW.width - 196, cy + 16);
      cy += 36;
    }
    // (The controls are explained on the title screen; the bottom edge stays clear.)

    // Toasts.
    ctx.textAlign = 'center';
    let ty = 120;
    for (const m of state.messages) {
      ctx.globalAlpha = clamp(m.ttl, 0, 1);
      ctx.fillStyle = 'rgba(20, 28, 20, 0.82)';
      const w = ctx.measureText(m.text).width + 28;
      ctx.beginPath();
      ctx.roundRect((VIEW.width - w) / 2, ty, w, 26, 9);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `14px ${FONT}`;
      ctx.fillText(m.text, VIEW.width / 2, ty + 14);
      ty += 32;
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(12, 18, 14, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const w = 640;
    const h = 130 + lines.length * 30;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;
    ctx.fillStyle = 'rgba(24, 34, 24, 0.96)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = `bold 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW.width / 2, y + 64);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `17px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, y + 106 + i * 30);
    });
    ctx.textAlign = 'left';
  }

  function drawTitle(state, best) {
    overlayPanel('WILDROOT', [
      'Survive the Hollow Wood',
      'Wren the forager is alone in the forest. Gather wood, stone and berries,',
      'build a campfire before dark — and mind the wolves that hunt at night.',
      '',
      'WASD / arrows to walk  •  click to walk and gather  •  E gather  •  Space swing',
      'Q eat a berry  •  1 campfire  •  2 hut  •  3 torch  •  P pause',
      '',
      best > 0 ? `Your best run: ${best} day${best === 1 ? '' : 's'}.` : 'How many days can you last?',
      'Click or press Enter to begin.',
    ], PALETTE.gold);
  }

  function drawPaused() {
    overlayPanel('Paused', ['Take a breath. The forest waits.', '', 'Press P or click to carry on.'], PALETTE.text);
  }

  function drawOver(state, best) {
    overlayPanel('The forest keeps you', [
      state.overReason,
      '',
      `You survived ${state.day} day${state.day === 1 ? '' : 's'}  •  Score ${state.score}  •  Gathered ${state.gathered}  •  Wolves driven off ${state.wolvesBeaten}`,
      best > 0 ? `Best run: ${best} day${best === 1 ? '' : 's'}.` : '',
      '',
      'Press R or click to play again.',
    ], '#ff9a7a');
  }

  /** Paint one frame. `animT` is seconds of wall-clock time, for flames and swaying trees. */
  function draw(state, screen, best, animT) {
    const cam = camera(state);
    const phase = phaseOf(state.time);
    const light = daylight(state.time);
    const [skyTop, skyBottom] = skyColors(phase, light);
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, skyTop);
    sky.addColorStop(1, skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    drawGround(state, cam, light, animT);

    // Everything that stands in the world, painted back to front.
    const drawables = [];
    for (const r of state.resources) drawables.push({ y: r.y, draw: () => {
      if (r.kind === 'tree' && r.hits > 0) drawTree(r, cam, animT);
      else if (r.kind === 'tree') { ctx.fillStyle = '#6b4a2f'; ctx.fillRect(r.x - cam.x - 7, r.y - cam.y - 10, 14, 12); }
      else if (r.kind === 'rock' && r.hits > 0) drawRock(r, cam);
      else if (r.kind === 'bush' && r.berries > 0) drawBush(r, cam, animT);
      else if (r.kind === 'mushroom' && r.count > 0) drawMushrooms(r, cam);
    } });
    for (const b of state.buildings) drawables.push({ y: b.y, draw: () => (b.kind === 'campfire' ? drawCampfire(b, cam, animT) : drawHut(b, cam)) });
    for (const w of state.wolves) drawables.push({ y: w.y, draw: () => drawWolf(w, cam, animT, phase === 'night') });
    drawables.push({ y: state.player.y, draw: () => drawPlayer(state, cam, animT) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    // Particles.
    for (const pt of state.particles) {
      ctx.globalAlpha = clamp(pt.life / pt.ttl, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawRain(state, cam);
    drawNight(state, cam, light, phase, animT);

    // Walk target marker.
    if (state.walkTarget && screen === SCREEN_PLAY) {
      const x = state.walkTarget.x - cam.x;
      const y = state.walkTarget.y - cam.y;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 8 + Math.sin(animT * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (screen === SCREEN_TITLE) drawHud(state, best);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, resize };
}
