# Gav (GavCat)

Gav is an animated cat drawn in SVG and moved by JavaScript, all in one page. It runs in a browser,
as an iPhone / iPad app, and as the Mac desktop wallpaper. Its fur is drawn by a separate WebGL2
module, fur.js.

This file is kept short (under 200 lines). Put new detail in the matching doc linked below and
leave a line here only if every session needs it.

## Docs

- [README.md](README.md): the files, the edit server, the Xcode app, how the Mac wallpaper works.
- [fur/FUR_AI_GUIDE.md](fur/FUR_AI_GUIDE.md): fur.js, covering its API, every setting, spines and
  `bend()`, flow points, performance, and its own rules. Read it before working on the fur.
- `git log`: the commit messages hold the design history and the reasons behind it. Search them
  (`git log --grep=…`) before changing something that looks odd, because it often fixed a bug.

## Files

| Path | What it is |
|---|---|
| `cat-stretch.html` | **The source**: cat, rig, moves, editing panel (~9.3k lines). |
| `index.html` | Made by `./build.sh` for GitHub Pages and the app. Not by hand. |
| `build.sh` | Rebuilds index.html from cat-stretch.html. |
| `fur/fur.js` | The fur module (WebGL2, no dependencies). |
| `fur/gav-parts.js` | Made by `make-parts.js`: the parts in both coats, with spines. |
| `fur/make-parts.js` | Snapshots the parts from cat-stretch.html through Playwright. |
| `fur/settings.json` | fur.js settings per part and coat, written by the fur page. |
| `fur/index.html` | The fur page: Gav in an iframe (`../?wallpaper&furpage`) + sliders. |
| `fur/ear-glow.js` | The inner ears' radial gradients (`earGlowL`, `earGlowR`). |
| `tools/edit_server.py` | Serves the project on 8766 and saves panel changes into the source. |
| `tools/bake_in.py` | Writes a settings object into cat-stretch.html as its defaults. |
| `tools/furcheck/` | Node checks that the fur follows Gav through every change of position. |
| `tools/*.py` | Older Python Playwright scripts (smoke, gait, jump, frame strips). |
| `GavApp/GavApp.swift`, `GavCat.xcodeproj` | The app: a WKWebView around index.html (Xcode 16+). |
| `reference/` | Reference pictures, used by the page's "Picture behind" and the Eyes grid. |

## Architecture in brief

- **cat-stretch.html** is one `<script>`. Its main tables are `POSES` (each pose's body, skeleton
  masses, head, tail and the four legs `bf ff bn fn`), `MOVES`, `LINKS`, `GAITS`,
  `TRANSITIONS` (the in-between states each move plays through), `DAY` / `ACTS` (the daily
  routine), and `DEFAULTS` / `SHAPE_PRESET` (the tuned values).
- **Skeleton:** each leg has points 1–4 (back legs a toe 5). The spine is one Bézier line
  head → withers → middle → tail point → tail tip, and the tail is its last curve. Shoulder
  blades and haunches are traced shapes that hang on the spine. There are two coats, Siamese and
  black.
- **Fur:** each part (head, ears, inner ears, neck, body + belly, legs, tail) is a fur.js canvas in
  a fur layer outside the SVG, because WebKit paints no WebGL canvas inside an SVG. Each frame the
  layer is placed over Gav by a CSS transform and bent along the part's spine with
  `fur.bend(spines, view, floor, z, skip)`. `HEAD_FUR` and `BODY_FUR` hold the state, and
  `FUR_SPINES` gives the spines from the pose being drawn.
- **Saving:** the panel POSTs its settings to `edit_server.py`. `bake_in.py` writes them into
  cat-stretch.html, `build.sh` remakes index.html, and once saves pause the server runs
  `make-parts.js` again. The fur page POSTs to `/fur/__save`, which writes `fur/settings.json`.
  Changes reach any open cat page over BroadcastChannel `gav-fur`.
