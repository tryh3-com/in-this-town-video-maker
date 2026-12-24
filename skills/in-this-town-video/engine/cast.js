// Characters: original blocky townsfolk. One merged mesh per bone; every pose is a closed-form function of time.
import * as THREE from 'three';

import { Bucket, bx, cyl, rbox, sph } from './world.js';

const FS = 256;
function drawFace(e, talk, blink, opt) {
  const c = document.createElement('canvas');
  c.width = c.height = FS;
  const x = c.getContext('2d'),
    K = '#1b1512';
  x.lineCap = x.lineJoin = 'round';
  const line = (w, ...p) => {
    x.lineWidth = w;
    x.strokeStyle = K;
    x.beginPath();
    x.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
    x.stroke();
  };
  const curve = (w, a, b, cx, cy, d, f) => {
    x.lineWidth = w;
    x.strokeStyle = K;
    x.beginPath();
    x.moveTo(a, b);
    x.quadraticCurveTo(cx, cy, d, f);
    x.stroke();
  };
  for (const ex of [72, 184]) {
    if (e === 'laugh') line(11, ex - 20, 112, ex, 90, ex + 20, 112);
    else if (blink) line(10, ex - 16, 106, ex + 16, 106);
    else {
      const h = e === 'shock' ? 32 : e === 'fierce' ? 20 : 25;
      x.fillStyle = K;
      x.beginPath();
      x.ellipse(ex, 104, e === 'shock' ? 19 : 15, h, 0, 0, 7);
      x.fill();
      x.fillStyle = '#fff';
      x.beginPath();
      x.ellipse(ex + 5, 94, 6, 8, 0, 0, 7);
      x.fill();
    }
  }
  if (e === 'sad') {
    line(9, 48, 72, 90, 58);
    line(9, 208, 72, 166, 58);
  }
  if (e === 'fierce') {
    line(12, 46, 62, 94, 80);
    line(12, 210, 62, 162, 80);
  }
  if (e === 'shock') {
    curve(8, 52, 54, 72, 40, 92, 54);
    curve(8, 164, 54, 184, 40, 204, 54);
  }
  const mouth = (w, h, y) => {
    x.save();
    x.beginPath();
    x.moveTo(128 - w, y);
    x.lineTo(128 + w, y);
    x.bezierCurveTo(128 + w, y + h * 1.25, 128 - w, y + h * 1.25, 128 - w, y);
    x.closePath();
    x.fillStyle = '#6a1a1c';
    x.fill();
    x.clip();
    x.fillStyle = '#fff';
    x.fillRect(60, y, 140, 9);
    x.fillStyle = '#e8625a';
    x.beginPath();
    x.ellipse(128, y + h, w * 0.75, h * 0.42, 0, 0, 7);
    x.fill();
    x.restore();
    x.lineWidth = 6;
    x.strokeStyle = K;
    x.beginPath();
    x.moveTo(128 - w, y);
    x.lineTo(128 + w, y);
    x.bezierCurveTo(128 + w, y + h * 1.25, 128 - w, y + h * 1.25, 128 - w, y);
    x.closePath();
    x.stroke();
  };
  if (e === 'laugh') mouth(40, 50, 146);
  else if (talk) mouth(e === 'sad' ? 20 : 27, 30, 158);
  else if (e === 'happy') curve(9, 92, 158, 128, 194, 164, 158);
  else if (e === 'smirk') curve(9, 98, 172, 140, 182, 168, 152);
  else if (e === 'sad') curve(9, 100, 182, 128, 156, 156, 182);
  else if (e === 'fierce') line(10, 102, 172, 154, 168);
  else {
    x.fillStyle = '#6a1a1c';
    x.beginPath();
    x.ellipse(128, 176, 15, 20, 0, 0, 7);
    x.fill();
    x.lineWidth = 6;
    x.strokeStyle = K;
    x.stroke();
  }
  if (opt === 'tache') {
    x.fillStyle = '#e9e4da';
    x.beginPath();
    x.ellipse(104, 146, 30, 13, 0.25, 0, 7);
    x.ellipse(152, 146, 30, 13, -0.25, 0, 7);
    x.fill();
  }
  if (opt === 'glasses') {
    x.lineWidth = 9;
    x.strokeStyle = '#a8433c';
    for (const ex of [72, 184]) {
      x.beginPath();
      x.ellipse(ex, 104, 36, 36, 0, 0, 7);
      x.stroke();
    }
    line(8, 108, 100, 148, 100);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const FC = new Map();
const faceTex = (e, talk, blink, opt) => {
  const k = `${e}|${+talk}|${+blink}|${opt}`;
  if (!FC.has(k)) FC.set(k, drawFace(e, talk, blink, opt));
  return FC.get(k);
};

const mat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.62,
});
const HAIR = {
  tufts: (h, c) => {
    h.add(rbox(1.36, 0.5, 1.26, 0.2, 3), c, [0, 1.06, -0.05]);
    h.add(rbox(1.34, 0.75, 0.4, 0.15), c, [0, 0.72, -0.5]);
    for (let i = 0; i < 5; i++)
      h.add(
        new THREE.ConeGeometry(0.24, 0.62, 6),
        c,
        [-0.5 + i * 0.25, 1.42 - Math.abs(i - 2) * 0.05, 0.12 - (i % 2) * 0.3],
        [0.35, 0, 0.45 - i * 0.22]
      );
  },
  bob: (h, c) => {
    h.add(rbox(1.42, 0.5, 1.34, 0.22, 3), c, [0, 1.06, -0.02]);
    for (const k of [-1, 1])
      h.add(rbox(0.24, 1, 1, 0.1), c, [k * 0.66, 0.6, -0.14]);
    h.add(rbox(1.4, 1.1, 0.34, 0.14), c, [0, 0.58, -0.56]);
  },
  short: (h, c) => {
    h.add(rbox(1.34, 0.42, 1.26, 0.18, 3), c, [0, 1.07, -0.04]);
    h.add(rbox(1.32, 0.6, 0.32, 0.12), c, [0, 0.8, -0.5]);
  },
  buns: (h, c) => {
    HAIR.short(h, c);
    for (const k of [-1, 1]) h.add(sph(0.36), c, [k * 0.5, 1.4, -0.1]);
  },
  curly: (h, c) => {
    for (let i = 0; i < 11; i++) {
      const q = i * 2.4,
        r = 0.18 + (i % 4) * 0.14;
      h.add(sph(0.36, 10, 8), c, [
        Math.cos(q) * r * 1.2,
        1.18 + (i % 3) * 0.1,
        Math.sin(q) * r - 0.1,
      ]);
    }
  },
  tails: (h, c) => {
    HAIR.bob(h, c);
    for (const k of [-1, 1]) {
      h.add(sph(0.13, 10, 8), '#ffc53a', [k * 0.86, 0.75, -0.1]);
      h.add(
        rbox(0.32, 0.95, 0.36, 0.14, 3),
        c,
        [k * 1.02, 0.25, -0.12],
        [0, 0, k * 0.25]
      );
    }
  },
  bot: (h, c) => {
    h.add(cyl(0.05, 0.05, 0.7, 8), '#4a4f5c', [0, 1.5, 0]);
    h.add(sph(0.18, 10, 8), c, [0, 1.9, 0]);
    for (const k of [-1, 1])
      h.add(
        cyl(0.24, 0.24, 0.2, 14),
        c,
        [k * 0.68, 0.62, 0],
        [0, 0, Math.PI / 2]
      );
  },
  gran: (h, c) => {
    HAIR.short(h, c);
    h.add(sph(0.46), c, [0, 1.5, -0.22]);
  },
};
const HAT = {
  band: (h) => {
    h.add(rbox(1.31, 0.22, 1.24, 0.08), '#f7f3e8', [0, 0.94, 0]);
    h.add(rbox(1.33, 0.07, 1.26, 0.03), '#1fa39a', [0, 0.94, 0]);
  },
  top: (h) => {
    h.add(cyl(0.95, 0.95, 0.1, 24), '#23202b', [0, 1.18, 0]);
    h.add(cyl(0.66, 0.6, 1.15, 24), '#23202b', [0, 1.75, 0]);
    h.add(cyl(0.64, 0.62, 0.24, 24), '#b5333f', [0, 1.36, 0]);
  },
  post: (h) => {
    h.add(cyl(0.72, 0.66, 0.42, 20), '#2c4f7c', [0, 1.24, -0.03]);
    h.add(cyl(0.82, 0.74, 0.16, 20), '#2c4f7c', [0, 1.47, -0.03]);
    h.add(rbox(1.05, 0.09, 0.5, 0.04), '#1a2433', [0, 1.07, 0.7], [0.2, 0, 0]);
    h.add(rbox(0.3, 0.24, 0.06, 0.03), '#ffc53a', [0, 1.28, 0.67]);
  },
  cop: (h) => {
    h.add(cyl(0.86, 0.68, 0.5, 20), '#25304f', [0, 1.3, -0.03]);
    h.add(rbox(1.05, 0.09, 0.5, 0.04), '#12141c', [0, 1.07, 0.7], [0.2, 0, 0]);
    h.add(sph(0.14, 10, 8), '#ffc53a', [0, 1.34, 0.72]);
  },
  party: (h, c) => {
    h.add(new THREE.ConeGeometry(0.48, 1.15, 18), c, [0, 1.75, 0]);
    h.add(
      new THREE.TorusGeometry(0.36, 0.05, 6, 18),
      '#fff',
      [0, 1.5, 0],
      [Math.PI / 2, 0, 0]
    );
    h.add(sph(0.17, 10, 8), '#fff', [0, 2.34, 0]);
  },
};
export function makeActor(o) {
  const root = new THREE.Group(),
    pose = new THREE.Group(),
    hips = new THREE.Group(),
    chest = new THREE.Group(),
    head = new THREE.Group();
  root.add(pose);
  pose.add(hips);
  hips.add(chest);
  chest.add(head);
  hips.position.y = 1.7;
  head.position.y = 1.56;
  const put = (g, f) => {
    const b = new Bucket();
    f(b);
    g.add(b.mesh(mat));
  };
  const trim = o.trim || '#f7f3e8';
  put(chest, (b) => {
    b.add(rbox(1.56, 1.62, 0.86, 0.13, 3), o.shirt, [0, 0.78, 0]);
    if (o.style === 'track') {
      b.add(bx(0.07, 1.5, 0.03), trim, [0, 0.78, 0.44]);
      b.add(rbox(0.95, 0.22, 0.9, 0.08), trim, [0, 1.5, 0.02]);
      for (const y of [1.08, 0.9])
        b.add(bx(1.5, 0.1, 0.02), trim, [0, y, 0.44]);
    }
    if (o.style === 'hoodie') {
      b.add(rbox(1.2, 0.35, 1.05, 0.16, 3), o.shirt, [0, 1.52, -0.06]);
      b.add(
        rbox(1, 0.5, 0.12, 0.06),
        new THREE.Color(o.shirt).multiplyScalar(0.82),
        [0, 0.35, 0.42]
      );
      for (const k of [-0.2, 0.2])
        b.add(cyl(0.035, 0.035, 0.5, 6), trim, [k, 1.15, 0.46]);
    }
    if (o.style === 'suit') {
      b.add(rbox(0.5, 1.2, 0.04, 0.02), '#f7f3e8', [0, 0.98, 0.43]);
      b.add(rbox(0.18, 0.85, 0.05, 0.02), '#b5333f', [0, 1, 0.46]);
      b.add(
        rbox(0.28, 2.05, 0.93, 0.05),
        '#ffc53a',
        [0, 0.8, 0],
        [0, 0, 0.7],
        [1, 1, 1]
      );
    }
    if (o.style === 'post') {
      for (const y of [1.2, 0.85, 0.5])
        b.add(sph(0.06, 8, 6), '#ffc53a', [0, y, 0.44]);
      b.add(
        rbox(0.16, 2.1, 0.92, 0.04),
        '#8a5a33',
        [0, 0.82, 0],
        [0, 0, -0.72]
      );
      b.add(rbox(0.5, 0.85, 1, 0.1), '#8a5a33', [0.98, -0.05, -0.1]);
    }
    if (o.style === 'gran') {
      b.add(rbox(1.1, 0.24, 0.95, 0.1), '#f7f3e8', [0, 1.5, 0]);
      for (let i = 0; i < 5; i++)
        b.add(sph(0.09, 8, 6), '#f7f3e8', [
          -0.3 + i * 0.15,
          1.3 - Math.sin((i / 4) * Math.PI) * 0.12,
          0.45,
        ]);
      b.add(rbox(1.64, 0.5, 0.94, 0.1), '#e8dcc4', [0, 0.12, 0]);
    }
    if (o.style === 'tie') {
      b.add(rbox(0.5, 0.5, 0.04, 0.02), '#f7f3e8', [0, 1.36, 0.43]);
      b.add(rbox(0.2, 1, 0.05, 0.02), '#b5333f', [0, 0.95, 0.46]);
      b.add(rbox(1.6, 0.2, 0.9, 0.04), '#3a2a20', [0, 0.06, 0]);
    }
    if (o.style === 'bot') {
      b.add(rbox(1.05, 0.75, 0.08, 0.04), '#3a4650', [0, 0.95, 0.43]);
      for (const [k, q] of [
        [-0.3, '#f25f4c'],
        [0, '#ffc53a'],
        [0.3, '#59c16b'],
      ])
        b.add(sph(0.11, 10, 8), q, [k, 0.95, 0.48]);
    }
    if (o.style === 'stripe')
      for (const y of [0.35, 0.75, 1.15])
        b.add(rbox(1.58, 0.18, 0.88, 0.05), trim, [0, y, 0]);
  });
  const limb = (x, y, parent, f) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    put(g, f);
    parent.add(g);
    return g;
  };
  const arms = [-1, 1].map((k) =>
    limb(k * 1.1, 1.38, chest, (b) => {
      b.add(rbox(0.64, 1.28, 0.74, 0.12, 3), o.shirt, [0, -0.42, 0]);
      b.add(rbox(0.56, 0.44, 0.64, 0.13, 3), o.skin, [0, -1.2, 0]);
      if (o.style === 'track')
        b.add(rbox(0.05, 1.2, 0.16, 0.02), trim, [k * 0.32, -0.42, 0]);
    })
  );
  const legs = [-1, 1].map((k) =>
    limb(k * 0.4, 0, hips, (b) => {
      b.add(rbox(0.75, 1.45, 0.8, 0.1, 3), o.pants, [0, -0.7, 0]);
      b.add(rbox(0.8, 0.36, 1, 0.13, 3), o.shoe || '#f1ede4', [0, -1.5, 0.08]);
      b.add(rbox(0.82, 0.1, 1.02, 0.04), '#d8d2c6', [0, -1.65, 0.08]);
      if (o.style === 'track')
        b.add(rbox(0.05, 1.4, 0.16, 0.02), trim, [k * 0.375, -0.7, 0]);
    })
  );
  put(head, (b) => {
    b.add(rbox(1.24, 1.16, 1.14, 0.26, 5), o.skin, [0, 0.6, 0]);
    HAIR[o.hair[0]](b, o.hair[1]);
    if (o.hat) HAT[o.hat[0]](b, o.hat[1]);
  });
  const fm = new THREE.MeshStandardMaterial({
    transparent: true,
    roughness: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), fm);
  face.position.set(0, 0.57, 0.576);
  face.receiveShadow = true;
  head.add(face);
  return {
    root,
    pose,
    hips,
    chest,
    head,
    arms,
    legs,
    fm,
    o,
    seed: o.seed || 0,
  };
}
// main characters the user can pick
export const HEROES = {
  boy: {
    shirt: '#e8553a',
    pants: '#e8553a',
    skin: '#e9b48c',
    hair: ['tufts', '#3a231a'],
    hat: ['band'],
    style: 'track',
    shoe: '#1fa39a',
  },
  girl: {
    shirt: '#8d7bd8',
    pants: '#3b4a68',
    skin: '#d9a077',
    hair: ['tails', '#8a4a2c'],
    style: 'hoodie',
    trim: '#ffc53a',
    shoe: '#f58ac0',
  },
  dad: {
    shirt: '#5a6478',
    pants: '#3a3f52',
    skin: '#f0c7a4',
    hair: ['short', '#6b4a32'],
    style: 'tie',
    face: 'glasses',
    shoe: '#1d1a22',
  },
  robot: {
    shirt: '#7fb0c4',
    pants: '#56707f',
    skin: '#c5d3da',
    hair: ['bot', '#f08a3c'],
    style: 'bot',
    shoe: '#3a4650',
  },
};
export const COSTUMES = {
  teacher: {
    shirt: '#4fb7a8',
    pants: '#6a5a4a',
    skin: '#6b4330',
    hair: ['bob', '#1d1613'],
    style: 'tie',
    face: 'glasses',
    shoe: '#1d1a22',
    seed: 4,
  },
  officer: {
    shirt: '#34466f',
    pants: '#25304f',
    skin: '#d9a077',
    hair: ['short', '#3a231a'],
    hat: ['cop'],
    style: 'post',
    shoe: '#12141c',
    seed: 5,
  },
  mayor: {
    shirt: '#3b3550',
    pants: '#2b2738',
    skin: '#f0c7a4',
    hair: ['short', '#e9e4da'],
    hat: ['top'],
    style: 'suit',
    face: 'tache',
    shoe: '#1d1a22',
    seed: 1,
  },
  mailman: {
    shirt: '#5f93c4',
    pants: '#2c4f7c',
    skin: '#8d5b3e',
    hair: ['short', '#1d1613'],
    hat: ['post'],
    style: 'post',
    shoe: '#1d1a22',
    seed: 2,
  },
  grandma: {
    shirt: '#9a6fb8',
    pants: '#d9c9ae',
    skin: '#f3cfb2',
    hair: ['gran', '#d9d7dc'],
    style: 'gran',
    face: 'glasses',
    shoe: '#d98aa0',
    seed: 3,
  },
};
const P = [
    '#3fa7d6',
    '#59c16b',
    '#ffc53a',
    '#f58ac0',
    '#8d7bd8',
    '#f08a3c',
    '#4fb7a8',
    '#d95d6a',
  ],
  SK = ['#f0c7a4', '#8d5b3e', '#d9a077', '#6b4330', '#f3cfb2'],
  HC = ['#3a231a', '#c98a3a', '#1d1613', '#a2502c', '#e3c477'];
