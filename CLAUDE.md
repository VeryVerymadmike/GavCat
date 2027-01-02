# Gav (Kitten-lives-on-wallpaper, before: GavCat)

Gav is an animated cat drawn in SVG and moved by JavaScript, all in one page. It runs in a browser,
as an iPhone / iPad app, and as the Mac desktop wallpaper. Its fur is drawn by a separate WebGL2
module, rim-fur.js.

This file is kept short (under 200 lines). Put new detail in the matching doc linked below and
leave a line here only if every session needs it.

## Docs

- [README.md](README.md): the files, the edit server, the Xcode app, how the Mac wallpaper works.
- [fur/rim-fur.js](fur/rim-fur.js): its header says how the fur works, and `RIM_DEFAULTS` describes every
  setting. Read both before working on the fur.
- `git log`: the commit messages hold the design history and the reasons behind it. Search them
  (`git log --grep=…`) before changing something that looks odd, because it often fixed a bug.

## Files

| Path | What it is |
|---|---|
| `cat-stretch.html` | **The source**: cat, rig, moves, editing panel (~9.3k lines). |
| `index.html` | Made by `./build.sh` for GitHub Pages and the app. Not by hand. |
| `build.sh` | Rebuilds index.html from cat-stretch.html, with the Puppet's solver, positions and animations put in for the app's offline copy (run it after a change in `puppet/` too). |
| `fur/rim-fur.js` | The fur module (WebGL2, no dependencies): live hairs on the outlines, a fixed fur texture inside, the head's picture. |
| `fur/settings.json` | The fur's values per coat (`rimSiamese`, `rimBlack`), the inner ears' gradients. Written by the fur page. |
| `fur/index.html` | The fur page: Gav in an iframe (`../?wallpaper&furpage`) + sliders. |
| `fur/ear-glow.js` | The inner ears' radial gradients (`earGlowL`, `earGlowR`). |
| `puppet/puppet.js`, `puppet/index.html` | The puppet: a solver for the legs (gravity, floor, muscles, limits; the spine a pillar) and its page, a stick figure with sliders (the top bar's Controller). |
| `puppet/maker.js` | Makes the Puppet's animations for his own bones and positions (walk and run from the video cat's; `makeMoves`), his sleeping position, his roll onto his back from the old Gav's (`ROLL`), and puts positions made for other leg lengths back on the floor (`grounded`). |
| `sounds/index.html`, `sounds/clips/` | The sounds page: the mews, to hear and to choose the one Gav makes when he is picked up (kept in the browser, `gav-sounds`; with none chosen, as on the wallpaper, he is silent). |
| `tools/cutsounds.js` | Cuts the single mews out of the recordings in ~/Soundz, cleaned and faded, into `sounds/clips/` (`node tools/cutsounds.js`). |
| `tools/edit_server.py` | Serves the project on 8766 and saves panel changes into the source. |
| `tools/bake_in.py` | Writes a settings object into cat-stretch.html as its defaults. |
| `tools/furcheck/` | Node checks that the fur follows Gav through every change of position. |
| `tools/*.py` | Older Python Playwright scripts (smoke, gait, jump, frame strips). |
| `GavApp/GavApp.swift`, `GavCat.xcodeproj` | The app: a WKWebView around index.html (Xcode 16+). |
| `reference/` | Reference pictures (kept locally, git ignores them: they are other people's), used by the page's "Picture behind" and the Eyes grid. |
| `reference/jump/`, `tools/jumpmap/` | The jumps' photo frames, the skeleton read off them (`map.json`) and the scripts that fit the jump poses to it. |

## Architecture in brief

- **cat-stretch.html** is one `<script>`. Its main tables are `POSES` (each pose's body, skeleton
  masses, head, tail and the four legs `bf ff bn fn`), `MOVES`, `LINKS`, `GAITS`,
  `TRANSITIONS` (the in-between states each move plays through), `GROUP_OF` (each pose's shape group: Leap, Scared and Run have their own), `DAY` / `ACTS` (the daily
  routine), and `DEFAULTS` / `SHAPE_PRESET` (the tuned values).
- **Skeleton:** each leg has points 1–4 (back legs a toe 5). The spine is one Bézier line
  head → withers → middle → tail point → tail tip, and the tail is its last curve. The legs
  hang on it by their line 1 → 2 (no shoulder or hip shape); the body is drawn round two circles, the
  chest's (by default the closer front leg's circle at 2, `chestOnLeg`) and the back's. There are two coats, Siamese and
  black.
- **Footing** (`footing`, `footRange`): a move is tried out in advance so the hind paws hold their spot (the cat's x moves
  instead) and other paws step rather than slide. Positions and frames keep their numbers; a frame held to be edited is
  shown without it (`plan.raw`). `evalPlan` is the plan with it, `evalRaw` without.
- **Limits on every pose:** a front leg's elbow never passes `ELBOW_MAX` (`elbows`), and the tail keeps standing's length
  within `TAIL_GIVE` (`tailRef`, `tailPointsFit`): dragging its tip bends it, not stretches it.
  Dragging a leg's point past standing's length + `LEG_GIVE` brings the shoulder or hip along (`legLimits`, editing only).
- **Fur:** the drawing is the cat. Each frame rim-fur.js takes its parts' outlines as drawn and grows
  hairs on them, on one WebGL canvas over the SVG (WebKit paints no WebGL canvas inside one). Each hair
  stays at the same spot of its part (`follow()`). Inside, a fur texture lies on the drawing, bent by the
  same spots the edge's hairs go by so both move as one (`skins()`); turning round, it goes with the turn (`p.turned`). The
  head is one picture, painted in the same hairs when its drawing changes (`headColours`, `paintHead`).
  `RIM_FUR` and `HEAD_FUR` in cat-stretch.html hold the state.
