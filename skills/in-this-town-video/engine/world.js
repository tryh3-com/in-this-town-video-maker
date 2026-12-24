// The town: houses, street, driveway, plaza + stage. Static geometry is merged into a few vertex-colored meshes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rbox = (w, h, d, r = 0.08, s = 2) =>
  new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
export const sph = (r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b);
export const rnd = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const _o = new THREE.Object3D();
export class Bucket {
  constructor() {
    this.parts = [];
  }
  add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], base = null) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes))
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.clearGroups();
    _o.position.set(...p);
    _o.rotation.set(...r);
    _o.scale.set(...s);
    _o.updateMatrix();
    const m = base ? base.clone().multiply(_o.matrix) : _o.matrix;
    g.applyMatrix4(m);
    const c = new THREE.Color(color),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = c.r;
      a[i * 3 + 1] = c.g;
      a[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(g);
  }
  mesh(mat, shadow = [true, true]) {
    const m = new THREE.Mesh(mergeGeometries(this.parts), mat);
    m.castShadow = shadow[0];
    m.receiveShadow = shadow[1];
    return m;
  }
}

// world-space value noise breaks up flat colors (grass, asphalt, plaster)
export function grain(mat, amt, scale) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGW;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGW=(modelMatrix*vec4(position,1.)).xyz;'
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vGW; float gh(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
float gn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\ndiffuseColor.rgb*=1.+${amt.toFixed(3)}*(gn(vGW*${scale.toFixed(2)})+.6*gn(vGW*${(scale * 5).toFixed(2)})-.8);`
      );
  };
  mat.customProgramCacheKey = () => `g${amt}_${scale}`;
  return mat;
}
const at = (x, y, z, yaw = 0) =>
  new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);

export function buildWorld(scene) {
  const S = new Bucket(),
    G = new Bucket(),
    WIN = new Bucket(),
    BULB = new Bucket(),
    LAMPS = [];
  const add = (base) => (g, c, p, r, s) => S.add(g, c, p, r, s, base);

  function gable(a, w, d, y, rise, color, wall) {
    // ridge along x
    const run = d / 2 + 0.9,
      len = Math.hypot(run, rise),
      ang = Math.atan2(rise, run);
    for (const k of [1, -1]) {
      a(
        rbox(w + 1.6, 0.35, len + 0.2, 0.06),
        color,
        [0, y + rise / 2 + 0.1, (k * run) / 2],
        [k * ang, 0, 0]
      );
      for (let i = 1; i < 6; i++) {
        const f = i / 6;
        a(
          bx(w + 1.62, 0.07, 0.09),
          new THREE.Color(color).multiplyScalar(0.7),
          [0, y + rise * (1 - f) + 0.32, k * run * f],
          [k * ang, 0, 0]
        );
      }
    }
    const t = new THREE.Shape();
    t.moveTo(-d / 2, 0);
    t.lineTo(d / 2, 0);
    t.lineTo(0, (rise * (d / 2)) / run);
    t.closePath();
    const g = new THREE.ExtrudeGeometry(t, {
      depth: w - 0.2,
      bevelEnabled: false,
    });
    a(g, wall, [-(w - 0.2) / 2, y, 0], [0, Math.PI / 2, 0]);
  }
  function windowAt(base, a, x, y, z, w, h, shutter, lit) {
    a(rbox(w + 0.4, h + 0.4, 0.25, 0.05), '#f3eee2', [x, y, z]);
    (lit ? WIN : S).add(
      bx(w, h, 0.1),
      lit ? '#ffd693' : '#33425c',
      [x, y, z + 0.12],
      [0, 0, 0],
      [1, 1, 1],
      base
    );
    a(bx(0.1, h, 0.08), '#f3eee2', [x, y, z + 0.2]);
    a(bx(w, 0.1, 0.08), '#f3eee2', [x, y, z + 0.2]);
    a(rbox(w + 0.7, 0.18, 0.5, 0.05), '#f3eee2', [
      x,
      y - h / 2 - 0.22,
      z + 0.12,
    ]);
    if (shutter)
      for (const k of [-1, 1])
        a(rbox(0.6, h + 0.2, 0.14, 0.04), shutter, [
          x + k * (w / 2 + 0.55),
          y,
          z + 0.06,
        ]);
  }
  function house(x, z, yaw, wall, roof, trim, seed) {
    const base = at(x, 0, z, yaw),
      a = add(base),
      W = 15,
      D = 11,
      H = 8.6,
      f = D / 2;
    a(bx(W + 0.4, 0.8, D + 0.4), '#8d8478', [0, 0.4, 0]);
    a(rbox(W, H, D, 0.1), wall, [0, H / 2 + 0.3, 0]);
    const dark = new THREE.Color(wall).multiplyScalar(0.82);
    for (let i = 0; i < 12; i++) {
      a(bx(W + 0.04, 0.05, 0.04), dark, [0, 1.2 + i * 0.66, f]);
      a(bx(0.04, 0.05, D), dark, [W / 2, 1.2 + i * 0.66, 0]);
      a(bx(0.04, 0.05, D), dark, [-W / 2, 1.2 + i * 0.66, 0]);
    }
    for (const k of [-1, 1])
      a(bx(0.35, H, 0.35), '#f3eee2', [(k * W) / 2, H / 2 + 0.3, f]);
    gable(a, W, D, H + 0.3, 4.6, roof, wall);
    a(rbox(1.3, 3.6, 1.3, 0.06), '#9a4b38', [W * 0.3, H + 4, -1.5]);
    a(rbox(1.6, 0.35, 1.6, 0.05), '#6f3427', [W * 0.3, H + 5.8, -1.5]);
    const dx = seed % 2 ? -3.6 : 3.6; // door + porch
    a(rbox(2.7, 4.9, 0.3, 0.06), '#f3eee2', [dx, 3.1, f]);
    a(rbox(2.1, 4.4, 0.3, 0.06), trim, [dx, 2.95, f + 0.1]);
    a(sph(0.12, 8, 6), '#e6c25a', [dx + 0.75, 2.9, f + 0.32]);
    a(rbox(5, 0.7, 3, 0.08), '#b9b0a2', [dx, 0.35, f + 1.5]);
    a(rbox(3.4, 0.35, 1, 0.08), '#a79e90', [dx, 0.17, f + 3.4]);
    for (const k of [-1, 1])
      a(rbox(0.32, 5, 0.32, 0.06), '#f3eee2', [dx + k * 2.1, 3.1, f + 2.6]);
    a(rbox(5.6, 0.3, 3.6, 0.08), roof, [dx, 5.7, f + 1.5], [0.12, 0, 0]);
    windowAt(base, a, -dx, 3.4, f, 2.9, 2.5, trim, rnd(seed) > 0.2);
    windowAt(base, a, -4, 7.1, f, 1.9, 1.9, trim, rnd(seed + 9) > 0.45);
    windowAt(base, a, 3.4, 7.1, f, 1.9, 1.9, trim, rnd(seed + 5) > 0.45);
    for (let i = 0; i < 4; i++)
      a(
        sph(0.95, 10, 8),
        i % 2 ? '#3f7d3a' : '#4c8c42',
        [-dx - 2.6 + i * 1.65, 0.8, f + 1.1],
        [0, i, 0],
        [1, 0.85, 0.9]
      );
    BULB.add(
      sph(0.2, 8, 6),
      '#ffdf9e',
      [dx, 5.2, f + 1.2],
      [0, 0, 0],
      [1, 1, 1],
      base
    );
  }
  function tree(x, z, s, seed) {
    const a = add(at(x, 0, z, seed));
    a(cyl(0.28 * s, 0.45 * s, 4 * s, 8), '#6b4a32', [0, 2 * s, 0]);
    const cs = ['#3c7a3b', '#4a8c43', '#5a9c4c'];
    for (let i = 0; i < 6; i++) {
      const q = i * 1.05 + seed;
      a(
        new THREE.IcosahedronGeometry((1.45 + rnd(seed + i) * 0.5) * s, 2),
        cs[i % 3],
        [
          Math.cos(q) * 1.15 * s * (i ? 1 : 0),
          (4.5 + (i % 3) * 0.75) * s,
          Math.sin(q) * 1.15 * s * (i ? 1 : 0),
        ]
      );
    }
  }
  function lamp(x, z, side) {
    const a = add(at(x, 0, z));
    a(cyl(0.3, 0.38, 0.6, 10), '#23262e', [0, 0.3, 0]);
    a(cyl(0.11, 0.15, 8.4, 8), '#23262e', [0, 4.2, 0]);
    a(rbox(1.9, 0.16, 0.16, 0.04), '#23262e', [side * 0.85, 8.3, 0]);
    a(cyl(0.3, 0.6, 0.45, 12), '#23262e', [side * 1.6, 8.15, 0]);
    BULB.add(sph(0.33, 10, 8), '#ffe6b0', [x + side * 1.6, 7.9, z]);
    LAMPS.push([x + side * 1.6, 7.9, z]);
  }
  function car(x, z, yaw, color) {
    const a = add(at(x, 0, z, yaw)),
      dk = new THREE.Color(color).multiplyScalar(0.75);
    a(rbox(3.7, 1.3, 8, 0.35, 3), color, [0, 1.35, 0]);
    a(rbox(3.2, 1.35, 4.2, 0.4, 3), color, [0, 2.5, -0.4]);
    a(rbox(3.26, 0.85, 3.4, 0.2), '#1d2738', [0, 2.55, -0.4]);
    a(rbox(2.7, 0.85, 4.28, 0.2), '#1d2738', [0, 2.55, -0.4]);
    a(rbox(3.8, 0.35, 0.4, 0.1), '#d8d8d8', [0, 0.95, 4]);
    a(rbox(3.8, 0.35, 0.4, 0.1), '#d8d8d8', [0, 0.95, -4]);
    a(rbox(3.78, 0.12, 7.6, 0.05), dk, [0, 1.45, 0]);
    for (const i of [-1, 1]) {
      for (const k of [-2.5, 2.5]) {
        a(
          cyl(0.78, 0.78, 0.55, 18),
          '#17181c',
          [i * 1.7, 0.78, k],
          [0, 0, Math.PI / 2]
        );
        a(
          cyl(0.42, 0.42, 0.6, 12),
          '#c9ccd2',
          [i * 1.7, 0.78, k],
          [0, 0, Math.PI / 2]
        );
      }
      a(rbox(0.7, 0.4, 0.15, 0.08), '#fff3cf', [i * 1.3, 1.55, 4]);
      a(rbox(0.7, 0.35, 0.15, 0.08), '#c22a2a', [i * 1.3, 1.55, -4]);
    }
  }
  function fence(x, z, n, yaw, c = '#96694a') {
    const a = add(at(x, 0, z, yaw));
    for (let i = 0; i < n; i++)
      a(
        rbox(0.86, 4.6 + (i % 2) * 0.12, 0.16, 0.05),
        new THREE.Color(c).multiplyScalar(0.85 + rnd(i + x) * 0.25),
        [i * 0.92, 2.3, 0]
      );
    a(bx(n * 0.92, 0.25, 0.14), '#7b533a', [n * 0.46 - 0.46, 3.6, 0.12]);
    a(bx(n * 0.92, 0.25, 0.14), '#7b533a', [n * 0.46 - 0.46, 1.1, 0.12]);
  }
  function garland(p, q, n, sag, kind) {
    const cs = ['#f25f4c', '#ffc53a', '#3fa7d6', '#59c16b', '#f58ac0'];
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        v = [
          p[0] + (q[0] - p[0]) * f,
          p[1] + (q[1] - p[1]) * f - Math.sin(f * Math.PI) * sag,
          p[2] + (q[2] - p[2]) * f,
        ];
      if (prev) {
        const d = new THREE.Vector3(...v).sub(new THREE.Vector3(...prev)),
          L = d.length();
        S.add(
          bx(0.04, 0.04, L),
          '#2a2a30',
          prev.map((c, j) => (c + v[j]) / 2),
          [-Math.asin(d.y / L), Math.atan2(d.x, d.z), 0]
        );
      }
      prev = v;
      if (kind === 'bulb')
        BULB.add(sph(0.17, 8, 6), '#ffe2a4', [v[0], v[1] - 0.2, v[2]]);
      else
        S.add(
          bx(0.62, 0.8, 0.04),
          cs[i % 5],
          [v[0], v[1] - 0.42, v[2]],
          [0, Math.atan2(-(q[2] - p[2]), q[0] - p[0]), 0]
        );
    }
  }

  // ground
  G.add(
    new THREE.PlaneGeometry(420, 420),
    '#4f8a3e',
    [0, 0, -60],
    [-Math.PI / 2, 0, 0]
  );
  G.add(bx(14, 0.06, 130), '#43464e', [0, 0.03, 17]);
  G.add(bx(5, 0.3, 130), '#b7b2a6', [9.5, 0.15, 17]);
  G.add(bx(5, 0.3, 130), '#b7b2a6', [-9.5, 0.15, 17]);
  for (let i = 0; i < 32; i++)
    for (const k of [-9.5, 9.5])
      G.add(bx(5, 0.02, 0.07), '#8f8b81', [k, 0.31, 80 - i * 4]);
  for (let i = 0; i < 16; i++)
    G.add(bx(0.32, 0.03, 3.4), '#e9b949', [0, 0.075, 78 - i * 8]);
  // houses, garages, driveways
  const HR = [
      ['#d9774f', '#3a3f52', '#2f6f73'],
      ['#7fa6c9', '#6b3a36', '#f0b64a'],
      ['#e8d9a8', '#5a4a42', '#b5443c'],
      ['#9cb98a', '#3c4250', '#f3eee2'],
    ],
    HL = [
      ['#e3b65b', '#7a3b34', '#2d5d86'],
      ['#c98a9a', '#434a5e', '#5b3a52'],
      ['#6f93b5', '#4b3b38', '#e9e2d0'],
      ['#d8cbb4', '#7a3b34', '#3e7a5c'],
    ];
  for (let i = 0; i < 4; i++) {
    const z = 26 - i * 26,
      R = HR[i],
      L = HL[i];
    house(26, z, -Math.PI / 2, ...R, i * 2 + 1);
    house(-26, z, Math.PI / 2, ...L, i * 2 + 2);
    for (const k of [1, -1]) {
      const base = at(k * 26, 0, z - 13, k > 0 ? -Math.PI / 2 : Math.PI / 2),
        a = add(base),
        P = k > 0 ? R : L; // garage, front at local z=+5
      a(rbox(9, 6, 9, 0.1), P[0], [0, 3, 0]);
      gable(a, 9, 9, 6, 2.4, P[1], P[0]);
      a(rbox(6.6, 4.8, 0.3, 0.06), '#f3eee2', [0, 2.45, 4.5]);
      for (let j = 0; j < 4; j++)
        a(rbox(6, 1.02, 0.2, 0.05), '#e2dccd', [0, 0.65 + j * 1.13, 4.65]);
      G.add(bx(10, 0.1, 10.5), '#a9a499', [k * 16.3, 0.05, z - 13]);
    }
    tree(14.5, z - 3 + i, 1.05, i + 1);
    tree(-15, z + 8, 1.2, i + 5);
    tree(41, z - 6, 1.6, i + 11);
    tree(-42, z - 2, 1.7, i + 17);
    lamp(11.4, z + 7, -1);
    lamp(-11.4, z - 6, 1);
    fence(35, z + 13, 28, Math.PI / 2);
    fence(-35, z + 13, 28, Math.PI / 2);
  }
  car(4.6, 10, 0, '#c9402f');
  car(-4.7, -9, Math.PI, '#3f8f6b');
  car(4.6, -26, 0, '#e7e3da');
  car(-4.7, 27, Math.PI, '#e0a030');
  {
    const a = add(at(-12.2, 0, -17, Math.PI / 2));
    a(rbox(0.3, 2.4, 0.3, 0.04), '#f3eee2', [0, 1.2, 0]);
    a(rbox(1, 1, 1.7, 0.3, 3), '#2d5d86', [0, 2.8, 0]);
    a(rbox(0.1, 0.8, 0.25, 0.03), '#c22a2a', [0.56, 3.1, 0.2]);
  }
  // hoop-free practice corner: boombox + cones on the hero's driveway (house i=1, garage z=-13)
  {
    const a = add(at(20.2, 0.1, -9.6, -Math.PI / 2 - 0.3));
    a(rbox(2.4, 1.3, 0.7, 0.12), '#2b2f3a', [0, 0.65, 0]);
    for (const k of [-0.7, 0.7]) {
      a(
        cyl(0.45, 0.45, 0.1, 18),
        '#c9ccd2',
        [k, 0.62, 0.36],
        [Math.PI / 2, 0, 0]
      );
      a(
        cyl(0.3, 0.3, 0.14, 16),
        '#17181c',
        [k, 0.62, 0.37],
        [Math.PI / 2, 0, 0]
      );
    }
    a(rbox(1.6, 0.14, 0.14, 0.05), '#c9ccd2', [0, 1.6, 0]);
  }

  // plaza + stage at the end of the street
  G.add(cyl(27, 27, 0.12, 48), '#c3b49a', [0, 0.04, -70]);
  for (const r of [10, 17, 24])
    G.add(
      new THREE.RingGeometry(r, r + 0.25, 64),
      '#9c8d75',
      [0, 0.115, -70],
      [-Math.PI / 2, 0, 0]
    );
  for (let i = 0; i < 24; i++)
    S.add(rbox(1.12, 0.35, 13, 0.05), i % 2 ? '#b98352' : '#a87446', [
      -13.2 + i * 1.15,
      1.2,
      -82,
    ]);
  S.add(bx(27.6, 1.1, 12.8), '#5b3b2a', [0, 0.55, -82]);
  S.add(rbox(8, 0.6, 1.4, 0.06), '#a87446', [0, 0.3, -74.7]);
  for (const x of [-13, 13])
    for (const z of [-76.4, -87.6])
      S.add(rbox(0.6, 11, 0.6, 0.08), '#3a3f52', [x, 5.5, z]);
  S.add(rbox(27.6, 0.7, 0.7, 0.08), '#3a3f52', [0, 11, -76.4]);
  S.add(rbox(27.6, 0.7, 0.7, 0.08), '#3a3f52', [0, 11, -87.6]);
  for (let i = 0; i < 18; i++)
    S.add(cyl(0.85, 0.85, 9.6, 10), i % 2 ? '#8c2f45' : '#a13a52', [
      -12.4 + i * 1.46,
      6,
      -88,
    ]);
  {
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 1.15 : 2.7,
        q = Math.PI / 2 + (i * Math.PI) / 5;
      i
        ? sh.lineTo(Math.cos(q) * r, Math.sin(q) * r)
        : sh.moveTo(Math.cos(q) * r, Math.sin(q) * r);
    }
    sh.closePath();
    S.add(
      new THREE.ExtrudeGeometry(sh, {
        depth: 0.3,
        bevelEnabled: true,
        bevelSize: 0.08,
        bevelThickness: 0.08,
      }),
      '#ffc53a',
      [0, 7.6, -87]
    );
  }
  for (const k of [-1, 1]) {
    const a = add(at(k * 11, 1.4, -77.6, -k * 0.35));
    a(rbox(2.6, 5, 2, 0.15), '#22252e', [0, 2.5, 0]);
    for (const [y, r] of [
      [1.5, 1],
      [3.7, 0.65],
    ]) {
      a(cyl(r, r, 0.15, 20), '#4a4f5c', [0, y, 1], [Math.PI / 2, 0, 0]);
      a(
        cyl(r * 0.45, r * 0.45, 0.25, 16),
        '#15161a',
        [0, y, 1],
        [Math.PI / 2, 0, 0]
      );
    }
  }
  for (const k of [-1, 1]) {
    garland([k * 13, 10.6, -76.2], [k * 24, 7.6, -58], 16, 1.6, 'bulb');
    garland([k * 24, 7.4, -58], [k * 24, 7.4, -78], 14, 1.4, 'flag');
    for (const z of [-58, -78])
      S.add(cyl(0.16, 0.2, 7.8, 8), '#3a3f52', [k * 24, 3.9, z]);
  }
  garland([-24, 7.6, -58], [24, 7.6, -58], 40, 2.4, 'bulb');
  garland([-13, 10.7, -76], [13, 10.7, -76], 24, 1.6, 'flag');
  for (const k of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const c = ['#f25f4c', '#ffc53a', '#3fa7d6', '#59c16b', '#f58ac0'][i],
        x = k * (15.5 + Math.cos(i * 1.4)),
        y = 6 + rnd(i + k) * 1.6,
        z = -74 + Math.sin(i * 1.4);
      S.add(sph(0.85, 16, 12), c, [x, y, z], [0, 0, 0], [1, 1.15, 1]);
      S.add(cyl(0.015, 0.015, y, 4), '#ddd', [x, y / 2, z]);
    }
  for (let i = 0; i < 9; i++)
    tree(-34 + i * 8.5, -98 - (i % 2) * 5, 1.7, i + 30);
  for (const k of [-1, 1])
    for (let i = 0; i < 4; i++) tree(k * 33, -62 - i * 9, 1.4, i + 50);
  // far ring of hills
  for (let i = 0; i < 16; i++) {
    const q = (i / 16) * Math.PI * 2,
      r = 165;
    G.add(
      sph(1, 24, 12),
      ['#5d9150', '#527f49', '#6a9c58'][i % 3],
      [Math.cos(q) * r, -4, Math.sin(q) * r - 40],
      [0, 0, 0],
      [48, 20 + rnd(i) * 16, 40]
    );
  }

  // interiors: three open-front sets far from the street (no ceiling, so the key light reaches the floor)
  function interior(x, z, wall, floor, trim) {
    const a = add(at(x, 0, z));
    G.add(bx(26, 0.12, 30), floor, [x, 0.06, z + 5]);
    for (let i = 0; i < 12; i++)
      G.add(bx(26, 0.01, 0.06), new THREE.Color(floor).multiplyScalar(0.8), [
        x,
        0.125,
        z - 9 + i * 2.4,
      ]);
    a(bx(26, 15, 0.5), wall, [0, 7.5, -8]);
    for (const k of [-1, 1])
      a(bx(0.5, 15, 24), new THREE.Color(wall).multiplyScalar(0.9), [
        k * 13,
        7.5,
        4,
      ]);
    a(bx(26, 0.7, 0.2), trim, [0, 0.45, -7.7]);
    for (const k of [-1, 1]) a(bx(0.2, 0.7, 24), trim, [k * 12.7, 0.45, 4]);
    return a;
  }
  {
    const base = at(-120, 0, 60),
      a = interior(-120, 60, '#d9a878', '#8d5f3e', '#f3eee2'); // living room
    windowAt(base, a, -7.5, 6.6, -7.6, 3.4, 3.6, '#2f6f73', true);
    windowAt(base, a, 7.5, 6.6, -7.6, 3.4, 3.6, '#2f6f73', true);
    a(rbox(7.4, 1.5, 2.8, 0.35, 3), '#3f7f8c', [0, 0.95, -5.9]);
    a(rbox(7.4, 2.8, 1, 0.35, 3), '#3f7f8c', [0, 2, -7]);
    for (const k of [-1, 1]) {
      a(rbox(1, 2.3, 2.9, 0.3, 3), '#346a75', [k * 3.8, 1.2, -5.9]);
      a(
        rbox(1.5, 1.2, 0.5, 0.2, 3),
        '#ffc53a',
        [k * 2.3, 2.3, -6],
        [-0.25, 0, k * 0.15]
      );
    }
    a(cyl(5.4, 5.4, 0.06, 40), '#e9dcc0', [0, 0.14, 0.4]);
    a(cyl(4.6, 4.6, 0.07, 40), '#c25b4e', [0, 0.145, 0.4]);
    a(cyl(3.7, 3.7, 0.08, 40), '#e9dcc0', [0, 0.15, 0.4]);
    a(rbox(3, 6.4, 1.4, 0.1), '#6b4a32', [-11, 3.3, -6.6]);
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 6; i++)
        a(
          bx(0.34, 1 + rnd(r * 7 + i) * 0.25, 0.8),
          ['#f25f4c', '#ffc53a', '#3fa7d6', '#59c16b', '#8d7bd8'][(i + r) % 5],
          [-12 + i * 0.4, 1 + r * 1.5, -5.75]
        );
    a(cyl(0.6, 0.7, 0.2, 16), '#23262e', [10.8, 0.2, -5.6]);
    a(cyl(0.08, 0.08, 5.4, 8), '#23262e', [10.8, 2.8, -5.6]);
    a(cyl(0.7, 1.2, 1.3, 18), '#ffe6b0', [10.8, 5.8, -5.6]);
    BULB.add(sph(0.4, 10, 8), '#ffe6b0', [-109.2, 5.3, 54.4]);
    a(rbox(3.2, 2.4, 0.2, 0.06), '#6b4a32', [0, 7.2, -7.65]);
    a(bx(2.7, 1.9, 0.1), '#8fc7d8', [0, 7.2, -7.52]);
    a(bx(2.7, 0.8, 0.12), '#6a9c58', [0, 6.65, -7.51]);
    a(sph(0.3), '#ffc53a', [0.7, 7.6, -7.5], [0, 0, 0], [1, 1, 0.3]);
  }
  {
    const base = at(-120, 0, 0),
      a = interior(-120, 0, '#9cc3b2', '#c9a676', '#f3eee2'); // classroom
    a(rbox(12, 5, 0.3, 0.08), '#8a5a33', [0, 6, -7.65]);
    a(bx(11.3, 4.3, 0.12), '#2c5a49', [0, 6, -7.46]);
    for (let i = 0; i < 3; i++)
      a(bx(2.4 + rnd(i) * 3, 0.1, 0.03), '#dfe9df', [
        -3.4 + i * 0.5,
        7.2 - i * 0.7,
        -7.38,
      ]);
    for (let i = 0; i < 6; i++)
      a(
        bx(0.24, 0.8, 0.03),
        '#dfe9df',
        [1.6 + i * 0.6, 5.4 + (i % 2) * 0.2, -7.38],
        [0, 0, 0.2 - (i % 3) * 0.2]
      );
    windowAt(base, a, -10, 6.4, -7.6, 2.8, 3.6, null, true);
    windowAt(base, a, 10, 6.4, -7.6, 2.8, 3.6, null, true);
    for (const x of [-8.4, -4.8, 4.8, 8.4])
      for (const z of [-4.4, 0]) {
        a(rbox(2.6, 0.2, 1.6, 0.06), '#d8a35c', [x, 2.1, z]);
        for (const q of [-1.1, 1.1])
          for (const w of [-0.6, 0.6])
            a(cyl(0.06, 0.06, 2, 6), '#4a4f5c', [x + q, 1.05, z + w]);
        a(rbox(1.5, 0.15, 1.3, 0.05), '#3fa7d6', [x, 1.35, z - 1.7]);
        a(rbox(1.5, 1.3, 0.15, 0.05), '#3fa7d6', [x, 2.2, z - 2.3]);
        a(
          rbox(0.7, 0.16, 0.95, 0.03),
          ['#f25f4c', '#ffc53a', '#8d7bd8'][Math.abs(x | 0) % 3],
          [x + 0.5, 2.28, z]
        );
      }
    a(cyl(1, 1, 0.2, 24), '#f3eee2', [0, 10, -7.6], [Math.PI / 2, 0, 0]);
    a(bx(0.08, 0.7, 0.05), '#23262e', [0, 10.25, -7.45]);
    a(bx(0.5, 0.08, 0.05), '#23262e', [0.2, 10, -7.45]);
  }
  {
    const a = interior(-120, -60, '#e8d9a8', '#b9b0a2', '#b5443c'); // corner shop
    const C = [
      '#f25f4c',
      '#ffc53a',
      '#3fa7d6',
      '#59c16b',
      '#f58ac0',
      '#f3eee2',
    ];
    for (const x of [-9, 0, 9]) {
      a(rbox(7.6, 8, 0.4, 0.06), '#8a5a33', [x, 4.2, -7.4]);
      for (let r = 0; r < 4; r++) {
        a(rbox(7.6, 0.2, 1.5, 0.04), '#a87446', [x, 1 + r * 1.9, -6.7]);
        for (let i = 0; i < 9; i++) {
          const h = 0.8 + rnd(r * 11 + i + x) * 0.6;
          (i + r) % 3
            ? a(rbox(0.6, h, 0.6, 0.08), C[(i * 2 + r) % 6], [
                x - 3.2 + i * 0.8,
                1.1 + r * 1.9 + h / 2,
                -6.5,
              ])
            : a(cyl(0.3, 0.3, h, 12), C[(i + r * 2) % 6], [
                x - 3.2 + i * 0.8,
                1.1 + r * 1.9 + h / 2,
                -6.5,
              ]);
        }
      }
    }
    a(rbox(5.6, 3, 2.2, 0.12), '#b5443c', [-8.6, 1.5, -1.6]);
    a(rbox(6, 0.3, 2.6, 0.08), '#f3eee2', [-8.6, 3.1, -1.6]);
    a(rbox(1.5, 1, 1.1, 0.1), '#3a3f52', [-9.4, 3.75, -1.6]);
    a(rbox(1.1, 0.5, 0.1, 0.04), '#9fe0b0', [-9.4, 4.3, -1.2], [-0.4, 0, 0]);
    for (let i = 0; i < 9; i++)
      a(
        bx(2.9, 1.5, 0.1),
        i % 2 ? '#f3eee2' : '#b5443c',
        [-11.6 + i * 2.9, 11.2, -5.6],
        [0.35, 0, 0]
      );
    for (const k of [0, 1]) {
      a(rbox(2.4, 1.4, 1.8, 0.08), '#a87446', [9 - k * 0.3, 0.8, -2 + k * 3]);
      for (let i = 0; i < 9; i++)
        a(sph(0.38, 12, 8), k ? '#f08a3c' : '#d1383a', [
          8.2 - k * 0.3 + (i % 3) * 0.75,
          1.65,
          -2.55 + k * 3 + Math.floor(i / 3) * 0.55,
        ]);
    }
  }

  const std = (r) =>
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r });
  const solid = S.mesh(grain(std(0.8), 0.14, 0.9));
  const ground = G.mesh(grain(std(0.95), 0.34, 0.7), [false, true]);
  const winMat = new THREE.MeshBasicMaterial({ vertexColors: true }),
    bulbMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  scene.add(
    solid,
    ground,
    WIN.mesh(winMat, [false, false]),
    BULB.mesh(bulbMat, [false, false])
  );

  // halo sprites on lamps
  const hc = document.createElement('canvas');
  hc.width = hc.height = 128;
  const hx = hc.getContext('2d'),
    gr = hx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,225,165,.85)');
  gr.addColorStop(0.25, 'rgba(255,205,130,.28)');
  gr.addColorStop(1, 'rgba(255,190,110,0)');
  hx.fillStyle = gr;
  hx.fillRect(0, 0, 128, 128);
  const halo = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(hc),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  for (const p of LAMPS) {
    const s = new THREE.Sprite(halo);
    s.position.set(...p);
    s.scale.setScalar(5);
    scene.add(s);
  }

  // sky dome: gradient + stars + soft clouds
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color() },
        hor: { value: new THREE.Color() },
        star: { value: 0 },
        cloud: { value: 0 },
      },
      vertexShader:
        'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor;uniform float star,cloud;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,y),.7));
vec2 q=vec2(atan(v.x,-v.z),asin(v.y))*34.;vec2 i=floor(q),f=fract(q)-.5;float r=h(i);c+=star*step(.86,r)*smoothstep(.11,.02,length(f-vec2(h(i+7.),h(i+3.))*.6+.3))*(.35+.65*h(i+1.))*smoothstep(.02,.2,y);
vec2 u=v.xz/(y+.18)*1.6;float k=n(u)*.55+n(u*2.1)*.3+n(u*4.3)*.15;c=mix(c,vec3(1.,.97,.92),cloud*smoothstep(.5,.78,k)*smoothstep(.03,.25,y));
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    })
  );
  scene.add(sky);
  const moon = new THREE.Mesh(
    sph(1, 24, 16),
    new THREE.MeshBasicMaterial({ color: '#fff6df', fog: false })
  );
  const mh = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: halo.map,
      color: '#9fb4ff',
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0.55,
    })
  );
  mh.scale.setScalar(9);
  moon.add(mh);
  scene.add(moon);
  return { sky, moon, winMat, bulbMat, halo };
}