export const extra = (i) => ({
  shirt: P[i % 8],
  pants: ['#3b4a68', '#6a5a4a', '#4a4f5c', '#7a4a52'][i % 4],
  skin: SK[(i * 3) % 5],
  hair: [['bob', 'short', 'curly', 'buns', 'tufts'][i % 5], HC[(i * 2) % 5]],
  hat: i % 2 ? ['party', P[(i + 3) % 8]] : null,
  style: ['hoodie', 'stripe', 'plain'][i % 3],
  face: i % 7 === 3 ? 'glasses' : undefined,
  seed: i + 10,
});

const BEAT = 0.6,
  sin = Math.sin,
  abs = Math.abs,
  PI = Math.PI;
const sm = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const snap = (b) => {
  const f = b - Math.floor(b);
  return Math.floor(b) + sm(0, 0.45, f);
}; // hit the beat, then hold
/** u = seconds since the shot started */
export function setPose(k, move, t, u, face = 'happy', talk = false) {
  const [L, R] = k.arms,
    [A, B] = k.legs,
    b = t / BEAT + (k.seed % 3) * 0.04,
    s = t + k.seed * 1.3;
  k.pose.position.set(0, 0, 0);
  k.pose.rotation.set(0, 0, 0);
  k.hips.position.set(0, 1.7, 0);
  k.hips.rotation.set(0, 0, 0);
  k.chest.rotation.set(0, 0, 0);
  k.chest.scale.setScalar(1);
  k.head.rotation.set(0, 0, 0);
  for (const j of [L, R, A, B]) j.rotation.set(0, 0, 0);
  const bob = abs(sin(b * PI)),
    alt = Math.cos(snap(b) * PI); // alt eases between +1/-1 on each beat
  const step = (q) => {
    k.hips.position.y = 1.7 - q * 0.1;
    A.rotation.z = -0.1 - 0.12 * q;
    B.rotation.z = 0.1 + 0.12 * q;
  };
  if (move === 'groove') {
    step(1 - bob);
    k.hips.position.x = alt * 0.22;
    k.hips.rotation.z = -alt * 0.07;
    k.chest.rotation.y = alt * 0.3;
    k.chest.rotation.z = alt * 0.08;
    k.head.rotation.z = -alt * 0.12;
    L.rotation.set(-1.1 - alt * 0.75, 0, -0.25);
    R.rotation.set(-1.1 + alt * 0.75, 0, 0.25);
    A.rotation.x = Math.max(0, alt) * -0.35;
    B.rotation.x = Math.max(0, -alt) * -0.35;
  } else if (move === 'hands') {
    step(1 - bob);
    k.pose.position.y = bob * 0.22;
    L.rotation.z = -2.75 + alt * 0.3;
    R.rotation.z = 2.75 + alt * 0.3;
    k.chest.rotation.z = alt * 0.1;
    k.head.rotation.x = -0.12;
  } else if (move === 'disco') {
    step(1 - bob);
    const up = alt > 0;
    k.hips.position.x = -alt * 0.2;
    R.rotation.z = 0.55 + (alt + 1) * 0.95;
    R.rotation.x = -0.2;
    L.rotation.z = -0.65;
    L.rotation.x = 0.1;
    k.chest.rotation.y = -alt * 0.35;
    k.head.rotation.y = alt * 0.35;
    k.hips.rotation.z = alt * 0.1;
    B.rotation.z = 0.25 + (up ? 0.05 : 0);
  } else if (move === 'twist') {
    k.hips.position.y = 1.62 + bob * 0.08;
    k.hips.rotation.y = alt * 0.5;
    k.chest.rotation.y = -alt * 0.85;
    L.rotation.set(-1.35, 0, 0.35);
    R.rotation.set(-1.35, 0, -0.35);
    k.head.rotation.y = alt * 0.35;
    A.rotation.x = -0.12;
    B.rotation.x = 0.12;
  } else if (move === 'clap') {
    step(1 - bob);
    const c = abs(alt);
    L.rotation.set(-1.5, 0, 0.1 + c * 0.42);
    R.rotation.set(-1.5, 0, -0.1 - c * 0.42);
    k.head.rotation.z = alt * 0.1;
  } else if (move === 'worm') {
    const q = b * PI;
    k.pose.rotation.x = PI / 2;
    k.pose.position.y = 0.55 + 0.22 * (1 + sin(q));
    k.pose.position.z = -2.2;
    k.hips.rotation.x = 0.28 * sin(q);
    k.chest.rotation.x = -0.18 - 0.34 * sin(q + 0.9);
    k.head.rotation.x = -1.05 + 0.18 * sin(q + 1.2);
    A.rotation.x = B.rotation.x = 0.25 + 0.42 * sin(q - 1.1);
    L.rotation.set(-1.2 + 0.3 * sin(q), 0, -0.25);
    R.rotation.set(-1.2 + 0.3 * sin(q), 0, 0.25);
  } else if (move === 'laugh') {
    const z = abs(sin(s * 11));
    k.pose.position.y = z * 0.07;
    k.chest.rotation.x = 0.16 + sin(s * 2.2) * 0.14;
    k.head.rotation.x = -0.22 - z * 0.08;
    L.rotation.set(-0.85, 0, 0.42);
    R.rotation.set(-0.85, 0, -0.42);
  } else if (move === 'point') {
    const z = abs(sin(s * 11));
    k.pose.position.y = z * 0.06;
    R.rotation.set(-1.52 + z * 0.06, 0, -0.1);
    L.rotation.set(-0.8, 0, 0.42);
    k.chest.rotation.x = 0.1;
    k.head.rotation.x = -0.12 - z * 0.08;
  } else if (move === 'clumsy') {
    const q = sin(u * 5.2);
    k.pose.rotation.z = q * 0.17;
    k.chest.rotation.y = sin(u * 4) * 0.4;
    L.rotation.set(-0.6 + sin(u * 9) * 0.5, 0, -1.3 + q * 0.6);
    R.rotation.set(-0.3 + sin(u * 8 + 2) * 0.5, 0, 1.5 + q * 0.6);
    A.rotation.set(sin(u * 6) * 0.55, 0, 0.18);
    B.rotation.set(-sin(u * 6) * 0.55, 0, -0.18);
    k.head.rotation.z = -q * 0.25;
  } else if (move === 'fall') {
    const d = 0.5,
      f = sm(d, d + 0.42, u),
      i = 1 - sm(0, d, u);
    k.pose.rotation.z = sin(u * 14) * 0.18 * (1 - f);
    L.rotation.set(-2.2 + f * 2.6 + sin(u * 20) * 0.5 * (1 - f), 0, -0.7);
    R.rotation.set(-1.8 + f * 2.3 - sin(u * 20) * 0.5 * (1 - f), 0, 0.7);
    const bounce =
      f >= 1
        ? 0.18 * abs(sin((u - d - 0.42) * 9)) * Math.exp(-(u - d - 0.42) * 6)
        : 0;
    k.pose.position.y = -1.25 * f + bounce;
    k.pose.position.z = -0.5 * f;
    A.rotation.set(-1.5 * f - i * 0.2, 0, -0.18 * f);
    B.rotation.set(-1.45 * f, 0, 0.22 * f);
    k.chest.rotation.x = 0.12 * f;
    k.head.rotation.x = 0.15 * f;
  } else if (move === 'sit') {
    k.pose.position.y = -1.25;
    A.rotation.set(-1.5, 0, -0.18);
    B.rotation.set(-1.45, 0, 0.22);
    L.rotation.set(0.4, 0, -0.35);
    R.rotation.set(0.4, 0, 0.35);
    k.chest.rotation.x = 0.1 + sin(u * 2) * 0.02;
    k.head.rotation.x = 0.1;
    k.head.rotation.y = sin(u * 3) * 0.2;
  } else if (move === 'walk') {
    const q = u * 7.2;
    A.rotation.x = sin(q) * 0.62;
    B.rotation.x = -sin(q) * 0.62;
    L.rotation.set(-sin(q) * 0.55, 0, -0.1);
    R.rotation.set(sin(q) * 0.55, 0, 0.1);
    k.hips.position.y = 1.7 - abs(sin(q)) * 0.09;
    k.chest.rotation.y = sin(q) * 0.09;
  } else if (move === 'spin') {
    step(0.3);
    k.pose.rotation.y = snap(b * 0.5) * PI * 2;
    L.rotation.z = -1.35;
    R.rotation.z = 1.35;
    k.pose.position.y = bob * 0.12;
  } else if (move === 'run') {
    const q = u * 11 + k.seed;
    A.rotation.x = sin(q) * 1.05;
    B.rotation.x = -sin(q) * 1.05;
    L.rotation.set(-sin(q) * 1.1, 0, -0.18);
    R.rotation.set(sin(q) * 1.1, 0, 0.18);
    k.pose.position.y = abs(sin(q)) * 0.22;
    k.chest.rotation.x = 0.2;
    k.chest.rotation.y = sin(q) * 0.14;
  } else if (move === 'sleep') {
    k.pose.rotation.x = -PI / 2;
    k.pose.position.y = 0.5;
    k.pose.position.z = 1.6;
    L.rotation.z = -0.3;
    R.rotation.set(-0.5, 0, -0.2);
    k.chest.scale.setScalar(1 + sin(s * 1.6) * 0.015);
    k.head.rotation.z = 0.12;
  } else if (move === 'hold') {
    const br = sin(s * 2.1);
    L.rotation.set(-1.15 + br * 0.03, 0, 0.32);
    R.rotation.set(-1.15 + br * 0.03, 0, -0.32);
    k.chest.rotation.y = sin(s * 0.9) * 0.08;
    k.head.rotation.x = 0.1;
  } else if (move === 'show') {
    const br = abs(sin(b * PI));
    L.rotation.z = -2.7;
    R.rotation.z = 2.7;
    k.pose.position.y = br * 0.12;
    k.head.rotation.x = -0.12;
  } else if (move === 'eat') {
    const q = 0.5 + 0.5 * sin(s * 6);
    L.rotation.set(-1.5 - q * 0.45, 0, 0.42);
    R.rotation.set(-1.5 - q * 0.45, 0, -0.42);
    k.head.rotation.x = 0.16 - q * 0.12;
  } else if (move === 'cry') {
    const z = sin(s * 9);
    k.chest.rotation.x = 0.2 + z * 0.02;
    k.head.rotation.x = 0.28 + z * 0.03;
    L.rotation.set(-2.05, 0, 0.55);
    R.rotation.set(-2.05, 0, -0.55);
  } else if (move === 'jump') {
    const q = Math.max(0, sin(b * PI * 1.2));
    k.pose.position.y = q * 1.05;
    L.rotation.z = -1.1 - q * 1.5;
    R.rotation.z = 1.1 + q * 1.5;
    A.rotation.set(-q * 0.5, 0, -0.12);
    B.rotation.set(q * 0.4, 0, 0.12);
  } else if (move === 'wave') {
    R.rotation.set(0, 0, 2.5 + sin(s * 9) * 0.35);
    L.rotation.z = -0.12;
    k.head.rotation.z = -0.08;
    k.chest.rotation.z = -0.04;
  } else if (move === 'scared') {
    const z = sin(s * 38) * 0.03;
    k.pose.position.x = z;
    k.hips.position.y = 1.58;
    L.rotation.set(-1.9, 0, 0.5);
    R.rotation.set(-1.9, 0, -0.5);
    k.chest.rotation.x = 0.12;
    k.head.rotation.y = sin(s * 2.4) * 0.35;
  } else if (move === 'sneak') {
    const q = u * 4.4;
    A.rotation.x = sin(q) * 0.55 - 0.25;
    B.rotation.x = -sin(q) * 0.55 - 0.25;
    k.hips.position.y = 1.5;
    k.chest.rotation.x = 0.38;
    L.rotation.set(-1.2, 0, 0.1);
    R.rotation.set(-1.2 + sin(q) * 0.2, 0, -0.1);
    k.head.rotation.y = sin(q * 0.5) * 0.6;
    k.head.rotation.x = -0.3;
  } else if (move === 'look') {
    k.head.rotation.x = -0.42;
    k.chest.rotation.x = -0.12;
    L.rotation.z = -0.15;
    R.rotation.set(-2.5, 0, -0.35);
  } else if (move === 'float') {
    k.pose.position.y = 1.5 + sin(s * 1.8) * 0.35;
    k.pose.rotation.z = sin(s * 1.1) * 0.12;
    L.rotation.z = -1.3 + sin(s * 2) * 0.2;
    R.rotation.z = 1.3 - sin(s * 2) * 0.2;
    A.rotation.x = 0.25 + sin(s * 2.2) * 0.2;
    B.rotation.x = 0.1 - sin(s * 2.2) * 0.2;
  } else if (move === 'work') {
    const q = abs(sin(s * 5));
    R.rotation.set(-2.3 + q * 1.5, 0, -0.1);
    L.rotation.set(-1, 0, 0.2);
    k.chest.rotation.x = 0.1 + q * 0.16;
  } else {
    const br = sin(s * 1.9);
    k.chest.rotation.x = br * 0.015;
    k.chest.rotation.y = sin(s * 0.8) * 0.05;
    k.head.rotation.y = sin(s * 0.9) * 0.08;
    k.head.rotation.z = sin(s * 1.1) * 0.04;
    L.rotation.z = -0.07 - br * 0.02;
    R.rotation.z = 0.07 + br * 0.02;
    if (move === 'slump') {
      k.chest.rotation.x = 0.14;
      k.head.rotation.x = 0.22;
    }
    if (move === 'fists') {
      L.rotation.set(-0.25, 0, -0.22);
      R.rotation.set(-0.25, 0, 0.22);
      k.head.rotation.x = 0.06;
    }
  }
  const blink = move === 'sleep' || (s * 0.37) % 1 < 0.045;
  const tex = faceTex(face, talk, blink, k.o.face);
  if (k.fm.map !== tex) {
    const first = !k.fm.map;
    k.fm.map = tex;
    if (first) k.fm.needsUpdate = true;
  }
}
