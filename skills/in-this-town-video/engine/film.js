// Film renderer: script line -> named shots cut on spoken words. renderAt(t) is a pure function of t.
import * as THREE from 'three';

import { COSTUMES, extra, HEROES, makeActor, setPose } from './cast.js';
import { makeProp, PROPS } from './props.js';
import { buildWorld, bx, rnd } from './world.js';

const Q = new URLSearchParams(location.search),
  W = +(Q.get('w') || 1080),
  H = +(Q.get('h') || 1920),
  SM = +(Q.get('sm') || 2048);
const out = document.createElement('canvas');
out.width = W;
out.height = H;
out.id = 'out';
document.body.appendChild(out);
const octx = out.getContext('2d'),
  glc = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({
  canvas: glc,
  antialias: Q.get('aa') !== '0',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = Q.get('shadow') !== '0';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 600);
scene.fog = new THREE.Fog('#000', 60, 260);
const world = buildWorld(scene);
const V = (a) => new THREE.Vector3(...a),
  lerp = (a, b, x) => a + (b - a) * x,
  mix = (a, b, x) => a.map((v, i) => lerp(v, b[i], x));

// everything in a shot (actors, lights, camera) lives in the local frame of its set; +z points at the camera
const rig = new THREE.Group();
scene.add(rig);
const hemi = new THREE.HemisphereLight(),
  key = new THREE.DirectionalLight(),
  rim = new THREE.DirectionalLight();
scene.add(hemi);
rig.add(key, key.target, rim, rim.target);
key.castShadow = true;
key.shadow.mapSize.set(SM, SM);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.05;
key.shadow.radius = 3;
const pts = [0, 1, 2].map(() => {
  const p = new THREE.PointLight('#fff', 0, 40, 1.7);
  rig.add(p);
  return p;
});
const tl = await (await fetch('/timeline.json')).json(),
  DUR = tl.duration,
  YELLOW = tl.captions !== 'white';
const actors = { hero: makeActor(HEROES[tl.hero]) };
for (const [n, c] of Object.entries(COSTUMES)) actors[n] = makeActor(c);
const NX = 18;
for (let i = 0; i < NX; i++) actors['x' + i] = makeActor(extra(i));
for (const a of Object.values(actors)) rig.add(a.root);

const MODE = {
  night: {
    top: '#070d26',
    hor: '#34497f',
    star: 1,
    cloud: 0.05,
    key: '#a9bcff',
    ki: 2.3,
    sky: '#6a80c4',
    gnd: '#262a40',
    hi: 1.0,
    rim: '#7f9bff',
    ri: 0.9,
    win: 1.5,
    bulb: 1.7,
    halo: 1,
    exp: 1.12,
    moon: 1,
    fog: '#26365f',
  },
  day: {
    top: '#3f86cf',
    hor: '#f5dcb8',
    star: 0,
    cloud: 0.85,
    key: '#ffdca6',
    ki: 3.6,
    sky: '#c3dcff',
    gnd: '#8f8a62',
    hi: 1.55,
    rim: '#ffe9c9',
    ri: 0.7,
    win: 0.35,
    bulb: 0.9,
    halo: 0,
    exp: 0.92,
    moon: 0,
    fog: '#e6d8c0',
  },
  sunset: {
    top: '#3b3f86',
    hor: '#ff9d5c',
    star: 0.15,
    cloud: 0.7,
    key: '#ffb070',
    ki: 3.1,
    sky: '#c99ac0',
    gnd: '#6b5148',
    hi: 1.25,
    rim: '#ff8f6a',
    ri: 1.1,
    win: 1.1,
    bulb: 1.3,
    halo: 0.6,
    exp: 1.0,
    moon: 0,
    fog: '#d98f6c',
  },
  rain: {
    top: '#0a101e',
    hor: '#2d3a52',
    star: 0,
    cloud: 0,
    key: '#9fb4dc',
    ki: 1.2,
    sky: '#63779c',
    gnd: '#252b38',
    hi: 1.05,
    rim: '#9ab7ff',
    ri: 1.4,
    win: 1.4,
    bulb: 1.6,
    halo: 1.2,
    exp: 1.12,
    moon: 0,
    fog: '#27334a',
  },
};
// origin, yaw, how far the camera may back off, half width of the free floor
const SETS = {
  town: [[0, 0, 0], 0, 60, 6],
  street: [[0, 0.06, 4], 0, 17, 6],
  sidewalk: [[-9.6, 0.3, -16.5], Math.PI / 2, 15, 6],
  lawn: [[-14.5, 0, 1], Math.PI / 2, 14, 5],
  driveway: [[16.6, 0.1, -13], -Math.PI / 2, 16, 5],
  plaza: [[0, 0.1, -64], 0, 17, 8],
  stage: [[0, 1.38, -80], 0, 14, 8],
  room: [[-120, 0.12, 60], 0, 15, 7],
  school: [[-120, 0.12, 0], 0, 15, 3],
  shop: [[-120, 0.12, -60], 0, 15, 5],
};
const INDOOR = new Set(['room', 'school', 'shop']);
// camera from/to, look from/to, fov
const CAMS = {
  wide: {
    p: [
      [-3.6, 4.2, 15],
      [-2, 3.5, 12.6],
    ],
    l: [
      [0, 2.7, -1],
      [0, 2.8, -1],
    ],
    f: 44,
  },
  medium: {
    p: [
      [1.7, 2.6, 10.6],
      [0.5, 2.8, 9.1],
    ],
    l: [
      [0, 2.8, 0],
      [0, 2.9, 0],
    ],
    f: 38,
  },
  close: {
    p: [
      [0.5, 3.4, 8.2],
      [0.1, 3.5, 6],
    ],
    l: [
      [0, 3.1, 0],
      [0, 3.35, 0],
    ],
    f: 34,
  },
  low: {
    p: [
      [-2, 0.7, 9],
      [-1.2, 0.9, 8.2],
    ],
    l: [
      [0, 3, 0],
      [0, 3.1, 0],
    ],
    f: 46,
  },
  high: {
    p: [
      [0.4, 7.6, 11.5],
      [0, 6, 10],
    ],
    l: [
      [0, 2, -0.6],
      [0, 2.2, -0.6],
    ],
    f: 42,
  },
  orbit: {
    p: [
      [-5, 2.8, 9],
      [3.8, 3, 9.2],
    ],
    l: [
      [0, 2.8, 0],
      [0, 2.8, 0],
    ],
    f: 40,
  },
};
const LOW = new Set(['fall', 'sit', 'worm', 'sleep']);
const WARM = '#ffb765',
  PINK = '#ff6f9d',
  TEAL = '#5fd8ff',
  FWD = { run: 1.6, walk: 1.5, sneak: 0.9 };

/** One script shot -> actors, lights and camera. Everything comes from the closed vocabulary in vocab.json. */
function buildShot(q, k) {
  const [, , far, half] = SETS[q.set],
    mode = q.time,
    night = mode !== 'day',
    inside = INDOOR.has(q.set);
  if (q.set === 'town') {
    const a = Array.from({ length: 16 }, (_, i) => {
      const r = Math.floor(i / 4),
        c = i % 4;
      return {
        n: 'x' + i,
        p: [-6.6 + c * 4.4 + (r % 2) * 2.1 + rnd(i) * 0.6, 0.1, -r * 3.6 - 63],
        y: (rnd(i + 4) - 0.5) * 0.8,
        mv: q.move,
        f: q.face,
        prop: q.prop,
      };
    });
    return {
      ...q,
      a,
      p:
        k % 2
          ? [
              [-9, 17, 40],
              [-3, 11, 12],
            ]
          : [
              [9, 21, 46],
              [3, 14, 18],
            ],
      l: [
        [0, 2, -26],
        [0, 4, -50],
      ],
      fov: 58,
      sh: 50,
      pl: night
        ? [
            [[0, 8, -66], WARM, 900],
            [[-9, 6, 8], WARM, 120],
            [[14, 6, -12], WARM, 160],
          ]
        : [],
    };
  }
  const c =
      CAMS[
        LOW.has(q.move) && (q.who === 'crowd' || q.cam === 'low')
          ? 'high'
          : q.cam
      ],
    a = [],
    group = q.who === 'crowd',
    duo = !group && q.with !== 'none' && q.with !== 'crowd',
    up = !group && (q.giant || q.sign),
    ox = duo ? -1.35 : 0,
    fy = (i) => (rnd(i + k * 7) - 0.5) * 0.5;
  if (group) {
    // rows, staggered, first row in focus
    const cols = half < 5 ? 3 : 4,
      gap = half < 5 ? 2.1 : 2.6;
    for (let i = 0; i < (half < 5 ? 6 : 12); i++) {
      const r = Math.floor(i / cols),
        x =
          ((i % cols) - (cols - 1) / 2) * gap +
          (r % 2 ? gap / 2 : 0) +
          (rnd(i + k) - 0.5) * 0.35;
      a.push({
        n: 'x' + ((i + k * 5) % NX),
        p: [x, 0, -r * 2.7 - rnd(i) * 0.4],
        y: fy(i) - x * 0.03,
        mv: q.move,
        f: q.face,
        prop: q.prop,
      });
    }
  } else
    a.push({
      n: q.who,
      p: [ox, 0, FWD[q.move] ? -2.6 : 0],
      y: LOW.has(q.move) ? 0.5 : 0.04,
      mv: q.move,
      f: q.face,
      prop: q.prop,
      v: FWD[q.move] || 0,
      lead: 1,
    });
  if (q.with === 'crowd' && !group)
    for (let i = 0; i < 11; i++) {
      const th = -Math.PI * (0.05 + (0.9 * i) / 10),
        r = Math.min(half, 5.6) + (i % 2) * 1.6,
        w = half < 5 ? 0.62 : 1;
      a.push({
        n: 'x' + ((i + k * 3) % NX),
        p: [Math.cos(th) * r * w + ox, 0, Math.sin(th) * r * 0.75 - 0.8],
        y: Math.atan2(-Math.cos(th), -Math.sin(th)) * 0.55,
        mv: q.withMove,
        f: q.withFace,
      });
    }
  else if (q.with !== 'none')
    a.push({
      n: q.with,
      p: [ox + 2.7, 0, -0.5],
      y: -0.35,
      mv: q.withMove,
      f: q.withFace,
    });
  const zoom = (v, far) => {
    const d = Math.hypot(v[0], v[2]);
    return d > far ? [(v[0] * far) / d, v[1], (v[2] * far) / d] : v;
  };
  const drop = !group && LOW.has(q.move) ? 1.5 : 0,
    lift = q.move === 'float' ? 1.4 : q.move === 'jump' ? 0.4 : 0,
    side = k % 2 ? -1 : 1,
    back = duo ? 3.4 : up ? 2.6 : group || q.with !== 'none' ? 1.6 : 0;
  const p = c.p.map((v) =>
      zoom(
        [v[0] * side + (drop ? 1 : 0), v[1] + (drop ? 1.2 : 0), v[2] + back],
        far - 0.6
      )
    ),
    l = c.l.map((v) => [v[0], v[1] - drop + lift + (up ? 1.5 : 0), v[2]]);
  const pl = inside
    ? [
        [[0, 9, 7], night ? '#ffc98a' : '#fff0d6', night ? 260 : 170],
        [[-8, 6, -3], night ? '#ffb765' : '#fff0d6', 90],
        [[8, 6, -3], night ? '#ffb765' : '#fff0d6', 90],
      ]
    : mode === 'day'
      ? []
      : [
          [[2.6, 7.5, 6], q.who === 'hero' ? '#ffe6bd' : WARM, 170],
          [
            [-7, 5, -3],
            q.set === 'stage' || q.set === 'plaza' ? PINK : WARM,
            120,
          ],
          [
            [7, 5, -3],
            q.set === 'stage' || q.set === 'plaza' ? TEAL : WARM,
            100,
          ],
        ];
  return { ...q, a, p, l, fov: c.f + (group ? 3 : 0), pl };
}

const NR = 900,
  rain = new THREE.InstancedMesh(
    bx(0.022, 0.75, 0.022),
    new THREE.MeshBasicMaterial({
      color: '#a9c2ee',
      transparent: true,
      opacity: 0.4,
    }),
    NR
  );
const NC = 220,
  conf = new THREE.InstancedMesh(
    bx(0.2, 0.12, 0.015),
    new THREE.MeshStandardMaterial({ roughness: 0.5 }),
    NC
  );
rain.frustumCulled = conf.frustumCulled = false;
rig.add(rain, conf);
{
  const c = new THREE.Color();
  for (let i = 0; i < NC; i++)
    conf.setColorAt(
      i,
      c.set(['#f25f4c', '#ffc53a', '#3fa7d6', '#59c16b', '#f58ac0'][i % 5])
    );
}
const o3 = new THREE.Object3D();

const words = tl.words
  .map((w) => ({
    ...w,
    w: w.w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}!?]+$/gu, ''),
  }))
  .filter((w) => w.w);
