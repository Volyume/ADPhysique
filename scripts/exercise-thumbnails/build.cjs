#!/usr/bin/env node
/**
 * build.cjs: one small still per exercise and theme, cut from the demonstration videos on the `exercise-loops`
 * branch. Run by .github/workflows/exercise-thumbnails.yml; see README.md beside this file.
 *
 * Reads   <media>/manifest.json, the cue files and videos it lists, and overrides.json beside this script.
 * Writes  <media>/thumbs/<slug>-<theme>.webp   the stills, named by the key the app uses (loopKey in exerciseLoops.js)
 *         <media>/thumbs.json                  what the app reads: { version, size, count, thumbs: { slug: { dark, light } } },
 *                                              each value a short hash of that still's bytes, which goes in its address
 *         <media>/thumbs/state.json            what each still was cut from, so a second run skips it
 *
 * Safe to run again: a still is cut again only when its video, its moment or the picture settings changed, or its file
 * is gone. A video that cannot be read stops the run with a non-zero exit after naming every one, and nothing is indexed.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFile, execFileSync } = require('node:child_process');

const THEMES = ['dark', 'light'];
const SIZE = 160;
const QUALITY = 80;
const TARGET_BYTES = 8 * 1024;
const CONCURRENCY = 4;
// The execution part of a video is two whole repetitions, so three quarters through it is the far point of the second
// (half way is the start position again, and the "watch" part that follows shows the mistake to avoid).
const EXECUTION_POINT = 0.75;

const round = (n) => Math.round(n * 100) / 100;

/** The moment to cut, in seconds: the override, else three quarters through the execution, else the video's midpoint. */
function frameTime({ override, cues, seconds }) {
  if (override !== undefined) {
    if (!Number.isFinite(override) || override < 0 || (Number.isFinite(seconds) && override >= seconds)) {
      throw new Error(`the override ${override} is not a time inside the video`);
    }
    return round(override);
  }
  const span = cues && cues.execution;
  if (Array.isArray(span) && Number.isFinite(span[0]) && span[1] > span[0]) {
    return round(span[0] + (span[1] - span[0]) * EXECUTION_POINT);
  }
  if (!Number.isFinite(seconds) || seconds <= 0) throw new Error('no execution times and no length to take a midpoint from');
  return round(seconds / 2);
}

/**
 * What to cut. Pure: every still wanted, and whether it can be skipped.
 * @param {{ manifest: object, overrides: object, cuesOf: (path: string) => any, blobOf: (path: string) => string|undefined, state: object, exists: (path: string) => boolean }} input
 */
function planThumbs({ manifest, overrides, cuesOf, blobOf, state, exists }) {
  if (!manifest || !manifest.exercises || typeof manifest.exercises !== 'object') throw new Error('manifest.json lists no exercises');
  const unknown = Object.keys(overrides).filter((slug) => !manifest.exercises[slug]);
  if (unknown.length) throw new Error(`overrides.json names exercises the manifest does not list: ${unknown.join(', ')}`);
  const jobs = [];
  const problems = [];
  for (const [slug, entry] of Object.entries(manifest.exercises)) {
    if (!/^[a-z0-9-]+$/.test(slug)) { problems.push(`${slug}: not a file name`); continue; }
    let at;
    try {
      at = frameTime({ override: overrides[slug], cues: entry.cues ? cuesOf(entry.cues) : null, seconds: entry.seconds });
    } catch (e) { problems.push(`${slug}: ${e.message}`); continue; }
    for (const theme of THEMES) {
      const video = entry[theme];
      const blob = typeof video === 'string' && /^v[12]\/[A-Za-z0-9_-]+\.mp4$/.test(video) ? blobOf(video) : undefined;
      if (!blob) { problems.push(`${slug}: the ${theme} video ${video} is not on the branch`); continue; }
      const key = `${slug}-${theme}`;
      const out = `thumbs/${key}.webp`;
      const from = `${blob}@${at}/${SIZE}q${QUALITY}`;
      jobs.push({ slug, theme, key, video, at, out, from, skip: state[key] === from && exists(out) });
    }
  }
  return { jobs, problems };
}

/** The index the app reads, one exercise to a line so a change reads as one. */
function indexText(hashes) {
  const slugs = Object.keys(hashes).sort();
  const lines = slugs.map((slug) => `  ${JSON.stringify(slug)}: ${JSON.stringify(hashes[slug])}`);
  return `{"version": 1, "size": ${SIZE}, "count": ${slugs.length}, "thumbs": {\n${lines.join(',\n')}\n}}\n`;
}

