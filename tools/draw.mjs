// Draws the exercise diagrams: one SVG per exercise in img/<id>.svg, two panels (before / after,
// or right / wrong) with the movement arrows and the cues that matter. Run: node tools/draw.mjs
// Stick figure from joint angles. Angles are degrees, 0 = to the right, 90 = up, -90 = down,
// 180 = to the left. The figure faces right unless the pose says flip.
import { writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'img');
const W = 480, H = 300, PW = 240, FLOOR = 262;
const C = { bg: '#273449', body: '#e2e8f0', far: '#64748b', gear: '#94a3b8', gear2: '#475569', accent: '#38bdf8', muscle: '#fb923c', text: '#cbd5e1', bad: '#f87171', good: '#4ade80', weight: '#0f172a' };
const SEG = { torso: 55, neck: 9, headR: 11, upper: 32, fore: 30, thigh: 42, shin: 40, foot: 18 };

const P = (x, y) => ({ x, y });
const rad = d => d * Math.PI / 180;
const polar = (p, deg, len) => P(p.x + Math.cos(rad(deg)) * len, p.y - Math.sin(rad(deg)) * len);
const add = (p, dx, dy) => P(p.x + dx, p.y + dy);
const f = n => Math.round(n * 10) / 10;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ---------- primitives ----------
const line = (a, b, stroke = C.body, w = 5, extra = '') => `<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
const poly = (pts, stroke = C.body, w = 5, extra = '') => `<polyline points="${pts.map(p => `${f(p.x)},${f(p.y)}`).join(' ')}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const circle = (p, r, fill = C.body, extra = '') => `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${r}" fill="${fill}" ${extra}/>`;
const rect = (x, y, w, h, fill = C.gear, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" ${extra}/>`;
const fitX = (x, s, size, anchor) => { const w = String(s).length * size * 0.54; if (anchor === 'middle') return Math.min(Math.max(x, w / 2 + 4), PW - 4 - w / 2); if (anchor === 'end') return Math.max(x, w + 4); return x + w > PW - 4 ? Math.max(4, PW - 4 - w) : x; };
const text = (x, y, s, size = 11, fill = C.text, extra = '') => { const anchor = (extra.match(/text-anchor="(\w+)"/) || [])[1] || 'start'; x = fitX(x, s, size, anchor);
  return `<text x="${f(x)}" y="${f(y)}" font-size="${size}" fill="${fill}" font-family="-apple-system, Helvetica, Arial, sans-serif" ${extra}>${esc(s)}</text>`; };
// A callout: lines of text, with an optional thin leader to a point.
function note(x, y, lines, opts = {}) {
  const { to = null, anchor = 'start', color = C.text, size = 11 } = opts;
  x = fitX(x, lines.reduce((m, l) => l.length > m.length ? l : m, ''), size, anchor);
  let s = '';
  if (to) { const tx = anchor === 'end' ? x + 2 : anchor === 'middle' ? x : x - 2; s += `<line x1="${f(tx)}" y1="${f(y - 4)}" x2="${f(to.x)}" y2="${f(to.y)}" stroke="${color}" stroke-width="1" stroke-dasharray="2 2" opacity=".8"/>`; }
  lines.forEach((l, i) => { s += text(x, y + i * 13, l, size, color, `text-anchor="${anchor}"`); });
  return s;
}
// Movement arrow, bent sideways by `bend` px (positive = bulges to the right of the direction of travel).
function arrow(a, b, bend = 0, color = C.accent, w = 2.5) {
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; const dx = b.x - a.x, dy = b.y - a.y; const len = Math.hypot(dx, dy) || 1;
  const cx = mx + (-dy / len) * bend, cy = my + (dx / len) * bend;
  const id = color === C.bad ? 'ahr' : 'ah';
  return `<path d="M${f(a.x)},${f(a.y)} Q${f(cx)},${f(cy)} ${f(b.x)},${f(b.y)}" fill="none" stroke="${color}" stroke-width="${w}" marker-end="url(#${id})"/>`;
}
function angleArc(v, a1, a2, r, label, color = C.accent) {
  const p1 = polar(v, a1, r), p2 = polar(v, a2, r); let sweep = ((a2 - a1) % 360 + 360) % 360; const large = sweep > 180 ? 1 : 0;
  const mid = polar(v, a1 + sweep / 2, r + 11);
  return `<path d="M${f(p1.x)},${f(p1.y)} A${r},${r} 0 ${large} 0 ${f(p2.x)},${f(p2.y)}" fill="none" stroke="${color}" stroke-width="1.5"/>` + text(mid.x, mid.y + 4, label, 10, color, 'text-anchor="middle"');
}
const cross = (p, color = C.bad) => line(add(p, -7, -7), add(p, 7, 7), color, 3) + line(add(p, -7, 7), add(p, 7, -7), color, 3);
const tick = (p, color = C.good) => poly([add(p, -7, 0), add(p, -2, 6), add(p, 8, -7)], color, 3);
const dashed = (a, b, color = C.accent) => line(a, b, color, 1.5, 'stroke-dasharray="5 4" opacity=".9"');