const CUTS = tl.cuts.map((c, k) => ({ start: c.t, s: buildShot(c, k) }));
CUTS[0].start = 0;
CUTS.forEach((c, i) => {
  c.end = CUTS[i + 1]?.start ?? DUR;
});
const lastEnd = words.at(-1).t + words.at(-1).d;
await document.fonts.load('700 80px "Fredoka"');
await document.fonts.ready;
if (!document.fonts.check('700 80px "Fredoka"'))
  throw new Error('caption font missing');

// props: one mesh per actor and prop, parented to the hand or the chest
const held = new Map(),
  giant = new Map(),
  BOTH = new Set([
    'hold',
    'eat',
    'idle',
    'slump',
    'cry',
    'scared',
    'sleep',
    'sit',
    'sneak',
  ]);
function heldProp(actor, name, mv) {
  const key = actor.o.seed + ':' + name + ':' + BOTH.has(mv);
  if (!held.has(key)) {
    const g = makeProp(name);
    if (BOTH.has(mv)) {
      g.position.set(0, 0.82, 1.16);
      g.scale.setScalar(1.05);
      actor.chest.add(g);
    } else {
      g.position.set(0, -1.5, 0.42);
      g.rotation.x = Math.PI / 2;
      actor.arms[1].add(g);
    }
    held.set(key, g);
  }
  return held.get(key);
}
for (const n of Object.keys(PROPS))
  if (tl.cuts.some((c) => c.giant && c.prop === n)) {
    const g = makeProp(n);
    g.scale.setScalar(4.2);
    rig.add(g);
    giant.set(n, g);
  }