/** True for a whole WebP file: the container says so and is as long as it claims. */
function isWebp(bytes) {
  return bytes.length > 20 && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP'
    && bytes.readUInt32LE(4) + 8 === bytes.length;
}

function cut(media, job) {
  const out = path.join(media, job.out);
  const part = `${out}.part`;
  const args = ['-nostdin', '-v', 'error', '-xerror', '-ss', String(job.at), '-i', path.join(media, job.video), '-an',
    '-frames:v', '1', '-vf', `scale=${SIZE}:${SIZE}:flags=lanczos,format=bgra`, '-c:v', 'libwebp', '-quality', String(QUALITY),
    '-compression_level', '6', '-f', 'webp', '-y', part];
  return new Promise((resolve, reject) => {
    execFile('ffmpeg', args, (error, _stdout, stderr) => {
      try {
        if (error) throw new Error(String(stderr || error.message).trim());
        // ffmpeg ends well with no picture when the moment is past the end of the video.
        const bytes = fs.existsSync(part) ? fs.readFileSync(part) : Buffer.alloc(0);
        if (!isWebp(bytes)) throw new Error(`no picture at ${job.at}s`);
        fs.renameSync(part, out);
        resolve(bytes.length);
      } catch (e) {
        fs.rmSync(part, { force: true });
        reject(e);
      }
    });
  });
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

async function main() {
  const media = path.resolve(process.argv[2] || '');
  if (!process.argv[2] || !fs.existsSync(path.join(media, 'manifest.json'))) throw new Error('usage: build.cjs <checkout of exercise-loops>');
  const stateFile = path.join(media, 'thumbs', 'state.json');
  // Which video each still came from is judged by git's content id: file times in a fresh checkout say nothing.
  const blobs = new Map(execFileSync('git', ['-C', media, 'ls-tree', '-r', 'HEAD', 'v1', 'v2'], { encoding: 'utf8', maxBuffer: 1 << 26 })
    .split('\n').filter(Boolean).map((line) => [line.slice(line.indexOf('\t') + 1), line.split(/\s+/)[2]]));
  const { jobs, problems } = planThumbs({
    manifest: readJson(path.join(media, 'manifest.json')),
    overrides: readJson(path.join(__dirname, 'overrides.json')),
    cuesOf: (p) => (blobs.has(p) ? readJson(path.join(media, p)) : null),
    blobOf: (p) => blobs.get(p),
    state: fs.existsSync(stateFile) ? readJson(stateFile) : {},
    exists: (p) => fs.existsSync(path.join(media, p)),
  });
  fs.mkdirSync(path.join(media, 'thumbs'), { recursive: true });

  const todo = jobs.filter((job) => !job.skip);
  const queue = [...todo];
  let made = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      try {
        const bytes = await cut(media, job);
        made += 1;
        if (bytes > TARGET_BYTES) console.warn(`::warning::${job.key} is ${bytes} bytes, over the ${TARGET_BYTES} target`);
      } catch (e) { problems.push(`${job.key} (${job.video}): ${e.message}`); }
    }
  }));
  if (problems.length) throw new Error(`${problems.length} stills could not be made, so nothing is indexed:\n${problems.join('\n')}`);

  const hashes = {};
  const state = {};
  let total = 0;
  for (const job of jobs) {
    const bytes = fs.readFileSync(path.join(media, job.out));
    total += bytes.length;
    (hashes[job.slug] = hashes[job.slug] || {})[job.theme] = createHash('sha256').update(bytes).digest('hex').slice(0, 8);
    state[job.key] = job.from;
  }
  fs.writeFileSync(path.join(media, 'thumbs.json'), indexText(hashes));
  fs.writeFileSync(stateFile, `${JSON.stringify(state, null, 0).replace(/","/g, '",\n"')}\n`);
  console.log(`${made} stills made, ${jobs.length - todo.length} already up to date. ${jobs.length} in all, ${(total / 1048576).toFixed(1)} MB.`);
}

module.exports = { frameTime, planThumbs, indexText, isWebp, SIZE, QUALITY };

if (require.main === module) {
  main().catch((e) => { console.error(e.message); process.exitCode = 1; });
}
