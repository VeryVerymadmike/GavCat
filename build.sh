#!/bin/sh
# index.html = cat-stretch.html wrapped for GitHub Pages. The Puppet's solver, positions and animations are put in with it, for the app's own copy of the
# page, which has no files beside it (on a site the page takes them from puppet/)
cd "$(dirname "$0")" && {
  printf '<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
  printf '<script>\nif (!location.protocol.startsWith("http")){\nwindow.PUP_MOD = (() => {\n'
  sed 's/^export //' puppet/puppet.js
  printf '\nreturn { %s };\n})();\nwindow.PUP_DATA = { poses: ' "$(sed -nE 's/^export (const|let|function|class) ([A-Za-z0-9_]+).*/\2/p' puppet/puppet.js | paste -sd, -)"
  cat puppet/poses.json; printf ', moves: '; cat puppet/moves.json; printf ' };\n}\n</script>\n'
  cat cat-stretch.html; printf '\n</html>\n'; } > index.html