const signs = new Map();
function signFor(text) {
  if (signs.has(text)) return signs.get(text);
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 640;
  const x = c.getContext('2d');
  x.fillStyle = '#c98f58';
  x.fillRect(0, 0, 1024, 640);
  x.fillStyle = '#b57d49';
  for (let i = 0; i < 5; i++) x.fillRect(0, i * 128 + 120, 1024, 8);
  x.strokeStyle = '#f7f3e8';
  x.lineWidth = 16;
  x.strokeRect(28, 28, 968, 584);
  x.fillStyle = '#fffaf0';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const ws = text.toUpperCase().split(' ');
  let fs = 190,
    rows;
  for (; fs > 60; fs -= 8) {
    x.font = `700 ${fs}px "Fredoka"`;
    rows = [''];
    for (const w of ws) {
      const t = (rows.at(-1) + ' ' + w).trim();
      if (x.measureText(t).width > 880 && rows.at(-1)) rows.push(w);
      else rows[rows.length - 1] = t;
    }
    if (
      rows.length * fs * 1.05 < 520 &&
      rows.every((r) => x.measureText(r).width <= 880)
    )
      break;
  }
  rows.forEach((r, i) =>
    x.fillText(r, 512, 326 + (i - (rows.length - 1) / 2) * fs * 1.05)
  );
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const g = new THREE.Group(),
    wood = new THREE.MeshStandardMaterial({ color: '#7b533a', roughness: 0.8 });
  const board = new THREE.Mesh(bx(4, 2.5, 0.2), [
    wood,
    wood,
    wood,
    wood,
    new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }),
    wood,
  ]);
  board.position.y = 3.3;
  g.add(board);
  for (const k of [-1.4, 1.4]) {
    const p = new THREE.Mesh(bx(0.25, 7, 0.25), wood);
    p.position.set(k, -1.2, -0.12);
    g.add(p);
  }
  g.traverse((m) => {
    m.castShadow = true;
  });
  rig.add(g);
  signs.set(text, g);
  return g;
}
for (const c of tl.cuts) if (c.sign) signFor(c.sign);

