/* global Buffer */
// usage: node snap.js <width> <height|auto> <in.html> <out.png>
const path = require('node:path'); const fs = require('node:fs'); const { spawnSync } = require('node:child_process');
const REPO = fs.readFileSync('/tmp/loc969w/repo.txt', 'utf8').trim();
const FLAGS = ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--disable-dev-shm-usage'];
const CHROME = process.env.PAPER_RENDER_CHROME;
const [width, hgt, html, out] = process.argv.slice(2);
const chrome = (a) => spawnSync(CHROME, [...FLAGS, ...a], { encoding: 'utf8', timeout: 120000, maxBuffer: 1 << 26 });
(async () => {
  const probe = '/tmp/loc969w/probe.html';
  fs.writeFileSync(probe, '<!doctype html><meta charset="utf-8"><body style="margin:0"><script>window.addEventListener("load",function(){document.documentElement.setAttribute("data-pr-inner",String(window.innerHeight));});</script></body>');
  let r = chrome([`--window-size=${width},1000`, '--virtual-time-budget=2000', '--dump-dom', `file://${probe}`]);
  const gap = 1000 - Number(/data-pr-inner="(\d+)"/.exec(r.stdout)[1]);
  let height = Number(hgt);
  if (hgt === 'auto') { r = chrome([`--window-size=${width},1000`, '--virtual-time-budget=6000', '--dump-dom', `file://${html}`]); height = Number(/data-pr-height="(\d+)"/.exec(r.stdout)[1]); }
  const raw = out + '.raw.png';
  chrome(['--force-device-scale-factor=' + (process.env.SCALE || 2), `--window-size=${width},${height + gap}`, '--virtual-time-budget=6000', `--screenshot=${raw}`, `file://${html}`]);
  const ckDir = path.dirname(require.resolve('canvaskit-wasm/package.json', { paths: [REPO] }));
  const CK = await require(path.join(ckDir, 'bin/full/canvaskit.js'))({ locateFile: (f) => path.join(ckDir, 'bin/full', f) });
  const img = CK.MakeImageFromEncoded(fs.readFileSync(raw));
  const SC = Number(process.env.SCALE || 2); const ch = Math.min(img.height(), height * SC);
  const surf = CK.MakeSurface(img.width(), ch);
  surf.getCanvas().drawImageRectOptions(img, CK.XYWHRect(0, 0, img.width(), ch), CK.XYWHRect(0, 0, img.width(), ch), CK.FilterMode.Nearest, CK.MipmapMode.None, new CK.Paint());
  fs.writeFileSync(out, Buffer.from(surf.makeImageSnapshot().encodeToBytes(CK.ImageFormat.PNG))); fs.unlinkSync(raw);
  console.log(JSON.stringify({ height, out: path.basename(out) }));
})();
