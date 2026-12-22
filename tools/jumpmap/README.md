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