- **For scripts:** `window.catDebug` (`pose(name)`, `settings`, `shown`, `setDay`, `furSpines`,
  …). Settings are kept in localStorage `cat-stretch-v2` and the panel's UI state in
  `cat-stretch-ui`.
- **URL options:** `?wallpaper` (see-through, no controls, always playing), `?furpage` (inside the
  fur page), `?hour=` / `?dayspeed=` (set the routine's clock).

## Commands

```sh
python3 tools/edit_server.py           # edit: open http://127.0.0.1:8766/, panel changes are saved
./build.sh                             # after editing cat-stretch.html by hand
node fur/make-parts.js                 # after changing a part's drawing (edit server runs it)
cd tools/furcheck && npm install       # once after a clone (Playwright for make-parts, checks)
python3 -m http.server 8765 --bind 127.0.0.1   # plain server for checks and test scripts
cd tools/furcheck && node spines.js [name]     # also pixels.js, perf.js, sheet.js (see common.js)
```

The furcheck results go to `tools/furcheck/out/`, which git ignores. The transitions they run are
`SCENARIOS` in [tools/furcheck/common.js](tools/furcheck/common.js), whose header documents every
script and its flags.

## Rules and constraints

- **cat-stretch.html is the source.** index.html is generated: run `./build.sh` after editing the
  source, so the app and GitHub Pages get the change.
- **Ports:** 8766 is the edit server, and it writes every change into the source. 8765 is for the
  test scripts and checks, served by a plain server, "so their settings never land in the source".
  Never point a test at 8766.
- **Baked blocks:** `bake_in.py` rewrites the whole `Object.assign(DEFAULTS, {` … `});` block, the
  whole `const SHAPE_PRESET = {` … `};` block, and the `one(…)` / `two(…)` eye calls in the eye
  looks table. Keep those opening and closing lines as they are, or saving breaks.
- **`?wallpaper` never shows a control** (panel, states panel, skeleton, ghosts), not even in
  Plash's Browsing Mode, and it always starts playing, never in an editing tab.
- **The fur page's cat (`furpage`) never saves.** Dragging its spine dots only bends the fur to
  look (`catDebug.furEdit`).
- **The fur loads only over http(s).** `headFurStart` returns on `file://`. The app bundles only
  index.html.
- **Fur parts are a snapshot.** After changing a part's drawing, remake `fur/gav-parts.js` with
  `node fur/make-parts.js`. That needs `tools/furcheck/node_modules`, and it uses the installed
  Google Chrome when Playwright has no browser of its own.
- **The Mac wallpaper loads the GitHub Pages site,** `…/GavCat/?wallpaper`, so it follows `main`.
  It checks for a new version every half hour and after wake. A push to `main` reaches the
  installed wallpaper.
- **fur.js** (from [fur/FUR_AI_GUIDE.md](fur/FUR_AI_GUIDE.md), "Rules for you"):
  - Tune the look with settings and `set()`, not by editing `fur.js`, unless asked.
  - If you do edit `fur.js`, keep its public API unchanged and say what changed.
  - Keep one instance per container, and `destroy()` it before re-creating.
  - Debounce rebuild-triggering changes (about 120 ms), and never call `set()` every frame.
  - Where several parts share one shape (four legs), every spot must lie nearer its own spine
    than any other's.
- **The older `tools/*.py` scripts** load pages from 8765 by name. `cruise.py`, `jfull.py` and
  `run2.py` always open `new.html`, and `cruisea.py` / `cruisec.py` open it by default. The repo
  has no `new.html`, so copy a page under that name or pass another one.
- **Commits:** the history describes each change in plain words: what now happens, and the bug it
  fixes, in brackets. When the fur parts or panel values changed along with it, it ends with "fur
  parts remade, latest panel values".

## Status (2026-12-14)

- All of the cat is furred by fur.js. The latest work (2026-12-13) checked and mended the fur
  through every change of position, and added `tools/furcheck`.
- `make-parts.js` now reads Playwright from `tools/furcheck` (before, the edit server's remakes
  failed).
