/**
 * Runs the game's own Benchmark screen in Chromium and writes down what it measured.
 *   node tools/benchmark/run.mjs [--dir=dist] [--width=1920] [--height=1080] [--gpu] [--channel=chrome]
 * Without --gpu a machine with no graphics card draws in software; the report then says so, because such numbers say nothing about real hardware.
 */
import fs from 'node:fs'; import path from 'node:path'; import { chromium } from 'playwright'; import { ROOT, serveDir } from '../../tests/helpers/browser.mjs';
const A = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true])), out = path.join(ROOT, 'tests/out/benchmark'); fs.mkdirSync(out, { recursive: true });
const s = await serveDir(path.resolve(A.dir ?? path.join(ROOT, 'dist'))), b = await chromium.launch({ headless: !A.gpu, channel: A.channel, args: A.gpu ? ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-frame-rate-limit', '--disable-gpu-vsync'] : [] }), p = await b.newPage({ viewport: { width: +(A.width ?? 1280), height: +(A.height ?? 720) } });
let code = 0; try {
  await p.goto(s.url); await p.waitForSelector('#m-bench', { timeout: 180000 }); await p.waitForTimeout(800); await p.click('#m-bench'); await p.waitForSelector('#bench-table', { timeout: 900000 }); await p.screenshot({ path: path.join(out, 'benchmark.jpg'), type: 'jpeg', quality: 88 });
  const r = await p.evaluate(() => ({ about: document.querySelector('.sheet header p').textContent, advice: [...document.querySelectorAll('.sheet .body > p')].map(e => e.textContent).join(' '), rows: [...document.querySelectorAll('#bench-table tr')].map(t => [...t.children].map(e => e.textContent)) })), software = /swiftshader|llvmpipe|software|basic render/i.test(r.about);
  fs.writeFileSync(path.join(out, 'benchmark.json'), JSON.stringify({ date: new Date().toISOString(), software, ...r }, null, 1)); console.log(r.about); for (const q of r.rows) console.log(q.map((t, i) => (i ? t.padStart(18) : t.padEnd(28))).join('')); console.log(r.advice); if (software) console.log('\nDrawn in software: draw calls and triangles are real, frame rates are not those of a graphics card.');
  await p.click('#bench-close'); await p.waitForSelector('#m-new', { timeout: 60000 });
} catch (e) { console.error(String(e)); code = 1; } await b.close(); s.stop(); process.exit(code);