// Angles [a1, a2] of a two-segment limb from root so its end lands on target; bend > 0 puts the joint to the right of the line.
function ik(root, target, l1, l2, bend = 1) {
  const dx = target.x - root.x, dy = -(target.y - root.y); const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01);
  const base = Math.atan2(dy, dx) * 180 / Math.PI; const a = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) * 180 / Math.PI;
  const a1 = base + bend * a; const j = polar(root, a1, l1); const a2 = Math.atan2(-(target.y - j.y), target.x - j.x) * 180 / Math.PI; return [a1, a2];
}
const STAND = FLOOR - SEG.thigh - SEG.shin, SEAT = FLOOR - SEG.shin;
// ---------- the figure ----------
// pose: { hip, torso, head?, arm | arms:{near,far}, leg | legs:{near,far}, hl?: [segment names], flip?, footLen? }
function figure(pose) {
  const fl = pose.flip ? a => 180 - a : a => a;
  const hip = pose.hip; const t = fl(pose.torso ?? 90);
  const sh = polar(hip, t, SEG.torso); const neck = polar(sh, fl(pose.head ?? pose.torso ?? 90), SEG.neck); const headC = polar(neck, fl(pose.head ?? pose.torso ?? 90), SEG.headR + 1);
  const arms = pose.arms || { near: pose.arm, far: pose.farArm || pose.arm }; const legs = pose.legs || { near: pose.leg, far: pose.farLeg || pose.leg };
  const limb = (a, root, l1, l2, l3) => { if (!a) return null; const e = polar(root, fl(a[0]), l1); const h = polar(e, fl(a[1]), l2); const o = l3 ? polar(h, fl(a[2] ?? 0), a[3] ?? l3) : null; return { e, h, o }; };
  const A = { near: limb(arms.near, sh, SEG.upper, SEG.fore), far: limb(arms.far, sh, SEG.upper, SEG.fore) };
  const L = { near: limb(legs.near, hip, SEG.thigh, SEG.shin, SEG.foot), far: limb(legs.far, hip, SEG.thigh, SEG.shin, SEG.foot) };
  const J = { hip, sh, neck, head: headC, elbow: A.near?.e, hand: A.near?.h, farHand: A.far?.h, farElbow: A.far?.e, knee: L.near?.e, ankle: L.near?.h, toe: L.near?.o, farKnee: L.far?.e, farAnkle: L.far?.h, farToe: L.far?.o };
  const hl = new Set(pose.hl || []);
  const glow = (a, b) => `<line x1="${f(a.x)}" y1="${f(a.y)}" x2="${f(b.x)}" y2="${f(b.y)}" stroke="${C.muscle}" stroke-width="14" stroke-linecap="round" opacity=".45"/>`;
  let s = '';
  if (hl.has('torso')) s += glow(hip, sh); if (hl.has('upper') && A.near) s += glow(sh, A.near.e); if (hl.has('fore') && A.near) s += glow(A.near.e, A.near.h);
  if (hl.has('thigh') && L.near) s += glow(hip, L.near.e); if (hl.has('shin') && L.near) s += glow(L.near.e, L.near.h); if (hl.has('glute')) s += circle(add(hip, pose.flip ? 6 : -6, 2), 9, C.muscle, 'opacity=".45"');
  if (hl.has('chest')) s += circle(polar(sh, t - (pose.flip ? -70 : 70), 10), 9, C.muscle, 'opacity=".45"'); if (hl.has('lat')) s += glow(polar(sh, t - 180 + (pose.flip ? -8 : 8), 8), polar(hip, t, 22));
  if (hl.has('delt')) s += circle(sh, 9, C.muscle, 'opacity=".45"'); if (hl.has('abs')) s += glow(polar(hip, t, 14), polar(hip, t, 44));
  const drawLimb = (lb, col, w) => lb ? poly([lb.root, lb.e, lb.h, ...(lb.o ? [lb.o] : [])], col, w) : '';
  const withRoot = (lb, root) => lb ? { ...lb, root } : null;
  s += drawLimb(withRoot(L.far, hip), C.far, 5) + drawLimb(withRoot(A.far, sh), C.far, 5);
  s += line(hip, sh, C.body, 6) + line(sh, neck, C.body, 4) + circle(headC, SEG.headR, C.body);
  s += drawLimb(withRoot(L.near, hip), C.body, 5) + drawLimb(withRoot(A.near, sh), C.body, 5);
  s += circle(hip, 3.2, C.bg) + (A.near ? circle(A.near.e, 3, C.bg) : '') + (L.near ? circle(L.near.e, 3, C.bg) : '') + circle(sh, 3, C.bg);
  return { svg: s, J };
}
// Front view: shoulders wide, both arms visible. arms: { l: [upper, fore], r: [upper, fore] } in the same angle convention.
function figureFront(pose) {
  const hip = pose.hip; const sh = add(hip, 0, -SEG.torso); const headC = add(sh, 0, -(SEG.neck + SEG.headR + 1));
  const shL = add(sh, -19, 2), shR = add(sh, 19, 2); const hipL = add(hip, -10, 0), hipR = add(hip, 10, 0);
  const arm = (root, a) => { const e = polar(root, a[0], SEG.upper); const h = polar(e, a[1], SEG.fore); return { e, h }; };
  const al = arm(shL, pose.arms.l), ar = arm(shR, pose.arms.r);
  const hl = new Set(pose.hl || []); let s = '';
  if (hl.has('delt')) s += circle(shL, 9, C.muscle, 'opacity=".45"') + circle(shR, 9, C.muscle, 'opacity=".45"');
  s += `<polygon points="${f(shL.x)},${f(shL.y)} ${f(shR.x)},${f(shR.y)} ${f(hipR.x)},${f(hipR.y)} ${f(hipL.x)},${f(hipL.y)}" fill="${C.body}" opacity=".85"/>`;
  s += line(sh, add(sh, 0, -SEG.neck), C.body, 4) + circle(headC, SEG.headR, C.body);
  const legL = add(hipL, -4, SEG.thigh + SEG.shin), legR = add(hipR, 4, SEG.thigh + SEG.shin);
  s += line(hipL, legL, C.body, 5) + line(hipR, legR, C.body, 5) + line(legL, add(legL, -9, 0), C.body, 5) + line(legR, add(legR, 9, 0), C.body, 5);
  s += poly([shL, al.e, al.h], C.body, 5) + poly([shR, ar.e, ar.h], C.body, 5) + circle(al.e, 3, C.bg) + circle(ar.e, 3, C.bg) + circle(shL, 3, C.bg) + circle(shR, 3, C.bg);
  return { svg: s, J: { hip, sh, shL, shR, handL: al.h, handR: ar.h, elbowL: al.e, elbowR: ar.e, head: headC } };
}

