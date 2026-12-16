# Chairminus

[![CI](https://github.com/francoatmega/chairminus/actions/workflows/ci.yml/badge.svg)](https://github.com/francoatmega/chairminus/actions/workflows/ci.yml) [![Latest stable release](https://img.shields.io/github/v/release/francoatmega/chairminus)](https://github.com/francoatmega/chairminus/releases/latest) [![Downloads](https://img.shields.io/github/downloads/francoatmega/chairminus/total)](https://github.com/francoatmega/chairminus/releases) [![License: GPL-3.0](https://img.shields.io/github/license/francoatmega/chairminus)](LICENSE)

A desktop database client for PostgreSQL, MySQL, MariaDB, SQLite, MongoDB, Redis, Elasticsearch, OpenSearch and Neo4j. It runs on macOS and Windows and is built with Electron.

Browse and edit data in a spreadsheet-like grid, write queries in each engine's own language, and keep every connection in one place.

**[Website](https://francoatmega.github.io/chairminus/) · [Download](https://github.com/francoatmega/chairminus/releases/latest)**

![Editing two cells, previewing the SQL and committing the changes](docs/images/edit-and-commit.gif)

## Installation

Open the [latest stable release](https://github.com/francoatmega/chairminus/releases/latest) and choose a file from **Assets**. Skip the **Source code** archives. These downloads include everything you need to run Chairminus.

| Platform | File ending | After [verifying the download](#verifying-downloads) |
|---|---|---|
| macOS, Apple silicon | `-arm64.dmg` | Open the disk image and drag **Chairminus** to **Applications**. |
| macOS, Intel | `-x64.dmg` | Open the disk image and drag **Chairminus** to **Applications**. |
| Windows, x64 | `-win32-x64.zip` | Choose **Extract All**, then run `Chairminus.exe` from the extracted folder. Keep the other files alongside it. |

To [identify your Mac](https://support.apple.com/en-us/116943), choose **Apple menu > About This Mac**. Look for **Chip** (Apple silicon) or **Processor** (Intel).

Track packaging progress for [Homebrew](https://github.com/francoatmega/chairminus/issues/15), [Chocolatey](https://github.com/francoatmega/chairminus/issues/16) and [Debian/Ubuntu](https://github.com/francoatmega/chairminus/issues/17).

### Verifying downloads

Before opening the disk image or extracting the ZIP, run the command for your platform in the folder where you saved the file.

**macOS (Terminal)**

```sh
shasum -a 256 Chairminus-*.dmg
```

**Windows (PowerShell)**

```powershell
Get-FileHash -Algorithm SHA256 .\Chairminus-*-win32-x64.zip | Format-List Path, Hash
```

Find the **same filename** under **Assets** on the release page. Compare all 64 characters after `sha256:` with the local hash, ignoring letter case. If they differ, delete the file and download it again.

You can also [verify an immutable release with GitHub CLI](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/verify-release-integrity). The project does not yet publish GPG-signed checksums or [build provenance attestations](https://github.com/francoatmega/chairminus/issues/14).

> macOS Gatekeeper and Windows SmartScreen may warn on first launch because the builds lack a developer certificate. A matching checksum confirms the file matches the release asset. It does not identify the publisher.

## Screenshots

| Query editor with autocompletion | All your connections |
|---|---|
| ![SQL query with the column completion list open and the results below](docs/images/editor-dark.png) | ![Start screen with connections grouped and tagged by environment](docs/images/welcome-dark.png) |

Light and dark themes, following the system by default:

![The same table in the dark theme (left half) and the light theme (right half)](docs/images/themes.png)

## Features

- **One app for nine engines.** SQL databases get a SQL editor. MongoDB gets shell syntax (`db.coll.find(…)`), Redis gets commands, Elasticsearch and OpenSearch get console requests (`GET /index/_search`), and Neo4j gets Cypher.
- **Edit data in place.** Change cells and insert, duplicate or delete rows. Edits stay pending until you commit them, and you can preview the SQL first.
- **Filter, sort and page** through large tables without writing a query.
- **Query editor.** Syntax highlighting, autocompletion and SQL formatting. Run the statement under the cursor, or every statement.
- **Query history and saved snippets** for every connection, also listed on the start screen.
- **Import and export.** Export a result or a table as CSV, JSON, SQL or Markdown. Import CSV, TSV or JSON files, and run scripts: `.sql`, `.cypher`, MongoDB `.js`, `.redis` or Elasticsearch `.es`.
- **Safe modes** for each connection: send queries without asking, confirm every query or only writes, or ask for the database password first.
- **Connections your way.** Connect over SSH (with a password, a private key or the SSH agent) or with TLS and client certificates. You can also paste a connection URL, such as `postgresql://user@host/db` or `mongodb+srv://…`.
- **Passwords stay on your machine.** They are encrypted with the operating system's protected storage: the Keychain on macOS, your Windows account (DPAPI) on Windows. They can also be asked for every time, or read from a command such as a password manager CLI.
- **Organize connections** with groups, environment tags (local, staging, production…) and favorites.
- **Light and dark themes**, following the system by default.

## Getting started

To run Chairminus from source, you need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm start
```

`npm start` builds the interface and opens the app.

> **Already have Chairminus installed?** Quit it before running `npm start`. Both copies share the same data folder, so only one can run at a time. While the installed app is open, `npm start` just brings its window to the front. To use a separate data folder instead, set `CHAIRMINUS_USER_DATA`:
>
> ```sh
> CHAIRMINUS_USER_DATA=/tmp/chairminus-dev npm start
> ```

## Building the app

| Command | Output | Runs on |
|---|---|---|
| `npm run dist:mac` | `dist/Chairminus-<version>-<arch>.dmg` | macOS |
| `npm run dist:win` | `dist/Chairminus-<version>-win32-x64.zip` (portable: unzip and run `Chairminus.exe`) | macOS or Windows |
| `npm run dist` | The app folder for the current system, in `dist/` | macOS or Windows |

Set `CHAIRMINUS_ARCH=x64` or `arm64` to build for another processor than the current one.

### Releases

Releases are made by the **Release** workflow in GitHub Actions. Run it from the Actions tab and choose the version bump (patch, minor or major). It updates the version in `package.json`, commits it to `main`, creates the tag, builds the macOS disk images (Apple Silicon and Intel) and the Windows zip, and publishes them as a GitHub release with notes generated from the commits. Releases are marked as pre-release unless you untick that option.

The **CI** workflow runs the unit tests and the interface build on every push and pull request.

To redraw the app icons from the logo in `src/shared/logo.js`, run `npm run icon`. It writes `build/icon.ico`, and on macOS also `build/icon.icns`.

## Test databases

`test/seeds` holds a Docker Compose file with a ready-to-use database for every engine except SQLite. Each one is filled with the same sample store ("loja"): customers, products, orders and reviews.

```sh
cd test/seeds
docker compose up -d      # start and seed everything
docker compose down       # stop and discard the data; the next "up" seeds again
```

| Engine | Address | User | Password |
|---|---|---|---|
| PostgreSQL | 127.0.0.1:55432 | postgres | secret |
| MySQL | 127.0.0.1:53306 | root | secret |
| MariaDB | 127.0.0.1:53307 | root | secret |
| MongoDB | 127.0.0.1:57017 | root | secret (auth database `admin`) |
| Redis | 127.0.0.1:56379 | — | secret |
| Elasticsearch | 127.0.0.1:59200 | elastic | secret |
| OpenSearch | 127.0.0.1:59201 | — | — |
| Neo4j | 127.0.0.1:57687 | neo4j | secretsecret |

The database is `loja` wherever an engine has one. More details are in the header of `test/seeds/docker-compose.yml`.

## Checks

```sh
npm test               # unit tests for the shared modules
npm run check:drivers  # every database driver loads inside Electron; SQLite round trip
npm run smoke          # opens the app against a scratch database and reports window errors
```

## Screenshots for the README

```sh
npm run screenshots
```

Starts the app with a throwaway data folder and a sample SQLite store, drives it, and writes the images and the GIF in `docs/images/`. The app windows appear on screen while it runs; leave them alone until it finishes. It needs [ffmpeg](https://ffmpeg.org).

## Project layout

```
src/
  main/        Electron main process: windows, menus, IPC, saved connections, password storage
    drivers/   one driver per engine, behind a common interface (base.js)
  preload/     the bridge the interface uses to talk to the main process
  renderer/    the interface: index.html, styles.css and src/ (bundled by esbuild)
  shared/      code used on both sides: SQL dialects, tokenizer, filters, formatting, query parsers
scripts/       build, packaging (.dmg, Windows zip), icons and checks
test/          unit tests and the seeded test databases
```

## Project origin

This project is an independent implementation. Its feature set was inspired by database tools such as DBeaver and TablePlus, but it does not contain, copy or derive from the source code of either project, or of any other software. Its architecture, behaviour and goals differ substantially from the tools that inspired it.

DBeaver and TablePlus are trademarks of their respective owners. This project is not affiliated with, endorsed by or sponsored by them.

## License

Chairminus is free software, licensed under the [GNU General Public License v3.0](LICENSE) (GPL-3.0).