let mode = null;
function setMode(n) {
  mode = n;
  const m = MODE[n],
    u = world.sky.material.uniforms;
  u.top.value.set(m.top);
  u.hor.value.set(m.hor);
  u.star.value = m.star;
  u.cloud.value = m.cloud;
  scene.fog.color.set(m.fog);
  hemi.color.set(m.sky);
  hemi.groundColor.set(m.gnd);
  hemi.intensity = m.hi;
  key.color.set(m.key);
  key.intensity = m.ki;
  rim.color.set(m.rim);
  rim.intensity = m.ri;
  world.winMat.color.setScalar(m.win);
  world.bulbMat.color.setScalar(m.bulb);
  world.halo.opacity = m.halo;
  world.halo.visible = m.halo > 0;
  world.moon.visible = !!m.moon;
  renderer.toneMappingExposure = m.exp;
}
function renderAt(t) {
  const cut = CUTS.findLast((c) => t >= c.start) || CUTS[0],
    s = cut.s,
    u = t - cut.start,
    len = cut.end - cut.start,
    x0 = Math.min(1, Math.max(0, u / len)),
    x = lerp(x0, x0 * x0 * (3 - 2 * x0), 0.45);
  setMode(s.time);
  const [o, yaw] = SETS[s.set];
  rig.position.set(...o);
  rig.rotation.y = yaw;
  rig.updateMatrixWorld();
  if (INDOOR.has(s.set)) {
    hemi.intensity = 1.9;
    hemi.color.set('#fff0da');
    hemi.groundColor.set('#8a7462');
    key.intensity = s.time === 'day' ? 1.9 : 1.1;
  }
  const talk =
    words.some((w) => !w.c && t >= w.t && t < w.t + w.d) &&
    Math.floor(t * 9) % 2 === 0;
  for (const a of Object.values(actors)) a.root.visible = false;
  for (const g of held.values()) g.visible = false;
  for (const g of giant.values()) g.visible = false;
  for (const g of signs.values()) g.visible = false;
  for (const q of s.a) {
    const a = actors[q.n];
    a.root.visible = true;
    a.root.position.set(q.p[0], q.p[1], q.p[2] + (q.v || 0) * Math.min(u, 2.4));
    a.root.rotation.y = q.y;
    setPose(
      a,
      q.mv,
      t,
      u,
      q.f,
      q.n === 'hero' && talk && q.f !== 'shock' && q.mv !== 'sleep'
    );
    if (q.prop && q.prop !== 'none' && !s.giant)
      heldProp(a, q.prop, q.mv).visible = true;
  }
  if (s.giant && giant.has(s.prop)) {
    const g = giant.get(s.prop);
    g.visible = true;
    g.position.set(
      0,
      6.5 + Math.sin(t * 2) * 0.15,
      s.who === 'crowd' ? -6 : -2.4
    );
    g.rotation.y = -0.25 + Math.sin(t * 0.8) * 0.2;
  }
  if (s.sign) {
    const g = signFor(s.sign);
    g.visible = true;
    g.position.set(
      0,
      s.who === 'crowd' ? 5.6 : s.who === 'mayor' ? 4.7 : 3.7,
      s.who === 'crowd' ? -5 : -1.9
    );
    g.rotation.y = -0.05;
  }
  const pf = mix(s.p[0], s.p[1], x),
    lf = mix(s.l[0], s.l[1], x),
    sh = s.sh || 13;
  key.target.position.set(lf[0], 0, lf[2]);
  key.position.set(lf[0] - 0.55 * 50, 0.95 * 50, lf[2] + 0.62 * 50);
  rim.target.position.set(...lf);
  rim.position.set(lf[0] + 14, 12, lf[2] - 22);
  const sc = key.shadow.camera;
  if (sc.right !== sh) {
    sc.left = sc.bottom = -sh;
    sc.right = sc.top = sh;
    sc.near = 1;
    sc.far = 130;
    sc.updateProjectionMatrix();
  }
  pts.forEach((p, i) => {
    const d = s.pl[i];
    p.intensity = d ? d[2] * 0.5 : 0;
    if (d) {
      p.position.set(...d[0]);
      p.color.set(d[1]);
    }
  });
  const wet = s.time === 'rain' && !INDOOR.has(s.set),
    party = s.fx === 'confetti';
  rain.visible = wet;
  if (wet) {
    for (let i = 0; i < NR; i++) {
      o3.position.set(
        (rnd(i) - 0.5) * 22,
        13 - ((rnd(i + 0.3) * 13 + t * 21) % 13),
        (rnd(i + 0.7) - 0.5) * 20
      );
      o3.rotation.set(0, 0, 0.07);
      o3.updateMatrix();
      rain.setMatrixAt(i, o3.matrix);
    }
    rain.instanceMatrix.needsUpdate = true;
  }
  conf.visible = party;
  if (party) {
    for (let i = 0; i < NC; i++) {
      const q = rnd(i + 0.1) * 6.28;
      o3.position.set(
        (rnd(i) - 0.5) * 20 + Math.sin(t * 1.4 + q) * 0.5,
        12 - ((rnd(i + 0.3) * 12 + t * 1.9) % 12),
        (rnd(i + 0.7) - 0.6) * 15
      );
      o3.rotation.set(t * 3 + q, t * 2 + q, q);
      o3.updateMatrix();
      conf.setMatrixAt(i, o3.matrix);
    }
    conf.instanceMatrix.needsUpdate = true;
  }
  cam.fov = s.fov;
  cam.position.copy(rig.localToWorld(V(pf)));
  cam.position.x += Math.sin(t * 0.9) * 0.03;
  cam.position.y += Math.sin(t * 1.1) * 0.03;
  cam.lookAt(rig.localToWorld(V(lf)));
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  world.sky.position.copy(cam.position);
  const mv = new THREE.Vector3(-0.17, 0.42, -1).applyQuaternion(cam.quaternion);
  mv.y = Math.max(mv.y, 0.3);
  mv.normalize();
  world.moon.position.copy(cam.position).addScaledVector(mv, 240);
  world.moon.scale.setScalar(7);
  if (INDOOR.has(s.set)) world.moon.visible = false;
  renderer.render(scene, cam);
  octx.drawImage(glc, 0, 0);
  const w = words.findLast((w) => w.t <= t + 0.02);
  if (
    w &&
    t < Math.max(w.t + w.d + 0.3, w === words.at(-1) ? lastEnd + 0.2 : 0)
  ) {
    const pop = 1 + 0.16 * Math.max(0, 1 - (t - w.t) / 0.1),
      txt = w.w.toUpperCase();
    let fs = W * 0.105 * pop;
    octx.font = `700 ${fs}px "Fredoka"`;
    const tw = octx.measureText(txt).width;
    if (tw > W * 0.86) {
      fs *= (W * 0.86) / tw;
      octx.font = `700 ${fs}px "Fredoka"`;
    }
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.lineJoin = 'round';
    octx.lineWidth = fs * 0.22;
    octx.strokeStyle = '#111';
    octx.strokeText(txt, W / 2, H * 0.68);
    octx.fillStyle = YELLOW ? '#ffe100' : '#fff';
    octx.fillText(txt, W / 2, H * 0.68);
  }
}
const gl = renderer.getContext(),
  jpeg = async (q) => {
    const b = await new Promise((r) => out.toBlob(r, 'image/jpeg', q));
    const u = new Uint8Array(await b.arrayBuffer());
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000)
      s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  };
window.bench = {
  W,
  H,
  DUR,
  CUTS,
  renderAt,
  info: () => {
    const e = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      dbg: e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL),
      tris: renderer.info.render.triangles,
      calls: renderer.info.render.calls,
    };
  },
  renderOnly(t) {
    renderAt(t);
    const p = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
    return p[0];
  },
  async frameJpeg(t, q = 0.93) {
    renderAt(t);
    return jpeg(q);
  },
};
window.ready = true;
