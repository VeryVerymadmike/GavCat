# Kitten lives on wallpaper

Gav is a small Siamese cat, drawn in SVG and animated in JavaScript. He stands, sits, stretches, walks, runs, jumps, licks his paw and naps.

![Gav standing, sitting and facing you](docs/gav.png)

**[Meet Gav live](https://veryverymadmike.github.io/Kitten-lives-on-wallpaper/?phone)**: tap a move and he does it.

- **Every move connects to every other.** He goes from any position straight into the next one.
- **Fur in WebGL2.** Live hairs along his outline, written without libraries.
- **An editing panel.** Poses, timing, eyes and tongue are [tuned by hand in the browser](https://veryverymadmike.github.io/Kitten-lives-on-wallpaper/).
- **One page, many places.** The web, an iPhone and iPad app, and a live Mac wallpaper where he reacts to the cursor.

Designed by [Michael Livshiz](https://www.michael-livshiz.com/), built with Claude Code.

## Files

- `cat-stretch.html` — source. Open in Safari/any browser.
- `index.html` — GitHub Pages copy. Rebuild: `./build.sh`
- Tuning: `python3 tools/edit_server.py`, open `http://127.0.0.1:8766/` and use the panel. Every change is written into `cat-stretch.html` and `index.html` (the panel shows **Saved**), so it shows up in git and in the app.
- `fur/` — his fur: `rim-fur.js` (drawn over the cat, on web pages only), its values `settings.json`, and the fur page (**Fur** in the cat page's top right corner). One set of values a coat; saved as you change them.
- `tools/` — Python Playwright test scripts (smoke, gait/jump checks, `bake_in.py`). They expect the page served at `http://127.0.0.1:8765/`. `tools/furcheck/` — Node checks of the fur.

## App (iPhone, iPad, Mac)

`GavCat.xcodeproj` wraps `index.html` in a WKWebView (Xcode 16+).

1. Open `GavCat.xcodeproj`.
2. Target Gav → Signing & Capabilities → pick your Team.
3. Pick a destination (My Mac or an iPhone) → Run.

After editing `cat-stretch.html`, run `./build.sh` so the app gets the new `index.html`.

On the Mac, Gav is the desktop wallpaper: a see-through window behind the desktop icons that clicks pass through, with a
cat in the menu bar (Reload, Quit). It loads the GitHub Pages site
(`https://veryverymadmike.github.io/Kitten-lives-on-wallpaper/?wallpaper`, so it follows `main`: it checks for a new version every half
hour and after the Mac wakes, or Reload after a push) and falls back to the bundled `index.html` when offline. It reads
the cursor itself and passes it to the page while it is over the bare desktop, so the cat reacts to the mouse without
Plash's Browsing Mode; clicks on the bare desktop go to the page too (click the sleeping cat to wake it). The wallpaper never shows the controls: edit in a browser (`tools/edit_server.py`) and push.
