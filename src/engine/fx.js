import { G } from '../core/state.js';
import { NET, recordFx } from '../net/session.js';
import { rand } from '../core/util.js';
/* ---------- particules ---------- */
export function addPart(o) { if (!G || NET.mute) return; if (G.parts.length < 160) G.parts.push(o); recordFx(o); }   // en ligne : l'hôte transmet ses effets

export function bubbles(x, y, n) { for (let i = 0; i < n; i++) addPart({ kind: 'bub', x: x + rand(-6, 6), y: y - rand(0, 6), vx: rand(-15, 15), vy: -rand(30, 70), life: 0, max: rand(.5, .9), r: rand(1.5, 3.2) }); }

export function dust(x, y) { for (let i = 0; i < 10; i++) addPart({ kind: 'spark', x: x + rand(-30, 30), y, vx: rand(-80, 80), vy: -rand(20, 90), life: 0, max: rand(.3, .6), r: rand(2, 4), col: 'rgba(210,200,180,.8)' }); }

export function burst(x, y, cols) { for (let i = 0; i < 10; i++) { const a = Math.random() * Math.PI * 2, s = rand(60, 160); addPart({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: rand(.3, .5), r: rand(2, 3.5), col: cols[i % cols.length] }); } }

export function updateFx(dt) {
  for (const q of G.parts) {
    q.life += dt; q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.kind === 'bub') q.vy -= 25 * dt; else { q.vx *= 0.92; q.vy = q.vy * 0.92 + 300 * dt; }
  }
  G.parts = G.parts.filter(q => q.life < q.max);
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
  for (const s of G.solids) if (s.anim) s.anim = Math.max(0, s.anim - dt * 3);
}

export function snowPuff(x, y, n) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = rand(30, 130); addPart({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0, max: rand(.35, .7), r: rand(2, 4.2), col: 'rgba(250,253,255,.95)' }); } }

export function splash(x, y, n) { for (let i = 0; i < n; i++) addPart({ kind: 'spark', x: x + rand(-10, 10), y, vx: rand(-90, 90), vy: -rand(90, 260), life: 0, max: rand(.4, .75), r: rand(1.8, 3.6), col: i % 3 ? 'rgba(200,238,255,.95)' : 'rgba(255,255,255,.95)' }); }