// ---------- equipment ----------
const floor = (x0 = 0, x1 = PW) => line(P(x0 + 8, FLOOR), P(x1 - 8, FLOOR), C.gear2, 2);
// Side view of a loaded bar: the plate is a disc, the bar its hub.
const plateSide = (p, r = 17) => circle(p, r, C.weight, `stroke="${C.gear}" stroke-width="3"`) + circle(p, 4, C.gear);
// Side view of a dumbbell held in the hand: two small discs and the handle.
const dbSide = (p) => rect(p.x - 3, p.y - 10, 6, 20, C.gear) + circle(add(p, 0, -10), 5, C.weight, `stroke="${C.gear}" stroke-width="2"`) + circle(add(p, 0, 10), 5, C.weight, `stroke="${C.gear}" stroke-width="2"`);
// Dumbbell seen from the front (handle horizontal in the hand).
const dbFront = (p, ang = 0) => { const a = polar(p, ang, 9), b = polar(p, ang + 180, 9); return line(a, b, C.gear, 4) + circle(a, 5, C.weight, `stroke="${C.gear}" stroke-width="2"`) + circle(b, 5, C.weight, `stroke="${C.gear}" stroke-width="2"`); };
const handle = (p, r = 4) => circle(p, r, C.gear);
const benchFlat = (x, y, len = 110) => rect(x, y, len, 9, C.gear2, 'rx="3"') + rect(x + 12, y + 9, 6, FLOOR - y - 9, C.gear2) + rect(x + len - 18, y + 9, 6, FLOOR - y - 9, C.gear2);
// Back pad along a line (seat backs, incline benches): thick grey line behind the torso.
const pad = (a, b, w = 12) => line(a, b, C.gear2, w);
const seatPad = (p, len = 34) => rect(p.x - len / 2, p.y, len, 8, C.gear2, 'rx="3"') + rect(p.x - 4, p.y + 8, 8, FLOOR - p.y - 8, C.gear2);
// Squat rack: two uprights behind the figure, hooks at the bar height, safety pins at the bottom height.
const rack = (x, hookY, pinY) => rect(x, 30, 7, FLOOR - 30, C.gear2) + rect(x + 7, hookY - 4, 14, 5, C.gear) + (pinY ? rect(x + 7, pinY, 40, 4, C.gear, 'opacity=".8"') : '');
// Cable from a pulley to the hand, with a weight stack under the pulley.
function cable(pulley, hand, stackX = pulley.x, stackTop = 120) {
  return rect(stackX - 12, stackTop, 24, FLOOR - stackTop, C.gear2, 'rx="2"') + [0, 1, 2, 3, 4].map(i => line(P(stackX - 12, stackTop + 10 + i * 12), P(stackX + 12, stackTop + 10 + i * 12), C.gear, 1.5)).join('')
    + line(pulley, P(stackX, stackTop), C.gear, 2) + circle(pulley, 6, C.gear2, `stroke="${C.gear}" stroke-width="2"`) + line(pulley, hand, C.gear, 2);
}
const label = (x, n, cap, color = C.accent) => circle(P(x + 16, 18), 9, color) + text(x + 16, 22, String(n), 11, C.weight, 'text-anchor="middle" font-weight="700"') + text(x + 30, 22, cap, 12, color, 'font-weight="600"');

