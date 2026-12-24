// Original low-poly props. Every one fits in a 1-unit box; the film holds it in the hands or stands a giant copy on the ground.
import * as THREE from 'three';

import { Bucket, bx, cyl, rbox, sph } from './world.js';

const PI = Math.PI,
  cone = (r, h, n = 16) => new THREE.ConeGeometry(r, h, n),
  ring = (r, t, a = PI * 2) => new THREE.TorusGeometry(r, t, 8, 24, a);
const flat = (pts, d = 0.16) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 2,
  });
};
const star = () =>
  flat(
    Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 ? 0.21 : 0.5,
        q = PI / 2 + (i * PI) / 5;
      return [Math.cos(q) * r, Math.sin(q) * r];
    })
  );
const heart = () =>
  flat(
    Array.from({ length: 40 }, (_, i) => {
      const t = (i / 40) * PI * 2;
      return [
        (16 * Math.sin(t) ** 3) / 34,
        (13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t)) /
          34,
      ];
    })
  );
export const PROPS = {
  book: (b) => {
    b.add(rbox(0.9, 0.7, 0.16, 0.03), '#b5333f', [0, 0, 0]);
    b.add(bx(0.82, 0.62, 0.17), '#f7f3e8', [0.05, 0, 0]);
    b.add(rbox(0.9, 0.7, 0.05, 0.02), '#d1484f', [0, 0, 0.09]);
    b.add(bx(0.4, 0.08, 0.02), '#ffc53a', [0, 0.12, 0.12]);
  },
  phone: (b) => {
    b.add(rbox(0.5, 0.9, 0.1, 0.06, 3), '#1d2030', [0, 0, 0]);
    b.add(bx(0.42, 0.74, 0.02), '#7fd0ff', [0, 0.02, 0.055]);
    b.add(bx(0.24, 0.16, 0.02), '#fff', [0, 0.15, 0.062]);
  },
  burger: (b) => {
    b.add(sph(0.5), '#d8923f', [0, 0.12, 0], [0, 0, 0], [1, 0.62, 1]);
    b.add(cyl(0.53, 0.53, 0.09, 20), '#59c16b', [0, 0.06, 0]);
    b.add(cyl(0.5, 0.5, 0.14, 20), '#6b3a26', [0, -0.05, 0]);
    b.add(bx(0.8, 0.05, 0.8), '#ffc53a', [0, 0.02, 0], [0, 0.78, 0]);
    b.add(cyl(0.49, 0.44, 0.18, 20), '#d8923f', [0, -0.21, 0]);
    for (let i = 0; i < 9; i++)
      b.add(sph(0.03, 6, 4), '#fff3cf', [
        Math.cos(i * 2.4) * 0.09 * (i % 4),
        0.42 - (i % 4) * 0.03,
        Math.sin(i * 2.4) * 0.09 * (i % 4),
      ]);
  },
  cheese: (b) => {
    b.add(
      flat(
        [
          [-0.5, -0.3],
          [0.5, -0.3],
          [0.5, 0.05],
          [-0.5, 0.3],
        ],
        0.6
      ),
      '#ffc53a',
      [0, 0, -0.3]
    );
    for (const [x, y] of [
      [-0.2, 0],
      [0.15, -0.15],
      [0.32, -0.02],
    ])
      b.add(sph(0.09, 10, 8), '#e09a22', [x, y, 0.33], [0, 0, 0], [1, 1, 0.3]);
  },
  pizza: (b) => {
    b.add(
      flat(
        [
          [-0.42, 0.4],
          [0.42, 0.4],
          [0, -0.5],
        ],
        0.08
      ),
      '#ffcf5c',
      [0, 0, 0]
    );
    b.add(rbox(0.95, 0.16, 0.18, 0.07), '#c9823a', [0, 0.44, 0.04]);
    for (const [x, y] of [
      [-0.15, 0.2],
      [0.17, 0.12],
      [0, -0.12],
    ])
      b.add(cyl(0.1, 0.1, 0.05, 14), '#c0392b', [x, y, 0.13], [PI / 2, 0, 0]);
  },
  banana: (b) => {
    for (let i = 0; i < 7; i++) {
      const q = -0.9 + i * 0.3;
      b.add(
        sph(0.16 - Math.abs(i - 3) * 0.018, 10, 8),
        i === 0 || i === 6 ? '#6b4a32' : '#ffd84a',
        [Math.sin(q) * 0.5, 0.35 - Math.cos(q) * 0.5, 0],
        [0, 0, q],
        [1.2, 1, 1]
      );
    }
  },
  fish: (b) => {
    b.add(sph(0.36), '#4aa3c9', [0, 0, 0], [0, 0, 0], [1.25, 0.75, 0.42]);
    b.add(
      cone(0.26, 0.36, 4),
      '#2f7fa6',
      [0.5, 0, 0],
      [0, 0, PI / 2],
      [1, 1, 0.35]
    );
    b.add(
      cone(0.16, 0.25, 4),
      '#2f7fa6',
      [0, 0.28, 0],
      [0, 0, 0.4],
      [1, 1, 0.3]
    );
    b.add(sph(0.07, 8, 6), '#fff', [-0.27, 0.07, 0.12]);
    b.add(sph(0.035, 8, 6), '#111', [-0.29, 0.07, 0.18]);
  },
  egg: (b) => {
    b.add(sph(0.42), '#f7ecd6', [0, 0, 0], [0, 0, 0], [0.85, 1.15, 0.85]);
    for (let i = 0; i < 6; i++)
      b.add(sph(0.05, 6, 4), '#d9b98a', [
        Math.cos(i * 1.9) * 0.3,
        -0.2 + i * 0.09,
        Math.sin(i * 1.9) * 0.3,
      ]);
  },
  soap: (b) => {
    b.add(rbox(0.9, 0.42, 0.55, 0.16, 4), '#f58ac0', [0, 0, 0]);
    for (let i = 0; i < 6; i++)
      b.add(sph(0.07 + rnd3(i) * 0.09, 10, 8), '#e8f6ff', [
        -0.4 + i * 0.16,
        0.28 + (i % 2) * 0.14,
        0.1,
      ]);
  },
  cup: (b) => {
    b.add(cyl(0.34, 0.26, 0.7, 20), '#f7f3e8', [0, 0, 0]);
    b.add(cyl(0.3, 0.3, 0.03, 20), '#6b3a26', [0, 0.34, 0]);
    b.add(ring(0.18, 0.05), '#f7f3e8', [0.36, 0, 0]);
    b.add(cyl(0.345, 0.31, 0.2, 20), '#e8553a', [0, 0.02, 0]);
  },
  umbrella: (b) => {
    b.add(cyl(0.03, 0.03, 1.5, 8), '#4a3a30', [0, 0.2, 0]);
    b.add(
      new THREE.SphereGeometry(0.75, 20, 8, 0, PI * 2, 0, PI / 2.4),
      '#d1383a',
      [0, 0.42, 0]
    );
    b.add(ring(0.1, 0.03, PI), '#4a3a30', [0.1, -0.54, 0], [0, 0, PI]);
  },
  broom: (b) => {
    b.add(cyl(0.05, 0.05, 1.7, 8), '#a87446', [0, 0.3, 0]);
    b.add(cyl(0.12, 0.3, 0.5, 12), '#e3c477', [0, -0.7, 0]);
    b.add(cyl(0.14, 0.14, 0.08, 12), '#b5333f', [0, -0.45, 0]);
  },
  balloon: (b) => {
    b.add(sph(0.45), '#e8553a', [0, 0.95, 0], [0, 0, 0], [0.9, 1.1, 0.9]);
    b.add(cone(0.08, 0.12, 8), '#b5333f', [0, 0.42, 0]);
    b.add(cyl(0.012, 0.012, 0.95, 4), '#eee', [0, -0.05, 0]);
  },
  gift: (b) => {
    b.add(rbox(0.8, 0.7, 0.8, 0.05), '#59c16b', [0, 0, 0]);
    b.add(bx(0.18, 0.72, 0.82), '#ffc53a', [0, 0, 0]);
    b.add(bx(0.82, 0.72, 0.18), '#ffc53a', [0, 0, 0]);
    for (const k of [-1, 1])
      b.add(ring(0.15, 0.05), '#ffc53a', [k * 0.15, 0.46, 0], [0, 0, 0]);
  },
  clock: (b) => {
    b.add(cyl(0.48, 0.48, 0.18, 28), '#e8553a', [0, 0, 0], [PI / 2, 0, 0]);
    b.add(cyl(0.4, 0.4, 0.2, 28), '#f7f3e8', [0, 0, 0], [PI / 2, 0, 0]);
    b.add(bx(0.05, 0.3, 0.03), '#1d2030', [0, 0.13, 0.12]);
    b.add(bx(0.22, 0.05, 0.03), '#1d2030', [0.09, 0, 0.12]);
    for (const k of [-1, 1])
      b.add(sph(0.16, 12, 8), '#ffc53a', [k * 0.3, 0.46, 0]);
  },
  money: (b) => {
    b.add(sph(0.42), '#8a6b3f', [0, -0.05, 0], [0, 0, 0], [1, 0.95, 0.85]);
    b.add(cyl(0.2, 0.12, 0.22, 12), '#8a6b3f', [0, 0.42, 0]);
    b.add(ring(0.14, 0.04), '#e3c477', [0, 0.33, 0], [PI / 2, 0, 0]);
    b.add(
      cyl(0.17, 0.17, 0.05, 18),
      '#ffc53a',
      [0, -0.05, 0.36],
      [PI / 2, 0, 0]
    );
  },
  coin: (b) => {
    b.add(cyl(0.46, 0.46, 0.13, 28), '#ffc53a', [0, 0, 0], [PI / 2, 0, 0]);
    b.add(ring(0.36, 0.035), '#d99a1f', [0, 0, 0.07]);
    b.add(star(), '#d99a1f', [0, 0, 0.03], [0, 0, 0], [0.45, 0.45, 0.4]);
  },
  guitar: (b) => {
    b.add(sph(0.36), '#d8773f', [0, -0.35, 0], [0, 0, 0], [1, 1, 0.35]);
    b.add(sph(0.27), '#d8773f', [0, 0, 0], [0, 0, 0], [1, 1, 0.42]);
    b.add(cyl(0.1, 0.1, 0.05, 16), '#3a231a', [0, -0.17, 0.12], [PI / 2, 0, 0]);
    b.add(bx(0.11, 0.9, 0.07), '#5b3b2a', [0, 0.6, 0.06]);
    b.add(rbox(0.2, 0.22, 0.08, 0.03), '#3a231a', [0, 1.08, 0.06]);
  },
  ball: (b) => {
    b.add(sph(0.45), '#f08a3c', [0, 0, 0]);
    b.add(ring(0.452, 0.015), '#3a231a', [0, 0, 0]);
    b.add(ring(0.452, 0.015), '#3a231a', [0, 0, 0], [0, PI / 2, 0]);
    b.add(ring(0.452, 0.015), '#3a231a', [0, 0, 0], [PI / 2, 0, 0]);
  },
  trophy: (b) => {
    b.add(cyl(0.36, 0.18, 0.55, 20), '#ffc53a', [0, 0.2, 0]);
    for (const k of [-1, 1])
      b.add(ring(0.17, 0.04), '#e0a030', [k * 0.38, 0.24, 0]);
    b.add(cyl(0.06, 0.06, 0.25, 10), '#e0a030', [0, -0.17, 0]);
    b.add(rbox(0.5, 0.2, 0.5, 0.04), '#5b3b2a', [0, -0.38, 0]);
  },
  crown: (b) => {
    b.add(cyl(0.42, 0.38, 0.28, 20), '#ffc53a', [0, -0.1, 0]);
    for (let i = 0; i < 6; i++) {
      const q = (i * PI) / 3;
      b.add(cone(0.13, 0.35, 8), '#ffc53a', [
        Math.cos(q) * 0.34,
        0.18,
        Math.sin(q) * 0.34,
      ]);
      b.add(sph(0.06, 8, 6), i % 2 ? '#e8553a' : '#3fa7d6', [
        Math.cos(q) * 0.34,
        0.38,
        Math.sin(q) * 0.34,
      ]);
    }
  },
  star: (b) => b.add(star(), '#ffc53a', [0, 0, -0.08]),
  heart: (b) => b.add(heart(), '#e8456a', [0, 0, -0.08]),
  bulb: (b) => {
    b.add(sph(0.36), '#ffe89a', [0, 0.15, 0]);
    b.add(cyl(0.18, 0.18, 0.28, 14), '#9aa3b2', [0, -0.28, 0]);
    b.add(sph(0.12, 8, 6), '#4a4f5c', [0, -0.44, 0]);
  },
  key: (b) => {
    b.add(ring(0.2, 0.07), '#ffc53a', [0, 0.32, 0]);
    b.add(rbox(0.12, 0.7, 0.12, 0.03), '#ffc53a', [0, -0.15, 0]);
    for (const y of [-0.42, -0.25])
      b.add(bx(0.24, 0.1, 0.1), '#ffc53a', [0.14, y, 0]);
  },
  box: (b) => {
    b.add(rbox(0.9, 0.7, 0.8, 0.04), '#b98352', [0, 0, 0]);
    b.add(bx(0.2, 0.72, 0.82), '#d8b88a', [0, 0, 0]);
  },
  plant: (b) => {
    b.add(cyl(0.3, 0.22, 0.4, 16), '#c25b4e', [0, -0.28, 0]);
    for (let i = 0; i < 7; i++)
      b.add(
        sph(0.2, 8, 6),
        i % 2 ? '#4a8c43' : '#5a9c4c',
        [
          Math.cos(i * 0.9) * 0.2,
          0.1 + (i % 3) * 0.16,
          Math.sin(i * 0.9) * 0.2,
        ],
        [0, 0, i],
        [0.6, 1.2, 0.6]
      );
  },
  duck: (b) => {
    b.add(sph(0.36), '#ffd84a', [0, -0.12, 0], [0, 0, 0], [0.95, 0.8, 1.15]);
    b.add(sph(0.24), '#ffd84a', [0, 0.26, 0.18]);
    b.add(rbox(0.22, 0.09, 0.2, 0.04), '#f08a3c', [0, 0.22, 0.44]);
    for (const k of [-1, 1])
      b.add(sph(0.04, 8, 6), '#111', [k * 0.11, 0.33, 0.38]);
  },
  cat: (b) => {
    b.add(rbox(0.5, 0.45, 0.8, 0.16, 3), '#f0a050', [0, -0.2, -0.05]);
    b.add(rbox(0.52, 0.46, 0.44, 0.14, 3), '#f0a050', [0, 0.16, 0.36]);
    for (const k of [-1, 1]) {
      b.add(cone(0.12, 0.22, 4), '#d8803a', [k * 0.17, 0.46, 0.34]);
      b.add(sph(0.05, 8, 6), '#111', [k * 0.13, 0.2, 0.58]);
      for (const z of [-0.3, 0.2])
        b.add(rbox(0.13, 0.25, 0.13, 0.04), '#d8803a', [k * 0.17, -0.45, z]);
    }
    b.add(cyl(0.05, 0.07, 0.6, 8), '#d8803a', [0, 0.12, -0.52], [-0.5, 0, 0]);
    b.add(sph(0.04, 6, 4), '#e8456a', [0, 0.12, 0.6]);
  },
  mask: (b) => {
    b.add(sph(0.45), '#f7f3e8', [0, 0, -0.1], [0, 0, 0], [0.85, 1.05, 0.5]);
    for (const k of [-1, 1])
      b.add(
        sph(0.1, 10, 8),
        '#1d2030',
        [k * 0.16, 0.1, 0.1],
        [0, 0, 0],
        [1, 1.3, 0.4]
      );
    b.add(rbox(0.3, 0.06, 0.05, 0.02), '#b5333f', [0, -0.22, 0.12]);
  },
  pillow: (b) => {
    b.add(rbox(1.05, 0.65, 0.4, 0.2, 4), '#dfe8f7', [0, 0, 0]);
    for (const k of [-0.25, 0, 0.25])
      b.add(bx(0.06, 0.6, 0.41), '#8fb4e0', [k, 0, 0]);
  },
};
function rnd3(i) {
  const x = Math.sin(i * 127.1) * 43758.5;
  return x - Math.floor(x);
}
const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.55,
  }),
  geo = new Map();
export function makeProp(name) {
  if (!geo.has(name)) {
    const b = new Bucket();
    PROPS[name](b);
    geo.set(name, b.mesh(mat).geometry);
  }
  const m = new THREE.Mesh(geo.get(name), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}
