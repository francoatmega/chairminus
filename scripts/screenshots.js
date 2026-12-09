'use strict';
// Captures the README screenshots and the editing GIF from the real app.
//   npm run screenshots
// Starts the app with a throwaway data folder (a few saved connections and a sample SQLite store), drives it
// through scripts/screenshots-hook.js, then turns the recorded frames into docs/images/edit-and-commit.gif
// with ffmpeg. The app windows appear on screen while it runs; leave them alone until it finishes.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const images = path.join(root, 'docs', 'images');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'chairminus-shots-'));
const userData = path.join(work, 'user-data');
const dataDir = path.join(userData, 'Data'); // where src/main/store.js keeps its JSON files
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(images, { recursive: true });

// A short path, since the welcome screen shows it on the connection card.
const dbFile = path.join(process.platform === 'win32' ? work : '/tmp', 'chairminus-demo', 'store.sqlite');
fs.rmSync(path.dirname(dbFile), { recursive: true, force: true });
fs.mkdirSync(path.dirname(dbFile), { recursive: true });
const conn = (name, driver, extra) => ({ id: `demo-${name.toLowerCase().replace(/\W+/g, '-')}`, name, driver, ...extra, createdAt: Date.now() });
const connections = [
  conn('Store', 'sqlite', { path: dbFile, environment: 'staging', color: '#d97706', favorite: true, group: 'Shop' }),
  conn('Billing', 'postgres', { host: 'billing-db.internal', port: 5432, user: 'app', database: 'billing', environment: 'production', color: '#dc2626', safeMode: 2, favorite: true, group: 'Shop' }),
  conn('Catalog', 'mysql', { host: '127.0.0.1', port: 3306, user: 'root', database: 'catalog', environment: 'local', color: '#6b7280', group: 'Shop' }),
  conn('Events', 'mongodb', { group: 'Platform', host: 'events.cluster.example.net', port: 27017, user: 'reader', database: 'events', environment: 'production', color: '#dc2626' }),
  conn('Sessions', 'redis', { group: 'Platform', host: '127.0.0.1', port: 6379, environment: 'development', color: '#16a34a' }),
  conn('Logs', 'elasticsearch', { group: 'Platform', host: 'logs.example.net', port: 9200, environment: 'staging', color: '#d97706' }),
  conn('Recommendations', 'neo4j', { group: 'Platform', host: '127.0.0.1', port: 7687, user: 'neo4j', environment: 'testing', color: '#2563eb' }),
];
fs.writeFileSync(path.join(dataDir, 'connections.json'), JSON.stringify(connections, null, 2));
fs.writeFileSync(path.join(dataDir, 'settings.json'), JSON.stringify({ theme: 'dark' }, null, 2));

const env = {
  ...process.env,
  CHAIRMINUS_USER_DATA: userData,
  CHAIRMINUS_SMOKE: path.join(__dirname, 'screenshots-hook.js'),
  CHAIRMINUS_SHOTS_OUT: work,
  CHAIRMINUS_SHOTS_DB: dbFile,
  CHAIRMINUS_SHOTS_CONN: connections[0].id,
};
delete env.ELECTRON_RUN_AS_NODE;
const r = spawnSync(require('electron'), [root], { env, stdio: 'inherit', timeout: 180000 });
const report = path.join(work, 'report.json');
if (!fs.existsSync(report)) { console.error(`The capture did not finish (exit ${r.status}). Work folder: ${work}`); process.exit(1); }
const { problems, stills, frames } = JSON.parse(fs.readFileSync(report, 'utf8'));
if (problems.length) { console.error(problems.join('\n')); console.error(`Work folder: ${work}`); process.exit(1); }

const ffmpeg = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
const WIDTH = 1280;
for (const name of stills) ffmpeg(['-i', path.join(work, `${name}.png`), '-vf', `scale=${WIDTH}:-1:flags=lanczos`, path.join(images, `${name}.png`)]);

// Light and dark side by side: the left half of the dark grid next to the right half of the light one.
ffmpeg(['-i', path.join(images, 'table-dark.png'), '-i', path.join(images, 'table-light.png'), '-filter_complex',
  '[0]crop=iw/2:ih:0:0[l];[1]crop=iw/2:ih:iw/2:0[r];[l][r]hstack', path.join(images, 'themes.png')]);

// The GIF: every frame keeps the time it was on screen; the last one stays for two seconds.
const list = frames.map((f, i) => `file '${path.join(work, f.file)}'\nduration ${((frames[i + 1] ? frames[i + 1].t : f.t + 2000) - f.t) / 1000}`);
list.push(`file '${path.join(work, frames[frames.length - 1].file)}'`);
fs.writeFileSync(path.join(work, 'frames.txt'), list.join('\n'));
ffmpeg(['-f', 'concat', '-safe', '0', '-i', path.join(work, 'frames.txt'), '-vf',
  `fps=12,scale=${WIDTH}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=192:stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle`,
  path.join(images, 'edit-and-commit.gif')]);

for (const f of fs.readdirSync(images)) console.log(`${path.join('docs/images', f)}  ${(fs.statSync(path.join(images, f)).size / 1024).toFixed(0)} KB`);
fs.rmSync(work, { recursive: true, force: true });
fs.rmSync(path.dirname(dbFile), { recursive: true, force: true });