- **The Puppet cat** (`PUP`, `pupStep` in cat-stretch.html): the main cat since 2027-01-01 and the one the page opens with and the one on the wallpaper, the phone, the Fur page and the Test page. Siamese and Black are only his colors (`S.coat`); Gav's old rig is kept for reference ("Old Gav (reference)" in the picker, `pupAway`, for that tab; `?cat=old`). Gav's body, tail and fur on the puppet's
  skeleton, picked up anywhere and dropped; his dots (Edit with dots, always under Animation) change his position. Under Animation dots are picked by a click, Shift-click or a band (`PUP.sel`), dragged together, or put as in the frame before or after (`pupSame`, the solver's `place`). His positions (`PUP_POSES`) are in `puppet/poses.json`, his animations (`PUP.moves`, frames with a time each) in `puppet/moves.json`, both edited under Cat / Animation with him picked and saved through `/puppet/__save`; the solver plays them (`P.play`). The ones in `PUP_MADE` are made in the page by `puppet/maker.js` when missing (`pupRemake`; Make again, Make all again); walk, run and wash have a part that repeats (`loop`, frames' `part`: in, loop, out). His Controller sliders are in the browser (`gav-puppet`) and kept with Stand as `cfg`; nothing of him is in `S`, so nothing is baked.
  He looks one way (`PUP.dir`) and turns round (`PUP.spin`); at rest he paws at the cursor and on his back he plays with it, by the old Gav's `testPaw` and `bellyPlay` (`pupToys`); `pupWay` finds the animations from one position to another, `PUP.plan` is what he does next (`pupTick`, `pupDo`), a button's (`pupAsk`) or, left alone (Lives by himself), Gav's own daily routine or random moves done his way (`pupPlan`). Facing you (`PUP.front`, how far round `PUP.fw`; `pupFront`) he goes over into the old Gav's `POSES.sitFront` with his own build, so that shape is edited with the old Gav picked. Positions of the user's own (`my…` in `poses.json`, with a `label`, and `alone`: he does it by himself) are added and deleted under Animation (`pupOwnAdd`, `pupOwnGone`), with the ways there and back (`pupMake`). His widths and build are his own (`pupBuild`, kept with Stand in `poses.json` as `build`, copied once from the Siamese's Stand), changed by the dashed circles on him (`PUP_RINGS`); only the face is shared.
- **Main poses** (`mainPose`, `setMainPose`): Stand, Sit, Sit facing … held in the Animation tab to be edited with no frames. An animation's start and finish are these positions, shown there but locked (`endOf`).
- **Without the module** (the app's bundled page, no WebGL2) the SVG draws its own edge hairs
  (`buildFur`, `drawEdgeFur`). Keep them.
- **Saving:** the panel POSTs its settings to `edit_server.py`. `bake_in.py` writes them into
  cat-stretch.html and `build.sh` remakes index.html. The fur page POSTs to `/fur/__save`, which
  writes `fur/settings.json`. Its changes reach any open cat page over BroadcastChannel `gav-fur`.
  `bake_in.py` stamps `DEFAULTS.bakedAt`: a browser's saved settings older than that are set aside (`cat-stretch-v2-old`), so a push shows.
- **For scripts:** `window.catDebug` (`pose(name)`, `settings`, `shown`, `setDay`, `furMap`,
  …). Settings are kept in localStorage `cat-stretch-v2` and the panel's UI state in
  `cat-stretch-ui`.
- **URL options:** `?wallpaper` (see-through, no controls, always playing), `?furpage` (inside the
  fur page), `?hour=` / `?dayspeed=` (set the routine's clock), `?cat=` (`siamese` / `black`: the
  Puppet's color on the wallpaper and the phone; `old`: Gav's old rig, which the furcheck scripts test).

## Commands

```sh
python3 tools/edit_server.py           # edit: open http://127.0.0.1:8766/, panel changes are saved
./build.sh                             # after editing cat-stretch.html by hand
cd tools/furcheck && npm install       # once after a clone (Playwright for the checks)
python3 -m http.server 8765 --bind 127.0.0.1   # plain server for checks and test scripts
cd tools/furcheck && node slide.js [name]      # also border.js, pixels.js, perf.js, sheet.js (see common.js)
cd tools/furcheck && node poses.js             # every pose against the limits below: run before a push
cd tools/furcheck && node stands.js            # walking and running set off from and stop in Stand cleanly, with Stand changed too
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
- **The fur page's cat (`furpage`) never saves.**
- **The fur loads only over http(s).** On `file://` `RIM_FUR.on` is false. The app bundles only
  index.html.
- **The Mac wallpaper loads the GitHub Pages site,** `…/Kitten-lives-on-wallpaper/?wallpaper`, so it follows `main`.
  It checks for a new version every half hour and after wake. A push to `main` reaches the
  installed wallpaper.
- **rim-fur.js:** tune the look with the settings (`fur/settings.json`, the fur page) rather than by
  editing the module, unless asked. The page passes every setting through, so a new one needs only
  `RIM_DEFAULTS` and, to be tuned, a slider in `fur/index.html`.
- **The older `tools/*.py` scripts** load pages from 8765 by name. `cruise.py`, `jfull.py` and
  `run2.py` always open `new.html`, and `cruisea.py` / `cruisec.py` open it by default. The repo
  has no `new.html`, so copy a page under that name or pass another one.
- **Commits:** the history describes each change in plain words: what now happens, and the bug it
  fixes, in brackets. When panel values changed along with it, it ends
  with "latest panel values".

## Status (2026-12-15)

- All of the cat is furred by rim-fur.js, in both coats. The older engine (fur.js: a picture of each
  part bent along spines, with `gav-parts.js` and `make-parts.js`) is gone. It is in git before this
  change, if ever needed.
