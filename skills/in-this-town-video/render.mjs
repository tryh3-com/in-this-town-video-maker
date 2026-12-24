// Headless Chrome renders engine/film.js frame by frame and pipes JPEGs into ffmpeg.
// node render.mjs --timeline tl.json --out part.mp4 [--part 0/6] [--w 1080 --h 1920]   one silent segment
// node render.mjs --timeline tl.json --snap 0.5,3,7 --out dir                          single JPEG frames
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// town.py installs the packages outside this folder, so updating the skill never deletes them.
const modules = path.join(process.env.ITT_HOME || here, 'node_modules');
const { chromium } = createRequire(path.join(modules, 'x.js'))('playwright-core');
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .flatMap((v, i, all) =>
      v.startsWith('--') ? [[v.slice(2), all[i + 1]]] : []
    )
);
const W = Number(args.w || 1080),
  H = Number(args.h || 1920),
  FPS = 30;
const GL =
  process.env.GL ||
  { darwin: 'metal', win32: 'd3d11' }[process.platform] ||
  'vulkan';
const TYPES = {
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.html': 'text/html',
  '.ttf': 'font/ttf',
};
function resolve(url) {
  if (url === '/') return path.join(here, 'engine/index.html');
  if (url === '/timeline.json') return path.resolve(args.timeline);
  if (/^\/(engine|fonts)\/[\w.-]+$/.test(url)) return path.join(here, url);
  if (
    /^\/three\/(build|examples\/jsm)\/[\w./-]+\.js$/.test(url) &&
    !url.includes('..')
  )
    return path.join(modules, url);
}
const server = http.createServer((req, res) => {
  const file = resolve(req.url.split('?')[0]);
  if (!file || !fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: [
    '--use-gl=angle',
    '--use-angle=' + GL,
    '--ignore-gpu-blocklist',
    '--disable-dev-shm-usage',
    ...(GL === 'vulkan'
      ? ['--enable-gpu', '--enable-features=Vulkan', '--disable-vulkan-surface']
      : []),
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?w=${W}&h=${H}`);
  await page
    .waitForFunction(() => window.ready === true, null, { timeout: 45_000 })
    .catch((e) => {
      throw new Error('Scene did not load: ' + (errors[0] || e.message));
    });
  const gl = (await page.evaluate(() => window.bench.info())).dbg || '';
  const frame = async (t) =>
    Buffer.from(
      await page.evaluate((s) => window.bench.frameJpeg(s), t),
      'base64'
    );
  if (args.snap) {
    fs.mkdirSync(args.out, { recursive: true });
    for (const [i, t] of args.snap.split(',').entries())
      fs.writeFileSync(
        path.join(args.out, `snap${String(i).padStart(2, '0')}.jpg`),
        await frame(Number(t))
      );
    console.log(JSON.stringify({ gl, errors }));
  } else {
    const total = Math.round(
      (await page.evaluate(() => window.bench.DUR)) * FPS
    );
    const [part, parts] = (args.part || '0/1').split('/').map(Number);
    const from = Math.floor((total * part) / parts),
      to = Math.floor((total * (part + 1)) / parts);
    const encoder =
      process.env.VENC === 'nvenc'
        ? [
            '-c:v',
            'h264_nvenc',
            '-preset',
            'p5',
            '-rc',
            'vbr',
            '-cq',
            '25',
            '-b:v',
            '0',
            '-maxrate',
            '9M',
            '-bufsize',
            '18M',
          ]
        : [
            '-c:v',
            'libx264',
            '-preset',
            'veryfast',
            '-crf',
            '21',
            '-maxrate',
            '9M',
            '-bufsize',
            '18M',
          ];
    const ff = spawn(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-f',
        'image2pipe',
        '-framerate',
        String(FPS),
        '-c:v',
        'mjpeg',
        '-i',
        '-',
        '-vf',
        'scale=out_range=tv:out_color_matrix=bt709,format=yuv420p',
        ...encoder,
        '-color_range',
        'tv',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-an',
        args.out,
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] }
    );
    const done = new Promise((ok, no) =>
      ff.on('close', (c) =>
        c === 0 ? ok() : no(new Error('ffmpeg exit ' + c))
      )
    );
    for (let i = from; i < to; i++)
      if (!ff.stdin.write(await frame(i / FPS)))
        await new Promise((r) => ff.stdin.once('drain', r));
    ff.stdin.end();
    await done;
    if (errors.length) throw new Error('Scene error: ' + errors[0]);
    console.log(JSON.stringify({ gl, frames: to - from }));
  }
} finally {
  await browser.close();
  server.close();
}