// ---------- pages ----------
function page(id, { left, right, between = '→' }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(id)}">
<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.accent}"/></marker>
<marker id="ahr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.bad}"/></marker></defs>
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<g>${left}</g>
<g transform="translate(${PW},0)">${right}</g>
<line x1="${PW}" y1="12" x2="${PW}" y2="${H - 12}" stroke="${C.gear2}" stroke-width="1" stroke-dasharray="3 5"/>
<text x="${PW}" y="${H / 2 + 8}" font-size="22" fill="${C.accent}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" style="paint-order:stroke" stroke="${C.bg}" stroke-width="8">${between}</text>
</svg>`;
  writeFileSync(join(OUT, `${id}.svg`), svg);
}

// ---------- the exercises ----------
const D = {};

// Squat family -------------------------------------------------------------
const squatTop = { hip: P(104, STAND), torso: 90, leg: [-90, -90, 0] };
const squatBottom = { hip: P(90, STAND + 35), torso: 62, head: 75, leg: [-12, -108, 0], hl: ['thigh', 'glute'] };
D['barbell-squat'] = () => {
  const a = figure({ ...squatTop, arm: [160, 30] }); const b = figure({ ...squatBottom, arm: [132, -4] });
  const barA = add(a.J.sh, -9, 3), barB = add(b.J.sh, -7, 3);
  const left = floor() + rack(40, barA.y, null) + a.svg + plateSide(barA, 14)
    + label(0, 1, 'stand tall') + note(150, 60, ['bar on the upper back,', 'not on the neck'], { to: barA }) + note(150, 112, ['chest up,', 'eyes forward'], { to: add(a.J.sh, 6, 0) })
    + note(130, 200, ['feet shoulder width,', 'toes a little out'], { to: a.J.toe }) + arrow(add(a.J.hip, -16, 0), add(a.J.hip, -22, 34), 6);
  const right = floor() + rack(40, barA.y, barB.y + 22) + b.svg + plateSide(barB, 14)
    + label(0, 2, 'bottom') + note(150, 60, ['sit down and back,', 'knees over the toes'], { to: b.J.knee }) + angleArc(b.J.knee, 168, 252, 16, '90°')
    + dashed(add(b.J.hip, -30, 0), add(b.J.knee, 30, 0)) + note(8, 252, ['thighs at least parallel'], { color: C.accent, size: 10 }) + note(8, 100, ['safety pins just', 'under the bar at', 'the bottom'], { to: P(60, barB.y + 22), size: 10 })
    + arrow(add(b.J.sh, 10, -30), add(b.J.sh, 16, -60), 4) + note(8, 170, ['drive the', 'floor away'], { color: C.accent, size: 10 });
  page('barbell-squat', { left, right });
};
D['db-squat'] = () => {
  const a = figure({ ...squatTop, arm: [-90, -90] }); const b = figure({ ...squatBottom, arm: [-82, -90] });
  const left = floor() + a.svg + dbSide(a.J.hand) + label(0, 1, 'stand tall')
    + note(150, 70, ['a dumbbell in each hand,', 'arms hanging'], { to: a.J.hand }) + note(150, 120, ['chest up'], { to: add(a.J.sh, 6, 0) }) + arrow(add(a.J.hip, -16, 0), add(a.J.hip, -22, 34), 6);
  const right = floor() + b.svg + dbSide(b.J.hand) + label(0, 2, 'bottom')
    + note(150, 60, ['sit down and back,', 'heels stay down'], { to: b.J.ankle }) + angleArc(b.J.knee, 168, 252, 16, '90°') + dashed(add(b.J.hip, -30, 0), add(b.J.knee, 30, 0))
    + note(8, 252, ['thighs parallel to the floor'], { color: C.accent, size: 10 }) + note(150, 110, ['dumbbells stay', 'close to the legs'], { to: b.J.hand }) + arrow(add(b.J.sh, 10, -30), add(b.J.sh, 16, -60), 4);
  page('db-squat', { left, right });
};
D['leg-press'] = () => {
  const base = { hip: P(78, 192), torso: 142, head: 142, arm: [-100, 10] };
  const a = figure({ ...base, leg: [38, 36, 126, 14] }); const b = figure({ ...base, leg: [62, -6, 84, 14], hl: ['thigh', 'glute'] });
  const machine = J => pad(add(J.hip, -14, -4), add(polar(J.hip, 142, 80), -14, -4), 14) + rect(J.hip.x - 30, J.hip.y + 6, 60, 9, C.gear2, 'rx="3"') + rect(J.hip.x - 6, J.hip.y + 15, 10, FLOOR - J.hip.y - 15, C.gear2);
  const sled = J => { const m = add(J.ankle, 10, -10); const u = polar(m, 128, 36), d = polar(m, -52, 36); return line(u, d, C.gear, 10) + line(add(u, 4, 0), add(d, 4, 0), C.gear2, 3); };
  const left = floor() + machine(a.J) + a.svg + sled(a.J) + label(0, 1, 'start: legs long')
    + note(8, 60, ['head and lower back', 'flat on the pad'], { to: add(a.J.sh, -10, 0) }) + note(140, 230, ['whole foot on the', 'platform, heels down'], { to: a.J.ankle })
    + note(128, 90, ['knees soft,', 'never locked'], { to: a.J.knee }) + arrow(add(a.J.ankle, 24, -4), add(a.J.ankle, 4, 18), -6);
  const right = floor() + machine(b.J) + b.svg + sled(b.J) + label(0, 2, 'bottom')
    + angleArc(b.J.knee, 174, 266, 18, '90°') + note(236, 226, ['lower until the knees', 'are at 90°, no deeper'], { to: b.J.knee, anchor: 'end' })
    + note(8, 60, ['hips stay down:', 'if they lift, stop higher'], { to: b.J.hip, color: C.bad }) + arrow(add(b.J.ankle, 10, 14), add(b.J.ankle, 34, -8), 6) + note(236, 254, ['push through the heels'], { anchor: 'end', size: 10, color: C.accent });
  page('leg-press', { left, right });
};
D['walking-lunge'] = () => {
  const a = figure({ hip: P(96, STAND), torso: 90, arm: [-90, -90], leg: [-90, -90, 0] });
  const b = figure({ hip: P(104, STAND + 29), torso: 88, arm: [-90, -90], legs: { near: [-18, -90, 0], far: [-115, -30, -20, 14] }, hl: ['thigh', 'glute'] });
  const left = floor() + a.svg + dbSide(a.J.hand) + label(0, 1, 'standing') + note(140, 80, ['dumbbells by the sides,', 'or no weight'], { to: a.J.hand })
    + arrow(add(a.J.knee, 10, 0), add(a.J.knee, 60, 0), 0) + text(150, a.J.knee.y + 16, 'long step', 10, C.accent) + note(10, 240, ['reps are per leg'], { color: C.text });
  const right = floor() + b.svg + dbSide(b.J.hand) + label(0, 2, 'lunge') + dashed(add(b.J.knee, 0, -40), add(b.J.knee, 0, 56)) + note(150, 100, ['front shin vertical,', 'knee over the ankle'], { to: b.J.knee })
    + note(8, 236, ['back knee kisses', 'the floor'], { to: b.J.farKnee }) + note(150, 60, ['torso upright'], { to: add(b.J.sh, 4, 0) }) + arrow(add(b.J.hip, -14, 30), add(b.J.hip, -14, -4), 0) + note(8, 186, ['stand up,', 'next leg'], { size: 10, color: C.accent });
  page('walking-lunge', { left, right });
};

// Bench family -------------------------------------------------------------
const benchBase = { hip: P(150, FLOOR - 77), torso: 180, head: 180, leg: [-62, -90, 0] };
function benchPage(id, weightAt, notesTop, notesBottom, bottomArm = [-8, 98]) {
  const a = figure({ ...benchBase, arm: [90, 90] }); const b = figure({ ...benchBase, arm: bottomArm, hl: ['chest', 'upper'] });
  const bench = benchFlat(60, 176, 120);
  const left = floor() + rack(22, a.J.hand.y, null) + bench + a.svg + weightAt(a.J.hand) + label(0, 1, 'top') + notesTop(a.J) + arrow(add(a.J.hand, 26, 6), add(a.J.hand, 40, 36), 0);
  const right = floor() + rack(22, a.J.hand.y, null) + bench + b.svg + weightAt(b.J.hand) + label(0, 2, 'bottom') + notesBottom(b.J) + arrow(add(b.J.hand, 26, -2), add(b.J.hand, 14, -40), 0);
  page(id, { left, right });
}
D['barbell-bench'] = () => benchPage('barbell-bench', plateSide,
  J => note(150, 90, ['bar over the', 'shoulders, arms long'], { to: add(J.hand, 18, 0) }) + note(150, 210, ['feet flat,', 'shoulder blades pinched'], { to: J.toe }) + note(6, 248, ['bar: 20 kg on its own, log the total'], { size: 10 }),
  J => note(150, 60, ['bar to the lower chest'], { to: add(J.hand, 18, 0) }) + angleArc(J.sh, -30, 10, 20, '45°') + note(150, 120, ['elbows about 45° from', 'the body, not flared'], { to: J.elbow }) + text(16, 110, 'press up and a little back', 10, C.accent) + note(6, 248, ['no collars when alone: tip the plates off if stuck'], { size: 10 }));
D['db-bench'] = () => benchPage('db-bench', dbSide,
  J => note(150, 90, ['dumbbells over the chest,', 'palms forward'], { to: add(J.hand, 10, 0) }) + note(150, 210, ['feet flat,', 'slight arch'], { to: J.toe }) + note(6, 248, ['weight is per dumbbell'], { size: 10 }),
  J => note(150, 60, ['lower to the sides', 'of the chest'], { to: add(J.hand, 10, 0) }) + angleArc(J.sh, -30, 10, 20, '45°') + note(150, 120, ['elbows 45° out,', 'wrists over elbows'], { to: J.elbow }) + text(16, 110, 'press up and in', 10, C.accent));
D['incline-db-press'] = () => {
  const base = { hip: P(146, FLOOR - 80), torso: 150, head: 150, leg: [-70, -90, 0] };
  const a = figure({ ...base, arm: [60, 60] }); const b = figure({ ...base, arm: [-14, 72], hl: ['chest', 'upper'] });
  const bench = J => pad(add(J.hip, 4, 10), add(polar(J.hip, 150, 80), 4, 10), 14) + rect(J.hip.x - 10, J.hip.y + 8, 44, 9, C.gear2, 'rx="3"') + rect(J.hip.x + 4, J.hip.y + 17, 8, FLOOR - J.hip.y - 17, C.gear2);
  const left = floor() + bench(a.J) + a.svg + dbSide(a.J.hand) + label(0, 1, 'top') + angleArc(add(a.J.hip, 20, 10), 150, 180, 24, '30°') + note(150, 70, ['arms long, dumbbells', 'over the upper chest'], { to: add(a.J.hand, 10, 0) })
    + arrow(add(a.J.hand, 20, 10), add(a.J.hand, 30, 40), 0) + note(6, 248, ['bench at 30°, feet flat'], { size: 10 });
  const right = floor() + bench(b.J) + b.svg + dbSide(b.J.hand) + label(0, 2, 'bottom') + note(150, 60, ['lower until the elbows', 'are just below the shoulders'], { to: b.J.elbow })
    + dashed(add(b.J.sh, -20, 0), add(b.J.sh, 60, 0)) + arrow(add(b.J.hand, 20, -6), add(b.J.hand, 6, -40), 0) + text(10, 110, 'press up and a little back', 10, C.accent) + note(6, 248, ['weight is per dumbbell'], { size: 10 });
  page('incline-db-press', { left, right });
};

// Shoulders ------------------------------------------------------------------
function seatedPressPage(id, weightAt, topNote, bottomNote, startArm = [22, 118], endArm = [84, 84]) {
  const base = { hip: P(96, SEAT), torso: 92, leg: [0, -90, 0] };
  const a = figure({ ...base, arm: startArm }); const b = figure({ ...base, arm: endArm, hl: ['delt', 'upper'] });
  const seat = J => pad(add(J.hip, -14, 6), add(J.sh, -16, -14), 12) + seatPad(add(J.hip, 10, 6), 40);
  const left = floor() + seat(a.J) + a.svg + weightAt(a.J.hand) + label(0, 1, 'start') + topNote(a.J) + arrow(add(a.J.hand, 14, -4), add(a.J.hand, 14, -40), 0) + dashed(add(a.J.head, -40, 0), add(a.J.head, 60, 0)) + text(150, a.J.head.y - 4, 'ear height', 10, C.accent);
  const right = floor() + seat(b.J) + b.svg + weightAt(b.J.hand) + label(0, 2, 'top') + bottomNote(b.J) + arrow(add(b.J.hand, 14, 6), add(b.J.hand, 14, 42), 0);
  page(id, { left, right });
}
D['shoulder-press-machine'] = () => seatedPressPage('shoulder-press-machine', p => handle(p, 5),
  J => note(150, 110, ['handles level with', 'the ears to start'], { to: J.hand }) + note(150, 200, ['back on the pad,', 'feet flat'], { to: add(J.hip, -10, -20) }),
  J => note(150, 70, ['press up until the', 'arms are straight'], { to: J.hand }) + note(150, 130, ['shoulders down,', 'no shrugging'], { to: add(J.sh, 6, -4), color: C.bad }) + text(150, 200, 'lower until elbows are', 10, C.accent) + text(150, 212, 'just below the shoulders', 10, C.accent));
D['db-shoulder-press'] = () => seatedPressPage('db-shoulder-press', dbSide,
  J => note(150, 110, ['dumbbells at ear', 'height, palms forward'], { to: J.hand }) + note(150, 200, ['back on the pad,', 'ribs down'], { to: add(J.hip, -10, -20) }),
  J => note(150, 70, ['press up and slightly', 'in, arms straight'], { to: J.hand }) + note(150, 130, ['no arching the', 'lower back'], { to: add(J.hip, -8, -10), color: C.bad }) + text(150, 200, 'lower under control', 10, C.accent) + text(150, 212, 'weight is per dumbbell', 10, C.text));
D['lateral-raise'] = () => {
  const a = figureFront({ hip: P(120, STAND), arms: { l: [-100, -100], r: [-80, -80] } });
  const b = figureFront({ hip: P(120, STAND), arms: { l: [172, 164], r: [8, 16] }, hl: ['delt'] });
  const left = floor() + a.svg + dbFront(a.J.handL) + dbFront(a.J.handR) + label(0, 1, 'start') + note(170, 120, ['light dumbbells,', 'slight bend in', 'the elbows'], { to: a.J.elbowR })
    + arrow(add(a.J.handR, 10, 0), add(a.J.handR, 60, -50), 14) + arrow(add(a.J.handL, -10, 0), add(a.J.handL, -60, -50), -14);
  const right = floor() + b.svg + dbFront(b.J.handL, -10) + dbFront(b.J.handR, 10) + label(0, 2, 'top') + dashed(add(b.J.shL, -80, 0), add(b.J.shR, 80, 0))
    + note(120, 70, ['stop at shoulder height,', 'elbows lead, hands follow'], { anchor: 'middle' }) + note(120, 250, ['no swing from the legs or the back'], { anchor: 'middle', color: C.bad, size: 10 }) + text(120, 236, 'pause, then lower slowly', 10, C.accent, 'text-anchor="middle"');
  page('lateral-raise', { left, right });
};

// Back ------------------------------------------------------------------------
function pulldownPage(id, barLabel, startNotes, endNotes) {
  const base = { hip: P(90, SEAT), leg: [0, -90, 0] };
  const a = figure({ ...base, torso: 92, arm: [68, 72] }); const b = figure({ ...base, torso: 104, head: 100, arm: [-104, 18], hl: ['lat', 'upper'] });
  const pulley = P(150, 26);
  const machine = J => seatPad(add(J.hip, 8, 6), 40) + rect(J.knee.x - 8, J.knee.y - 18, 34, 8, C.gear2, 'rx="3"') + rect(J.knee.x + 20, J.knee.y - 10, 5, FLOOR - J.knee.y + 10, C.gear2);
  const left = floor() + cable(pulley, a.J.hand, 212, 100) + machine(a.J) + handle(a.J.hand, 5) + a.svg + label(0, 1, 'start') + startNotes(a.J) + arrow(add(a.J.hand, 14, 10), add(a.J.hand, 14, 50), 0)
    + note(150, 176, ['thigh pad snug,', 'so you do', 'not lift'], { to: add(a.J.knee, 4, -14), size: 10 }) + text(8, 248, barLabel, 10, C.text);
  const right = floor() + cable(pulley, b.J.hand, 212, 100) + machine(b.J) + b.svg + handle(b.J.hand, 5) + label(0, 2, 'bottom') + endNotes(b.J) + arrow(add(b.J.hand, -8, -14), add(b.J.hand, -6, -50), 0);
  page(id, { left, right });
}
D['lat-pulldown-wide'] = () => pulldownPage('lat-pulldown-wide', 'wide grip: hands outside the shoulders',
  J => note(8, 60, ['arms long,', 'shoulders up to', 'the ears, chest tall'], { to: add(J.sh, -4, -4) }),
  J => note(8, 60, ['bar to the upper', 'chest, lean back', 'a little, not a lot'], { to: J.hand }) + note(150, 150, ['elbows down', 'and back'], { to: J.elbow }) + note(90, 250, ['control the way up, do not let it yank you'], { size: 10, color: C.accent }));
D['lat-pulldown-neutral'] = () => pulldownPage('lat-pulldown-neutral', 'V-handle: palms facing each other, hands close',
  J => note(8, 60, ['arms long, reach', 'up, chest tall'], { to: add(J.sh, -4, -4) }),
  J => note(8, 60, ['handle to the upper', 'chest, elbows', 'towards the hips'], { to: J.hand }) + note(150, 150, ['more range than', 'the wide grip'], { to: J.elbow }) + note(90, 250, ['squeeze at the bottom, slow on the way up'], { size: 10, color: C.accent }));
D['seated-cable-row'] = () => {
  const base = { hip: P(70, 210), leg: [-10, 22, -70, 14] };
  const a = figure({ ...base, torso: 78, arm: [-2, 0] }); const b = figure({ ...base, torso: 96, arm: [-152, 12], hl: ['lat', 'upper'] });
  const pulley = P(200, 200); const machine = J => rect(J.hip.x - 26, J.hip.y + 6, 60, 9, C.gear2, 'rx="3"') + rect(J.hip.x - 26, J.hip.y + 15, 200, 4, C.gear2) + line(add(J.ankle, 6, -22), add(J.ankle, 14, 18), C.gear, 10);
  const left = floor() + cable(pulley, a.J.hand, 212, 110) + machine(a.J) + a.svg + handle(a.J.hand, 5) + label(0, 1, 'start') + note(8, 60, ['sit tall, arms long,', 'let the shoulders', 'come forward a bit'], { to: add(a.J.sh, 0, -6) })
    + arrow(add(a.J.hand, -10, 12), add(a.J.hand, -60, 12), 0) + note(8, 248, ['knees soft, feet flat on the plate'], { size: 10 });
  const right = floor() + cable(pulley, b.J.hand, 212, 110) + machine(b.J) + b.svg + handle(b.J.hand, 5) + label(0, 2, 'finish') + note(120, 60, ['handle to the belly', 'button, elbows back'], { to: b.J.hand })
    + note(8, 60, ['squeeze the', 'shoulder blades', 'together, 1 s'], { to: add(b.J.sh, -10, 6) }) + note(8, 248, ['sit tall: no leaning back past this'], { size: 10, color: C.bad }) + arrow(add(b.J.hand, 20, 12), add(b.J.hand, 70, 12), 0) + text(120, 236, 'straighten fully, then pull', 10, C.accent);
  page('seated-cable-row', { left, right });
};
D['db-row'] = () => {
  const base = { hip: P(96, STAND), torso: 14, head: 10, farArm: [-90, -90], legs: { near: [-90, -90, 0], far: [-88, 2, 0, 10] } };
  const a = figure({ ...base, arm: [-90, -90] }); const b = figure({ ...base, arm: [160, -78], hl: ['lat', 'upper'] });
  const bench = J => rect(J.farHand.x - 24, J.farHand.y, 110, 8, C.gear2, 'rx="3"') + rect(J.farHand.x - 14, J.farHand.y + 8, 6, FLOOR - J.farHand.y - 8, C.gear2) + rect(J.farHand.x + 70, J.farHand.y + 8, 6, FLOOR - J.farHand.y - 8, C.gear2);
  const left = floor() + bench(a.J) + a.svg + dbSide(a.J.hand) + label(0, 1, 'start') + dashed(add(a.J.head, 14, 4), add(a.J.hip, -30, 8)) + note(8, 60, ['flat back from head', 'to hips, eyes on', 'the floor'], { to: add(a.J.sh, 0, -6) })
    + note(140, 240, ['one hand and one', 'knee on the bench'], { to: a.J.farHand }) + arrow(add(a.J.hand, 12, -6), add(a.J.hand, 2, -46), 4) + note(8, 248, ['weight is per dumbbell'], { size: 10 });
  const right = floor() + bench(b.J) + b.svg + dbSide(b.J.hand) + label(0, 2, 'top') + note(8, 60, ['elbow close to the', 'body, pull it up', 'to the hip'], { to: b.J.elbow }) + note(140, 240, ['not to the shoulder,', 'no twisting'], { color: C.bad, to: b.J.hand })
    + arrow(add(b.J.hand, 8, 10), add(b.J.hand, 14, 50), -4) + text(130, 100, 'lower slowly', 10, C.accent);
  page('db-row', { left, right });
};

// Arms -----------------------------------------------------------------------
D['triceps-pushdown'] = () => {
  const base = { hip: P(80, STAND), torso: 84, leg: [-90, -90, 0] };
  const a = figure({ ...base, arm: [-78, 30] }); const b = figure({ ...base, arm: [-78, -62], hl: ['upper'] });
  const pulley = P(150, 30);
  const left = floor() + cable(pulley, a.J.hand, 212, 100) + a.svg + handle(a.J.hand, 5) + label(0, 1, 'start') + note(8, 60, ['elbows pinned', 'to the sides'], { to: a.J.elbow }) + note(8, 248, ['slight lean forward, feet planted'], { size: 10 })
    + arrow(add(a.J.hand, 12, 4), add(a.J.hand, 16, 50), -8) + note(150, 120, ['forearms up,', 'hands at', 'chest height'], { to: a.J.hand, size: 10 });
  const right = floor() + cable(pulley, b.J.hand, 212, 100) + b.svg + handle(b.J.hand, 5) + label(0, 2, 'bottom') + note(8, 60, ['elbows have not', 'moved: only the', 'forearms swing'], { to: b.J.elbow })
    + note(150, 240, ['arms fully straight,', 'squeeze the triceps'], { to: b.J.hand, size: 10 }) + arrow(add(b.J.hand, 12, 0), add(b.J.hand, 16, -50), 8) + text(130, 110, 'control the way up', 10, C.accent);
  page('triceps-pushdown', { left, right });
};
D['db-overhead-triceps'] = () => {
  const base = { hip: P(110, STAND), torso: 90, leg: [-90, -90, 0] };
  const a = figure({ ...base, arm: [98, 94] }); const b = figure({ ...base, arm: [98, -156], hl: ['upper'] });
  const left = floor() + a.svg + dbSide(a.J.hand) + label(0, 1, 'top') + note(140, 100, ['both hands under', 'the top plate of', 'one dumbbell'], { to: a.J.hand }) + note(8, 140, ['elbows point', 'forward, close', 'to the head'], { to: a.J.elbow })
    + arrow(add(a.J.hand, -12, 6), add(a.J.hand, -34, 40), -8) + note(8, 248, ['ribs down, do not arch the back'], { size: 10, color: C.bad });
  const right = floor() + b.svg + dbSide(b.J.hand) + label(0, 2, 'bottom') + note(140, 100, ['lower behind the', 'head by bending', 'the elbows only'], { to: b.J.hand }) + note(8, 140, ['elbows stay', 'where they were'], { to: b.J.elbow })
    + arrow(add(b.J.hand, 0, -14), add(b.J.hand, 26, -44), 8) + text(130, 200, 'press back up, arms straight', 10, C.accent);
  page('db-overhead-triceps', { left, right });
};
D['barbell-curl'] = () => {
  const base = { hip: P(90, STAND), torso: 90, leg: [-90, -90, 0] };
  const a = figure({ ...base, arm: [-92, -84] }); const b = figure({ ...base, arm: [-92, 112], hl: ['fore'] });
  const left = floor() + a.svg + plateSide(a.J.hand, 13) + label(0, 1, 'start') + note(140, 90, ['arms straight,', 'bar at the thighs'], { to: a.J.hand }) + note(8, 248, ['bar: log the total weight, bar included'], { size: 10 })
    + arrow(add(a.J.hand, 20, -6), add(a.J.hand, 26, -60), 18) + note(140, 150, ['elbows by', 'the sides'], { to: a.J.elbow });
  const right = floor() + b.svg + plateSide(b.J.hand, 13) + label(0, 2, 'top') + note(140, 60, ['curl to the shoulders,', 'elbows still by the sides'], { to: b.J.hand }) + note(140, 200, ['no swing, no', 'leaning back'], { to: add(b.J.hip, 0, -20), color: C.bad })
    + arrow(add(b.J.hand, 20, 10), add(b.J.hand, 30, 60), -14) + text(130, 130, 'lower slowly, 3 s', 10, C.accent);
  page('barbell-curl', { left, right });
};

// Core -----------------------------------------------------------------------
D['plank'] = () => {
  const a = figure({ hip: P(130, FLOOR - 32), torso: 180, head: 176, arm: [-92, 0], leg: [0, 0, -88, 30], hl: ['abs', 'glute'] });
  const sag = figure({ hip: P(130, FLOOR - 12), torso: 162, head: 150, arm: [-78, 10], leg: [16, -4, -88, 22] });
  const left = floor() + a.svg + label(0, 1, 'hold') + dashed(add(a.J.head, -14, 0), add(a.J.ankle, 10, 0)) + note(120, 60, ['one straight line from', 'head to heels'], { anchor: 'middle' })
    + note(8, 110, ['elbows under', 'the shoulders'], { to: a.J.elbow }) + note(150, 110, ['squeeze the glutes,', 'tuck the ribs'], { to: add(a.J.hip, 0, -6) }) + note(120, 160, ['breathe, look at the floor, log the seconds'], { anchor: 'middle', size: 10 });
  const right = floor() + sag.svg + label(0, 2, 'not like this', C.bad) + cross(add(sag.J.hip, 0, -14)) + note(120, 60, ['hips sagging: the lower', 'back takes the load'], { anchor: 'middle', color: C.bad })
    + note(120, 92, ['hips too high is also wrong: keep the line'], { anchor: 'middle', size: 10, color: C.bad });
  page('plank', { left, right, between: 'vs' });
};
D['side-plank'] = () => {
  const draw = (hipDrop, bad) => {
    const sh = P(70, 180), feet = P(210, 236); const hip = P(140, 208 + hipDrop); const head = add(sh, -12, -18);
    const elbow = add(sh, 0, 56);
    return floor() + line(sh, hip, C.body, 7) + line(hip, feet, C.body, 6) + line(hip, add(feet, 0, 6), C.far, 6) + circle(head, SEG.headR, C.body) + line(sh, add(head, 6, 10), C.body, 4)
      + poly([sh, elbow, add(elbow, 30, 0)], C.body, 5) + poly([sh, add(sh, 26, -34), add(hip, -6, -4)], C.body, 4) + circle(hip, 3.5, C.bg) + circle(elbow, 3, C.bg)
      + (bad ? cross(add(hip, 0, 18)) : circle(hip, 10, C.muscle, 'opacity=".45"'));
  };
  const left = draw(0, false) + label(0, 1, 'hold') + dashed(P(58, 170), P(222, 240)) + note(150, 70, ['elbow under', 'the shoulder'], { to: P(70, 236) }) + note(8, 100, ['hips high and', 'stacked, top hand', 'on the hip'], { to: P(140, 204) })
    + note(120, 254, ['feet stacked, seconds are per side'], { anchor: 'middle', size: 10 });
  const right = draw(18, true) + label(0, 2, 'not like this', C.bad) + note(120, 70, ['hips dropped towards', 'the floor'], { anchor: 'middle', color: C.bad }) + note(120, 254, ['push the hip up until the body is straight'], { anchor: 'middle', size: 10, color: C.bad });
  page('side-plank', { left, right, between: 'vs' });
};

// Cardio ---------------------------------------------------------------------
function rowerPanels() {
  const rail = rect(30, 236, 200, 6, C.gear2, 'rx="2"') + circle(P(212, 212), 22, C.gear2, `stroke="${C.gear}" stroke-width="3"`) + rect(196, 234, 34, 6, C.gear2);
  const foot = J => line(add(J.ankle, 6, -20), add(J.ankle, 14, 14), C.gear, 8);
  const seat = J => rect(J.hip.x - 14, J.hip.y + 6, 28, 7, C.gear, 'rx="3"');
  const a = figure({ hip: P(130, 212), torso: 70, head: 70, arm: [-6, -2], leg: [52, -62, -40, 14] });
  const b = figure({ hip: P(90, 212), torso: 106, head: 100, arm: [-160, 10], leg: [-4, 2, -70, 14], hl: ['lat', 'thigh'] });
  const handleLine = J => line(P(200, 206), J.hand, C.gear, 2) + handle(J.hand, 5);
  const left = rail + foot(a.J) + seat(a.J) + a.svg + handleLine(a.J) + label(0, 1, 'catch') + note(8, 60, ['shins vertical,', 'arms long, lean', 'forward from the hips'], { to: add(a.J.sh, -6, -6) });
  const right = rail + foot(b.J) + seat(b.J) + b.svg + handleLine(b.J) + label(0, 2, 'finish') + note(8, 60, ['legs straight, slight', 'lean back, handle', 'to the lower ribs'], { to: b.J.hand });
  return { left, right };
}
D['rower'] = () => { const { left, right } = rowerPanels();
  page('rower', { left: left + note(120, 250, ['1 legs  2 back  3 arms'], { anchor: 'middle', color: C.accent }) + arrow(P(60, 226), P(120, 226), 0),
    right: right + note(120, 250, ['back: arms, then back, then legs'], { anchor: 'middle', color: C.accent }) + text(120, 236, 'steady pace: you could still talk', 10, C.text, 'text-anchor="middle"') }); };
D['rower-intervals'] = () => { const { left } = rowerPanels();
  const tl = (y) => { let s = text(14, y - 10, '30 s hard, 90 s easy, repeat for the minutes shown', 10, C.text); const x0 = 14, w = 212;
    for (let i = 0; i < 4; i++) { const x = x0 + i * (w / 4); s += rect(x, y, w / 16, 26, C.bad, 'rx="2"') + rect(x + w / 16, y + 10, w / 4 - w / 16 - 2, 16, C.good, 'rx="2"'); }
    return s + text(14, y + 44, 'hard = you could not talk', 10, C.bad) + text(14, y + 58, 'easy = spin it out, breathe', 10, C.good) + text(14, y + 84, 'finish with 2 min easy', 10, C.accent); };
  page('rower-intervals', { left: left + note(120, 250, ['same stroke as the steady row'], { anchor: 'middle', size: 10 }), right: label(0, 2, 'the clock') + tl(100), between: '+' }); };
function bikePanels(bottom = false) {
  const crank = P(126, 222), hip = P(78, 158), bars = P(168, 128);
  const bike = rect(hip.x - 16, hip.y + 4, 32, 7, C.gear, 'rx="3"') + rect(hip.x - 3, hip.y + 11, 6, FLOOR - hip.y - 11, C.gear2) + rect(crank.x - 5, crank.y + 10, 10, FLOOR - crank.y - 10, C.gear2)
    + circle(crank, 18, C.gear2, `stroke="${C.gear}" stroke-width="3"`) + rect(bars.x - 6, bars.y - 4, 22, 6, C.gear, 'rx="3"') + rect(bars.x + 2, bars.y + 2, 6, FLOOR - bars.y - 2, C.gear2);
  const sh = polar(hip, 58, SEG.torso); const arm = ik(sh, add(bars, 2, 0), SEG.upper, SEG.fore, -1);
  const near = bottom ? add(crank, 0, 18) : add(crank, 16, -8), far = bottom ? add(crank, 0, -18) : add(crank, -16, 8);
  const a = figure({ hip, torso: 58, head: 72, arm, legs: { near: [...ik(hip, near, SEG.thigh, SEG.shin, 1), -10, 12], far: [...ik(hip, far, SEG.thigh, SEG.shin, 1), -10, 12] } });
  return { bike, a };
}
D['bike'] = () => { const { bike, a } = bikePanels();
  const left = floor() + bike + a.svg + label(0, 1, 'ride') + note(8, 60, ['saddle at hip height', 'when standing', 'next to the bike'], { to: P(78, 160) }) + note(150, 80, ['hands light on', 'the bars'], { to: a.J.hand })
    + note(120, 250, ['steady pace, conversational'], { anchor: 'middle', size: 10, color: C.accent });
  const { a: b } = bikePanels(true);
  const right = floor() + bike + b.svg + label(0, 2, 'check the knee') + angleArc(b.J.knee, 100, 268, 16, '25–35°') + note(150, 70, ['pedal at the bottom:', 'knee still a little', 'bent, not locked'], { to: b.J.knee })
    + note(8, 248, ['too bent? raise the saddle'], { size: 10 });
  page('bike', { left, right, between: '·' }); };
D['bike-intervals'] = () => { const { bike, a } = bikePanels();
  const left = floor() + bike + a.svg + label(0, 1, 'ride') + note(120, 250, ['same bike, resistance up for the hard bits'], { anchor: 'middle', size: 10 });
  const tl = (y) => { let s = text(14, y - 10, '30 s hard, 90 s easy, repeat for the minutes shown', 10, C.text); const x0 = 14, w = 212;
    for (let i = 0; i < 4; i++) { const x = x0 + i * (w / 4); s += rect(x, y, w / 16, 26, C.bad, 'rx="2"') + rect(x + w / 16, y + 10, w / 4 - w / 16 - 2, 16, C.good, 'rx="2"'); }
    return s + text(14, y + 44, 'hard = you could not talk', 10, C.bad) + text(14, y + 58, 'easy = spin it out, breathe', 10, C.good) + text(14, y + 84, 'finish with 2 min easy', 10, C.accent); };
  page('bike-intervals', { left, right: label(0, 2, 'the clock') + tl(100), between: '+' }); };
D['incline-walk'] = () => {
  const belt = (x0, y0) => { const a = P(x0, y0), b = P(x0 + 190, y0 - 34); return line(a, b, C.gear2, 12) + rect(x0 + 180, y0 - 60, 10, 34, C.gear2) + rect(x0 + 150, y0 - 96, 50, 8, C.gear, 'rx="3"') + rect(x0 + 196, y0 - 96, 6, 70, C.gear2); };
  const a = figure({ hip: P(116, 152), torso: 92, head: 90, arms: { near: [-70, -20], far: [-110, -160] }, legs: { near: [-62, -84, 0], far: [-120, -90, -20, 14] } });
  const left = floor() + belt(30, 250) + a.svg + label(0, 1, 'walk') + angleArc(P(30, 250), 0, 10, 40, '8–12 %') + note(8, 60, ['tall, arms swinging,', 'no holding on'], { to: a.J.hand })
    + note(236, 60, ['5–6 km/h: brisk,', 'you could still talk'], { anchor: 'end', size: 10, color: C.accent });
  const b = figure({ hip: P(118, 152), torso: 104, head: 104, arm: [40, -30], legs: { near: [-70, -84, 0], far: [-110, -90, -20, 14] } });
  const right = floor() + belt(30, 250) + b.svg + label(0, 2, 'not like this', C.bad) + cross(add(b.J.hand, 0, -16)) + note(8, 60, ['hanging off the rails and', 'leaning back cancels', 'most of the incline'], { color: C.bad });
  page('incline-walk', { left, right, between: 'vs' });
};

// ---------- run ----------
for (const f of readdirSync(OUT)) if (f.endsWith('.svg')) unlinkSync(join(OUT, f));
const ids = Object.keys(D); for (const id of ids) D[id]();
console.log(`${ids.length} diagrams written to img/`);
