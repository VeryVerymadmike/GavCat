# Jumps from photographs

The close and the far jump follow two photo sequences (the user, 2026-12-22): a cat leaping a wall (close, frames 2–16) and a
cat's long leap (far, frames 1–7). Everything about them is in `reference/jump/`:

- `close-NN.png`, `far-N.png`: the frames, cut out of the photos.
- `map.json`: the skeleton read off each frame, in that frame's pixels (head, spine point W, middle M, tail point T, tail middle
  Tm and tip E; each leg's four points).
- `mapping-close.jpg`, `mapping-far.jpg`: those points drawn on the frames.
- `compare-close.jpg`, `compare-far.jpg`: each frame beside Gav held in its pose, with his own skeleton.

In cat-stretch.html each frame is a pose (`PHOTO_POSE`), and `PHOTO_JUMP` plays them in the photos' timing (`photoLeap`).
A pose's points are its changes in `S.states`, fitted to its frame. After changing `map.json`, fit them again:

```sh
python3 -m http.server 8765 --bind 127.0.0.1                 # from the repo root (plain server: nothing is saved)
cd tools/jumpmap
CAT_URL='http://127.0.0.1:8765/cat-stretch.html?wallpaper' node fit.js ../../reference/jump/map.json /tmp/fit.json
python3 putstates.py ../../cat-stretch.html /tmp/fit.json     # writes the fitted states into DEFAULTS.states
cd ../.. && ./build.sh
```

The fit keeps Gav's own bone lengths and proportions: from the photo it takes the back line, the direction of every bone, the
head's and the tail's. On the floor the lowest paw stands on it; in the air the body stays where the pose has it.

Pictures: `python3 overlay.py <map.json> <frame.png> <out.png> close|far <frame> <scale>` draws a frame's skeleton;
`node comp.js <dir>` (with CAT_URL as above) photographs each pose with its skeleton's points, and
`python3 compose.py <dir> <dir of overlays> <out.png> <title> pose:overlay,…` lays them side by side.

# Walking and running from photographs

The walk and the run follow Muybridge's cat walking into a run (`reference/walk-run/photos.jpg`: walking 1–6, speeding up
7–12, a light run 13–24). `reference/walk-run/map.json` is the skeleton read off each photo, numbered as Gav's skeleton is (the
user's marks on photo 1, 2026-12-22): front legs 1 withers, 2 shoulder, 3 elbow, 4 wrist, 5 paw tip; back legs 1 hip (high, by
the spine), 2 knee (forward), 3 hock, 4 ball of the foot, 5 toe. `mapping.jpg` shows each photo with it beside Gav at the same
moment of "Walk, run".

To set the map by hand, open `http://127.0.0.1:8766/reference/mapper.html` from the edit server (it also maps the jumps' photos, into `reference/jump/map-gav.json` in the same numbering; `reference/jump/map.json` is the first reading, which `fit.js` reads): drag any point, click
a leg to say whether it is the near or the far one, and every change is saved into `map.json` (front near red, front far a paler red,
back near blue, back far a paler blue, as in `mapping.jpg`). Then fit again, as below.

The walk's four key moments (`WALK_KEYS`, one as each paw lands) and the run's seven (`RUN_KEYS`, `RUN_ENDS`) are fitted to
photos the same way as the jumps (`fitwr.js`, its `PICK` says which photo each takes and whether its legs are swapped). The
fitted values are written into `DEFAULTS.states` and into `WALKRUN_FIT`, which a browser that saved its own takes once:

```sh
python3 -m http.server 8765 --bind 127.0.0.1                 # from the repo root
cd tools/jumpmap && node fitwr.js ../../reference/walk-run/map.json /tmp/fitwr.json
python3 putstates.py ../../cat-stretch.html /tmp/fitwr.json   # and update WALKRUN_FIT to match, then ./build.sh
```

Pictures: `node view-walkrun.js 1,2,3 out.png ../../reference/walk-run/map.json 3` draws photos with their skeleton;
`node sheet-walkrun.js ../../reference/walk-run/map.json out.png` makes the sheet in `mapping.jpg`. `remap-walkrun.py` turned
the earlier four-point map (each leg's 1 too low, no paw and toe) into this one.

## The jumps from the hand-set map (map-gav.json)

`reference/mapper.html` has three jump sets beside Walk, run: Close jump, Far jump and Scared jump (`reference/jump/scare-N.png`,
cut from `scarejump.png` and turned to face right; photo 1 is the top of the picture, the cat on its back). With the plain server on 8765:

```sh
GAV_LEGS=1 CAT_URL='http://127.0.0.1:8765/cat-stretch.html?wallpaper' node fitjump.js ../../reference/jump/map-gav.json /tmp/fit.json [close|far|scare|all]
python3 putstates.py ../../cat-stretch.html /tmp/fit.json      # then JUMP_FIT in cat-stretch.html (a saved browser takes it once), ./build.sh
node sheet-jump.js ../../reference/jump/map-gav.json close|far|scare out.png   # each photo beside Gav's frame (reference/jump/compare-*.jpg)
```

The fits (this one and fitwr.js) give each leg the photo's bone proportions and its length where that is longer than Gav's
(fnLen …, never shorter than standing or the pose's own), keep Gav's paws, and fit the spine's handles; the jump fit lets the
photo's middle of the tail only lean a soft curve. Scared frames on the back (flip in PHOTO_POSE) are fitted upside down; the jump
turns the whole drawing half round there (SCARE.roll).

GAV_LEGS=1 (2026-12-27) keeps Gav's own bones, only their directions the photo's, and moves each paw too: every leg is now held to
standing's bones and worked out from its top to its paw (solveLegs), so without it the fit can't reach and pushes the points ever further.
The scared jump's frames are now the silhouettes in `scarejump-silhouettes.png` (points read off by eye); `scarejump.png` was the earlier series.
