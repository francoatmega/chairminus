'use strict';
// Renders the landing page images into site/: og.png (1200x630 social preview) and icon-512.png.
// Runs inside Electron: `npm run site:images`.
const fs = require('fs');
const path = require('path');
const { app, BrowserWindow } = require('electron');
const { LOGO_SVG } = require('../src/shared/logo');

const siteDir = path.join(__dirname, '..', 'site');
const ENGINES = ['PostgreSQL', 'MySQL', 'MariaDB', 'SQLite', 'MongoDB', 'Redis', 'Elasticsearch', 'OpenSearch', 'Neo4j'];

const OG_PAGE = `<!DOCTYPE html><html><body style="margin:0">
<div style="width:1200px;height:630px;box-sizing:border-box;padding:80px 90px;display:flex;flex-direction:column;justify-content:center;
  font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#ececf3;
  background:radial-gradient(520px 320px at 12% 10%,rgba(45,212,191,.28),transparent 70%),radial-gradient(640px 380px at 95% 95%,rgba(79,70,229,.5),transparent 70%),#0d0e1a">
  <div style="display:flex;align-items:center;gap:22px">
    <div style="width:96px;height:96px">${LOGO_SVG.replace('<svg ', '<svg width="96" height="96" ')}</div>
    <div style="font-size:54px;font-weight:800;letter-spacing:-1.5px">Chairminus</div>
  </div>
  <div style="font-size:60px;font-weight:800;letter-spacing:-2px;line-height:1.08;margin:38px 0 34px">One database client<br>for
    <span style="background:linear-gradient(135deg,#2dd4bf,#4f46e5);-webkit-background-clip:text;color:transparent">nine engines</span></div>
  <div style="display:flex;flex-wrap:wrap;gap:10px;max-width:1000px">
    ${ENGINES.map((e) => `<span style="padding:8px 16px;border:1px solid #2a2b4a;border-radius:999px;background:#13142a;font-size:22px;font-weight:600">${e}</span>`).join('')}
  </div>
</div></body></html>`;

// One transparent window, big enough for every image: a second renderer process is not always allowed to start.
let win;
async function render(html, width, height) {
  win = win || new BrowserWindow({ width: 1200, height: 630, show: false, frame: false, transparent: true, useContentSize: true, webPreferences: { offscreen: true } });
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise((r) => setTimeout(r, 400));
  const image = await win.webContents.capturePage({ x: 0, y: 0, width, height });
  return image.resize({ width, height, quality: 'best' }).toPNG();
}

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  fs.writeFileSync(path.join(siteDir, 'og.png'), await render(OG_PAGE, 1200, 630));
  const icon = `<body style="margin:0;background:transparent">${LOGO_SVG.replace('<svg ', '<svg width="512" height="512" style="display:block" ')}</body>`;
  fs.writeFileSync(path.join(siteDir, 'icon-512.png'), await render(icon, 512, 512));
  console.log('Wrote site/og.png and site/icon-512.png');
  app.quit();
}).catch((err) => { console.error(err); app.exit(1); });
