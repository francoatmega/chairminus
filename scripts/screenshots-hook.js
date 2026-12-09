'use strict';
// Loaded by src/main/main.js through CHAIRMINUS_SMOKE when scripts/screenshots.js starts the app (development only).
// Fills a sample SQLite store, then drives the welcome window and a workspace with real input events, saving
// stills and the frames of the editing GIF. A drawn pointer follows the input, since captures show no cursor.
const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, nativeTheme } = require('electron');
const { DatabaseSync } = require('node:sqlite');
const store = require('../src/main/store');

const out = process.env.CHAIRMINUS_SHOTS_OUT;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function seed(file) {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const first = ['Ana', 'João', 'Maya', 'Liam', 'Sofia', 'Noah', 'Clara', 'Mateo', 'Yuki', 'Amara', 'Lucas', 'Ines', 'Omar', 'Elena', 'Kai', 'Zoe', 'Rafael', 'Priya', 'Hugo', 'Leah'];
  const last = ['Ribeiro', 'Martins', 'Chen', 'Walker', 'Rossi', 'Okafor', 'Nunes', 'Garcia', 'Tanaka', 'Diallo', 'Costa', 'Moreau', 'Haddad', 'Novak', 'Silva', 'Becker', 'Lopes', 'Shah', 'Laurent', 'Klein'];
  const places = [['Lisbon', 'PT'], ['Recife', 'BR'], ['Berlin', 'DE'], ['Austin', 'US'], ['Tokyo', 'JP'], ['Lagos', 'NG'], ['Paris', 'FR'], ['Toronto', 'CA'], ['São Paulo', 'BR'], ['Madrid', 'ES']];
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, city TEXT, country TEXT,
      plan TEXT NOT NULL DEFAULT 'free', orders INTEGER NOT NULL DEFAULT 0, lifetime_value REAL NOT NULL DEFAULT 0, signed_up TEXT);
    CREATE TABLE products (id INTEGER PRIMARY KEY, sku TEXT NOT NULL UNIQUE, name TEXT NOT NULL, category TEXT, price REAL NOT NULL, stock INTEGER NOT NULL);
    CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), status TEXT NOT NULL, total REAL NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE order_items (order_id INTEGER NOT NULL REFERENCES orders(id), product_id INTEGER NOT NULL REFERENCES products(id), quantity INTEGER NOT NULL, price REAL NOT NULL);
    CREATE TABLE reviews (id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), customer_id INTEGER NOT NULL REFERENCES customers(id), rating INTEGER NOT NULL, body TEXT);
    CREATE VIEW top_customers AS SELECT id, name, country, lifetime_value FROM customers ORDER BY lifetime_value DESC LIMIT 20;`);
  const addCustomer = db.prepare('INSERT INTO customers (name, email, city, country, plan, orders, lifetime_value, signed_up) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  for (let i = 0; i < 240; i++) {
    const [f, l] = [pick(first), pick(last)];
    const [city, country] = pick(places);
    const orders = Math.floor(rnd() * 40);
    const day = new Date(Date.UTC(2023, 0, 1) + Math.floor(rnd() * 1000) * 86400000).toISOString().slice(0, 10);
    addCustomer.run(`${f} ${l}`, `${f}.${l}${i}@example.com`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), city, country,
      pick(['free', 'free', 'pro', 'team']), orders, Math.round(orders * (20 + rnd() * 90) * 100) / 100, day);
  }
  const addProduct = db.prepare('INSERT INTO products (sku, name, category, price, stock) VALUES (?, ?, ?, ?, ?)');
  ['Desk lamp', 'Notebook', 'Mechanical keyboard', 'Coffee beans', 'Water bottle', 'Backpack', 'Headphones', 'Plant pot'].forEach((name, i) =>
    addProduct.run(`SKU-${1000 + i}`, name, pick(['home', 'office', 'kitchen']), Math.round((8 + rnd() * 140) * 100) / 100, Math.floor(rnd() * 300)));
  const addOrder = db.prepare('INSERT INTO orders (customer_id, status, total, created_at) VALUES (?, ?, ?, ?)');
  for (let i = 0; i < 600; i++) addOrder.run(1 + Math.floor(rnd() * 240), pick(['paid', 'paid', 'shipped', 'open', 'refunded']), Math.round(rnd() * 30000) / 100, '2026-11-' + String(1 + Math.floor(rnd() * 30)).padStart(2, '0'));
  db.close();
}

module.exports = async ({ showWelcome, openWorkspace }) => {
  const problems = [];
  const report = { problems, stills: [], frames: [] };
  const js = (win, code) => win.webContents.executeJavaScript(code);

  // Window chrome for captures: macOS draws the traffic lights outside the page, so they are added to it; plus a pointer.
  const decorate = (win) => js(win, `(() => {
    if (document.getElementById('shot-lights')) return;
    const lights = document.createElement('div');
    lights.id = 'shot-lights';
    lights.style.cssText = 'position:fixed;left:13px;top:15px;display:flex;gap:8px;z-index:99999;pointer-events:none';
    for (const c of ['#ff5f57', '#febc2e', '#28c840']) {
      const d = document.createElement('span');
      d.style.cssText = 'width:12px;height:12px;border-radius:50%;background:' + c + ';box-shadow:inset 0 0 0 .5px rgba(0,0,0,.2)';
      lights.append(d);
    }
    document.body.append(lights);
    const p = document.createElement('div');
    p.id = 'shot-pointer';
    p.style.cssText = 'position:fixed;left:0;top:0;z-index:100000;pointer-events:none;transition:transform .45s cubic-bezier(.3,.7,.3,1);display:none';
    p.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2l15 11.5-6.6.9 3.9 7.3-2.6 1.3-3.8-7.4L4 20z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    document.body.append(p);
  })()`);
  const pointerTo = async (win, x, y) => {
    await js(win, `(() => { const p = document.getElementById('shot-pointer'); p.style.display = 'block'; p.style.transform = 'translate(${x - 4}px, ${y - 2}px)'; })()`);
    await sleep(520);
    win.webContents.sendInputEvent({ type: 'mouseMove', x, y });
  };
  const hidePointer = (win) => js(win, `document.getElementById('shot-pointer').style.display = 'none'`);
  const click = async (win, x, y, count = 1) => {
    await pointerTo(win, x, y);
    for (let i = 1; i <= count; i++) {
      win.webContents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: i });
      win.webContents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: i });
      await sleep(60);
    }
  };
  const center = (win, selector) => js(win, `(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect();
    return r ? { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) } : null; })()`);
  const buttonCenter = (win, label) => js(win, `(() => { const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(label)});
    if (!b) return null; const r = b.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
  const type = async (win, text, ms = 70) => {
    for (const ch of text) {
      if (ch === '\n') { win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Return' }); win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Return' }); }
      else win.webContents.insertText(ch);
      await sleep(ms);
    }
  };
  const key = (win, keyCode) => { win.webContents.sendInputEvent({ type: 'keyDown', keyCode }); win.webContents.sendInputEvent({ type: 'keyUp', keyCode }); };
  const still = async (win, name) => {
    await decorate(win);
    await sleep(500);
    fs.writeFileSync(path.join(out, `${name}.png`), (await win.webContents.capturePage()).toPNG());
    report.stills.push(name);
  };
  // As the Settings window does: save the setting, then tell every window.
  const setTheme = async (theme) => {
    const settings = store.setSettings({ theme });
    nativeTheme.themeSource = theme;
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send('settings:changed', settings);
    await sleep(600);
  };
  const watch = (win, label) => win.webContents.on('console-message', (event) => {
    if (event.level === 'error') problems.push(`${label}: ${event.message} [${event.sourceId}:${event.lineNumber}]`);
  });

  try {
    seed(process.env.CHAIRMINUS_SHOTS_DB);
    nativeTheme.themeSource = 'dark';

    const welcome = showWelcome();
    watch(welcome, 'welcome');
    welcome.setSize(1180, 740);
    await sleep(2500);
    await decorate(welcome);

    const ws = openWorkspace(process.env.CHAIRMINUS_SHOTS_CONN);
    watch(ws, 'workspace');
    ws.setSize(1360, 820);
    ws.center();
    await sleep(2500);
    await js(ws, `window.app.openTable(null, 'customers', 'table', { pin: true }).then(() => true)`);
    await sleep(1500);
    await decorate(ws);
    await still(ws, 'table-dark');
    const welcomeStill = async (name) => {
      await js(welcome, `window.app.load().then(() => true)`);
      welcome.webContents.sendInputEvent({ type: 'mouseMove', x: 650, y: 160 });
      await still(welcome, name);
    };
    await welcomeStill('welcome-dark');

    // GIF: edit two cells, look at the SQL, commit.
    let recording = true;
    const started = Date.now();
    const recorder = (async () => {
      let n = 0;
      while (recording) {
        const image = await ws.webContents.capturePage();
        const file = `frame-${String(n++).padStart(4, '0')}.png`;
        fs.writeFileSync(path.join(out, file), image.toPNG());
        report.frames.push({ file, t: Date.now() - started });
        await sleep(40);
      }
    })();
    const cell = (row, colName) => js(ws, `(() => {
      const names = window.app.active.grid.columns.map((c) => c.name);
      const c = document.querySelector('.grid-row[data-row="${row}"] .grid-cell[data-col="' + names.indexOf(${JSON.stringify(colName)}) + '"]');
      const r = c.getBoundingClientRect(); return { x: Math.round(r.left + 28), y: Math.round(r.top + r.height / 2) }; })()`);
    await sleep(900);
    let at = await cell(2, 'city');
    await click(ws, at.x, at.y, 2);
    await sleep(450);
    await type(ws, 'Lisbon', 110);
    await sleep(250);
    key(ws, 'Tab');
    await sleep(450);
    await type(ws, 'PT', 140);
    key(ws, 'Return');
    await sleep(700);
    at = await cell(4, 'plan');
    await click(ws, at.x, at.y, 2);
    await sleep(450);
    await type(ws, 'team', 120);
    key(ws, 'Return');
    await sleep(900);
    at = await buttonCenter(ws, 'Preview SQL');
    if (at) { await click(ws, at.x, at.y); await sleep(2600); key(ws, 'Escape'); await sleep(600); }
    at = await buttonCenter(ws, 'Commit');
    if (!at) throw new Error('Commit button not found');
    await click(ws, at.x, at.y);
    await sleep(1800);
    await hidePointer(ws);
    await sleep(600);
    recording = false;
    await recorder;

    // Query editor with the completion list open.
    ws.webContents.send('menu', 'new-query');
    await sleep(1200);
    const editor = await center(ws, '.cm-content');
    if (editor) await click(ws, editor.x, editor.y);
    await hidePointer(ws);
    await type(ws, 'SELECT c.name, c.country, count(o.id) AS orders, round(sum(o.total), 2) AS spent\nFROM customers c\nJOIN orders o ON o.customer_id = c.id\nWHERE o.status = \'paid\'\nGROUP BY c.id\nORDER BY spent DESC;\n', 12);
    key(ws, 'Up');
    await sleep(200);
    await js(ws, `void window.app.active.runCurrent()`);
    await sleep(1500);
    // Back to the WHERE line and start typing a column so the completion list opens.
    await js(ws, `(() => { const v = window.app.active.editor.view; const line = v.state.doc.line(4); v.dispatch({ selection: { anchor: line.to } }); v.focus(); })()`);
    await type(ws, ' AND c.', 120);
    await sleep(900);
    await still(ws, 'editor-dark');

    await setTheme('light');
    await still(ws, 'editor-light');
    key(ws, 'Escape');
    await js(ws, `void window.app.activate(window.app.tabs.find((t) => t.type === 'table'))`);
    await sleep(800);
    await still(ws, 'table-light');
    await welcomeStill('welcome-light');
  } catch (e) {
    problems.push(`hook: ${e.stack || e.message}`);
  }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
  for (const w of BrowserWindow.getAllWindows()) w.destroy();
  app.quit();
};
