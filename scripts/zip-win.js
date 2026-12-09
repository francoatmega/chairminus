'use strict';
// Zips the packaged Windows app folder (dist/Chairminus-win32-<arch>) into dist/Chairminus-<version>-win32-<arch>.zip.
//   node scripts/zip-win.js [--arch x64|arm64]
// package.js calls this unless it gets --no-zip. The release workflow packages with --no-zip, has SignPath sign
// Chairminus.exe in place, and only then runs this script, so the zip holds the signed executable.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const pkg = require(path.join(root, 'package.json'));

function zipWin(arch) {
  const folder = path.join(root, 'dist', `${pkg.productName}-win32-${arch}`);
  if (!fs.existsSync(path.join(folder, `${pkg.productName}.exe`))) throw new Error(`Package the Windows app first: ${folder} has no ${pkg.productName}.exe`);
  // A portable build: unzip anywhere and run Chairminus.exe. bsdtar (macOS, Windows 10+) writes zip files.
  const zip = path.join(root, 'dist', `${pkg.productName}-${pkg.version}-win32-${arch}.zip`);
  fs.rmSync(zip, { force: true });
  execFileSync('tar', ['-a', '-c', '-f', zip, '-C', path.dirname(folder), path.basename(folder)]);
  console.log(`Wrote ${zip}`);
  return zip;
}

module.exports = { zipWin };

if (require.main === module) {
  const i = process.argv.indexOf('--arch');
  zipWin(i === -1 ? process.env.CHAIRMINUS_ARCH || process.arch : process.argv[i + 1]);
}
