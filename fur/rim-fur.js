// rim-fur.js — Gav's fur: grown on his drawing's outlines as they are drawn now (WebGL2, no dependencies).
//
// The drawing is the cat. Each frame its parts' outlines, as the SVG has them, get a fringe of hairs. Every hair keeps its share of the
// way round its part's outline (fixed once, with its length, colour and lean; follow() keeps that share at the same spot of the part as
// it moves), so it is carried along and never crawls, and the fur is on the drawn border in every frame, whatever the drawing does.
// Inside, the drawing shows, with a fur texture over it (one tile, drawn once), bent by the same spots the edge's hairs go by, so the two move as one (skins). The head
// is one picture, painted in the same hairs when its drawing changes: headColours() (its colours, softened), then paintHead().
// (It took the place of fur.js, 2026-12-15, which bent a picture of each part along spines: its shape was not the drawing's when he moved.)
//
// Which hairs show where parts lie over each other: each part is filled, at its layer (z), into a picture of the topmost layer at every
// spot (half the canvas's size). A hair is hidden where a layer above its own lies (softly, by how much of the round it looks at is
// covered), and where it lies deep inside its own layer, or inside the layers it melts into (lo…hi: Gav's soft merge, whose parts are one
// shape), so only the outer border of what is drawn as one shape gets fur, and a part drawn over another shows its own border.
//
//   import { createRimFur } from './rim-fur.js';
//   const rim = createRimFur(container, settings);   // a canvas over the container's content, the size of the drawing
//   rim.frame(parts, view);                          // every frame (see frame)
//   rim.set({ len: 6 }); rim.get(); rim.stats(); rim.destroy();

export const RIM_DEFAULTS = {
  len: 6.5,         // hair length (the drawing's units: view.unit says how many pixels one is)
  per: 7,           // hairs for each unit of outline
  out: 0.55,        // how much a hair points straight out of the outline…
  lean: 1.0,        // …against how much it lies along the fur's flow (the part's flow, its share along the outline)
  width: 0.42,      // half a hair's width at its root (units)
  inset: 0.32,      // how far inside the outline a root starts (share of its length)
  reach: 1,         // the live hairs' mask: all there at the outline, gone this share of the way from it to the part's own middle (1: in the middle itself, at most
                    // DEEP units in), where the fur inside is all there is
  variation: 0.16,  // light and dark strands
  rim: 0.2,         // hairs on top lighter (toward white)
  shade: 0.1,       // hairs underneath darker
  streak: 0.35,     // dark fur: how much lighter its light strands are (0: one solid dark), by their own strength where Strand variation is low (STREAK)
  sheen: '#57453a', // dark fur: what its light strands gain at their lightest (a brown; a black coat's is grey)
  melt: 4.5,        // how far round a spot is looked at to tell it is inside a shape (units; Gav's soft merge blurs by 4.5)
  seed: 7,
  // Gav's own (cat-stretch.html, rimFur): hair length on a part, × len
  lenTail: 0.9, lenLegs: 0.55, lenEars: 0.45, lenHead: 0.9,
  lenCheek: 0.65, lenTop: 0.52, lenChin: 0.18,   // the head's hair on its cheeks, its top and its chin, × lenHead
  lenFace: 0.7,     // the hair inside the face, × the length at the edge there (the body's own is lenIn)
  faceWide: 0.5,    // its hairs' width, × width: a face is close furred, as thick as the body's they stood out of it as spikes
  faceHang: 0.06,   // how much its hair falls down instead of standing out from the middle of the face: for long hair
  darkFront: 4.5, darkBack: 4.5,   // where a leg's dark is full, on its line: 3 the elbow or the hock, 4 the wrist or the ball, 5, 6 the toe (see sockFade in cat-stretch.html)
  legCurve: 0.6,    // how a leg's hair goes from the body's length to lenLegs: 0 evenly, toward 1 most of it at once and then ever less toward the paw, toward −1 the other way round
  legFrom: 0.6,     // where that begins: 0 at the elbow and the hock, 1 at the leg's very top
  lenOver: 0.6,     // the fur over the edge (see u_over): its hairs' length, × len, which is the length of those behind
  lenIn: 0.5,       // the fur inside: its hairs' length, × len (an edge's hair has its root tucked in, so at the same length those inside looked longer)
  fade: 1.45,       // how long the socks and the tail take from pale to dark (× the drawing's)
  maxDpr: 2,        // the canvas's pixels per CSS pixel, at most (the screen's own if fewer): lower draws quicker and softer (the phone page: 1.5)
};

const MS = 256;      // samples round each part's outline
const DEEP = 16;     // the live hairs go no further in than this (units): a body's middle is far from its outline
const BACK = 4.5;    // how far over the outline's inside the hairs behind it still show (units)
const KN = 48;       // points of each outline followed from frame to frame, for the hairs to stay where they grow (follow)
const MAXR = 64;     // parts at most
// the fur inside: the same hairs as the edge's (their length, width, number, strands), drawn once into a picture that repeats every TILE units and
// laid on each part; they lie the way the body's edge hairs do, TILE_DIR degrees round from its line hips → withers (a limb's: along it)
const TILE = 110, TILE_DIR = 145, STRAND = [-1.1, 2.0];   // (STRAND: a strand's light / dark, lowest and range)
const TIP = 0.5;     // each hair darker at its root and lighter at its tip, by this much of Strand variation between them: so hairs lying on one another show
const STREAK = 0.3;   // (dark fur's light strands stand out at least as at this much Strand variation: by that alone, at a low one their slider did nothing)
const H0 = STRAND[0] - TIP / 2, HR = STRAND[1] + TIP;   // (the lowest a spot of a hair comes to, and the range: how the picture inside keeps them)
const RAMP = 64;     // steps of the markings' fade kept
const LIGHT = 8;     // the light from above (rim, shade) fades in from the outline over about twice this (units), on the edge's hairs and the fur inside alike
const JIT = 0.34;    // where a marking starts, each strand goes dark a little sooner or later (band units, either way): a ragged start, strand by strand
const MARK_JIT = 0.13;   // and on a face, whose markings fade over a longer way: by as much as a sock's it looked striped
const ZQ = 4;        // the layer picture holds z × ZQ in a byte: layers 0 … 63, in quarters

/* ---------- SVG path → outlines (absolute and relative M L H V C S Q T A Z) ---------- */
const PATHS = new Map();
export function flattenPath(d) {
  if (PATHS.has(d)) return PATHS.get(d);
  const tok = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [];
  const loops = []; let cur = null, i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, last = '';
  const num = () => +tok[i++], isNum = () => i < tok.length && !/^[a-zA-Z]$/.test(tok[i]);
  const put = (u, v) => { if (!cur) { cur = [[x, y]]; loops.push(cur); } cur.push([u, v]); x = u; y = v; };
  while (i < tok.length) {
    if (/^[a-zA-Z]$/.test(tok[i])) cmd = tok[i++];
    const C = cmd.toUpperCase(), r = cmd !== C, ox = r ? x : 0, oy = r ? y : 0;
    if (C === 'Z') { x = sx; y = sy; cur = null; last = 'Z'; continue; }
    if (!isNum()) { i++; continue; }
    if (C === 'M') { x = num() + ox; y = num() + oy; sx = x; sy = y; cur = [[x, y]]; loops.push(cur); cmd = r ? 'l' : 'L'; last = 'M'; continue; }
    if (C === 'L') put(num() + ox, num() + oy);
    else if (C === 'H') put(num() + ox, y);
    else if (C === 'V') put(x, num() + oy);
    else if (C === 'C' || C === 'S') {
      let x1, y1; if (C === 'C') { x1 = num() + ox; y1 = num() + oy; } else if (last === 'C' || last === 'S') { x1 = 2 * x - px; y1 = 2 * y - py; } else { x1 = x; y1 = y; }
      const x2 = num() + ox, y2 = num() + oy, x3 = num() + ox, y3 = num() + oy, x0 = x, y0 = y;
      for (let k = 1; k <= 8; k++) { const v = k / 8, u = 1 - v, A = u * u * u, B = 3 * u * u * v, D = 3 * u * v * v, E = v * v * v; put(A * x0 + B * x1 + D * x2 + E * x3, A * y0 + B * y1 + D * y2 + E * y3); }
      px = x2; py = y2;
    } else if (C === 'Q' || C === 'T') {
      let x1, y1; if (C === 'Q') { x1 = num() + ox; y1 = num() + oy; } else if (last === 'Q' || last === 'T') { x1 = 2 * x - px; y1 = 2 * y - py; } else { x1 = x; y1 = y; }
      const x2 = num() + ox, y2 = num() + oy, x0 = x, y0 = y;
      for (let k = 1; k <= 6; k++) { const v = k / 6, u = 1 - v; put(u * u * x0 + 2 * u * v * x1 + v * v * x2, u * u * y0 + 2 * u * v * y1 + v * v * y2); }
      px = x1; py = y1;
    } else if (C === 'A') {
      let rx = Math.abs(num()), ry = Math.abs(num()); const phi = num() * Math.PI / 180, fa = num(), fs = num(), x2 = num() + ox, y2 = num() + oy;
      if (!rx || !ry) put(x2, y2);
      else {   // (the SVG spec's endpoint → centre conversion)
        const cp = Math.cos(phi), sp = Math.sin(phi), dx = (x - x2) / 2, dy = (y - y2) / 2, x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy;
        const lam = x1p * x1p / (rx * rx) + y1p * y1p / (ry * ry); if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
        const s = (fa === fs ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p) / (rx * rx * y1p * y1p + ry * ry * x1p * x1p)));
        const cxp = s * rx * y1p / ry, cyp = -s * ry * x1p / rx, cx = cp * cxp - sp * cyp + (x + x2) / 2, cy = sp * cxp + cp * cyp + (y + y2) / 2;
        const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
        const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry); let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
        if (!fs && dt > 0) dt -= 2 * Math.PI; else if (fs && dt < 0) dt += 2 * Math.PI;
        const n = Math.max(2, Math.ceil(Math.abs(dt) / (Math.PI / 12)));
        for (let k = 1; k <= n; k++) { const a = t1 + dt * k / n; put(cx + rx * Math.cos(a) * cp - ry * Math.sin(a) * sp, cy + rx * Math.cos(a) * sp + ry * Math.sin(a) * cp); }
      }
    }
    last = C;
  }
  const out = loops.map(L => { if (L.length > 2) { const a = L[0], b = L[L.length - 1]; if (Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6) L.pop(); } return L; }).filter(L => L.length >= 3);
  if (PATHS.size > 400) PATHS.clear();
  PATHS.set(d, out);
  return out;
}
const ellipseLoop = (cx, cy, rx, ry) => rx > 0 && ry > 0 ? [Array.from({ length: 40 }, (_, k) => [cx + rx * Math.cos(k / 40 * 2 * Math.PI), cy + ry * Math.sin(k / 40 * 2 * Math.PI)])] : [];
// an element's outlines in its own units: a path's, an ellipse's or a circle's
export function outlinesOf(el) {
  const t = el.tagName;
  if (t === 'ellipse') return ellipseLoop(+el.getAttribute('cx') || 0, +el.getAttribute('cy') || 0, +el.getAttribute('rx') || 0, +el.getAttribute('ry') || 0);
  if (t === 'circle') { const r = +el.getAttribute('r') || 0; return ellipseLoop(+el.getAttribute('cx') || 0, +el.getAttribute('cy') || 0, r, r); }
  const d = el.getAttribute('d'); return d ? flattenPath(d) : [];
}

const hexRGB = c => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim()); if (!m) return [0.9, 0.85, 0.8]; const n = parseInt(m[1], 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const seeded = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const BAND = '5.1';   // (how sharply a marking turns from pale to dark: as the drawing's bands, buildBand in cat-stretch.html)

/* ---------- shaders ---------- */
// the layer picture: each part's outlines filled (stencil, so any outline fills as the SVG's nonzero rule does), its z kept where it is the topmost
const VS_MASK = `#version 300 es
layout(location=0) in vec3 a_p; layout(location=1) in vec4 a_uv; uniform vec2 u_size; out float v_d; out vec4 v_uv;   // (x, y, how dark: shade; where on the fur inside's picture: skin)
void main(){ v_d = a_p.z; v_uv = a_uv; gl_Position = vec4(a_p.x / u_size.x * 2.0 - 1.0, 1.0 - a_p.y / u_size.y * 2.0, 0.0, 1.0); }`;
const FS_MASK = `#version 300 es
precision highp float; uniform float u_z, u_row, u_own; in float v_d; in vec4 v_uv; layout(location=0) out vec4 o; layout(location=1) out vec4 o_uv;
void main(){ o_uv = u_own > 0.5 ? v_uv : vec4(-99.0); o = vec4(u_z * ${ZQ.toFixed(1)} / 255.0, u_row / 255.0, v_d, u_own > 1.5 ? 0.0 : u_own); }`;   // (its layer, which part is on top there, and where the part gives its own darkness (shade), that)
// looking round a spot in the layer picture (u_rad: how far, in its pixels): how much of it lies in front of z, and how much counts as
// inside (z's own layer or above, or the layers lo…hi it melts into)
const LOOK = `
uniform highp sampler2D u_zt; uniform highp ivec2 u_zs; uniform highp vec2 u_zk; uniform highp float u_rad;
float zAt(vec2 q){ return texelFetch(u_zt, clamp(ivec2(q), ivec2(0), u_zs - 1), 0).r * ${(255 / ZQ).toFixed(4)}; }`;
const PALE_DOWN = 'vec3(0.50, 0.36, 0.28)';   // (what a pale strand goes toward at its darkest: warm, as the head's; only darker, pale fur went grey)
// one hair, as both the edge and the fur inside draw it: how far along and across it this corner is (pixels), and how solid there
const HAIR_GLSL = `
void strand(float len, float wide, float least, out vec2 p, out float a){
  float bend = a_h1.w; vec2 c = vec2(a_tv.x * len, 0.5 * bend * len * a_tv.x * a_tv.x), tg = normalize(vec2(1.0, bend * a_tv.x));
  float w = wide * a_h1.x * (1.0 - a_tv.x) * (1.0 + 0.6 * a_h2.y);
  a = a_h2.x * smoothstep(0.0, 0.3, a_tv.x) * (1.0 - 0.3 * a_tv.x) * (1.0 - 0.35 * a_h2.y);
  if (w < least) { a *= w / least; w = least; }   // (never thinner than a pixel: fainter instead)
  p = c + vec2(-tg.y, tg.x) * a_tv.y * w;
}`;
// the light from above at a spot (0 … 1 of the canvas, up): 1 on a top edge, -1 on an underside, 0 well inside: how much more of the cat is below it
// than above, on a blurred picture of its shape
// a part's colour where it is this dark (0 pale … 1): the marking's own fade laid over its pale (view.ramp)
const RAMP_GLSL = `
uniform sampler2D u_ramp; vec3 marked(vec3 pale, float d){ vec4 r = textureLod(u_ramp, vec2((d * ${RAMP - 1}.0 + 0.5) / ${RAMP}.0, 0.5), 0.0); return pale * (1.0 - r.a) + r.rgb; }`;
const LIGHT_GLSL = `
uniform sampler2D u_cov; uniform float u_cr; uniform vec2 u_lit;
float lightAt(vec2 uv, float h){   // (h: the strand's own light / dark: the shade underneath reaches further in, and the darker strands take more of it, so it lies in the fur)
  float f[3]; for (int k = 0; k < 3; k++){ float r = u_cr * (1.0 + 1.1 * float(k)); f[k] = textureLod(u_cov, uv - vec2(0.0, r), 0.0).r - textureLod(u_cov, uv + vec2(0.0, r), 0.0).r; }
  return u_lit.x * max(0.0, f[0]) - u_lit.y * 0.8 * (max(0.0, -f[0]) + max(0.0, -f[1]) + max(0.0, -f[2])) * clamp(1.0 - 0.8 * h, 0.3, 1.9); }`;
const VS_HAIR = `#version 300 es
layout(location=0) in vec2 a_tv;   // along the hair (0 root … 1 tip), side (-1 | 1)
layout(location=1) in vec4 a_h0;   // part's row, share of the way round, length ×, lean
layout(location=2) in vec4 a_h1;   // width ×, light / dark, inset ×, bend
layout(location=3) in vec4 a_h2;   // opacity, soft, random, random
uniform highp sampler2D u_geo, u_info;
// the edge has two layers of hairs (the user's idea, 2026-12-15): long ones behind the part, seen only past its outline, and over it, near its edge, shorter
// ones that turn to lie as the fur inside does. As one layer, long ones rooted inside and pointing out, a leg's two sides parted along its middle in a line
uniform highp float u_over, u_back;   // (which of the two, 0 behind, 1 over; BACK in pixels)
uniform vec2 u_size; uniform float u_floor, u_n, u_half;   // (u_half: a part whose end lies in another layer is drawn twice, each in its turn: 1 only the hairs of its own layer, 2 only those of the other, 0 all)
 uniform vec4 u_a, u_b;   // (u_a: out, lean, inset, variation; u_b: reach, lenIn, lenOver, streak)
flat out vec3 v_pale; out vec3 v_c; out vec4 v_z;   // (v_c: how dark there (band units), how light, how solid; v_z: z, lo, hi, how far in from the outline, 0 … 1 where the mask ends)
out float v_side; out float v_soft; out float v_more;   // (v_more: how much lighter still a dark strand is, see STREAK)
${HAIR_GLSL}
${LIGHT_GLSL}
${LOOK}
const vec2 RING[8] = vec2[8](vec2(1.0, 0.0), vec2(0.7071, 0.7071), vec2(0.0, 1.0), vec2(-0.7071, 0.7071), vec2(-1.0, 0.0), vec2(-0.7071, -0.7071), vec2(0.0, -1.0), vec2(0.7071, -0.7071));
float within(float z, float zz, vec4 I){ return z >= zz - 0.1 || (z >= I.y - 0.1 && z <= I.z + 0.1) ? 1.0 : 0.0; }
void hide(){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); v_c = vec3(0.0); v_z = vec4(0.0); v_pale = vec3(0.0); v_side = 0.0; v_soft = 0.0; v_more = 0.0; }
void main(){
  int row = int(a_h0.x + 0.5);
  vec4 I0 = texelFetch(u_info, ivec2(0, row), 0), I1 = texelFetch(u_info, ivec2(1, row), 0), I2 = texelFetch(u_info, ivec2(2, row), 0), I3 = texelFetch(u_info, ivec2(3, row), 0);
  if (I0.w < 0.5) { hide(); return; }
  float f = a_h0.y * ${MS.toFixed(1)}; int j0 = min(int(f), ${MS - 1}), j1 = j0 + 1 == ${MS} ? 0 : j0 + 1; float t = f - float(j0);
  vec4 g0 = texelFetch(u_geo, ivec2(3 * j0, row), 0), g1 = texelFetch(u_geo, ivec2(3 * j1, row), 0);
  vec4 b0 = texelFetch(u_geo, ivec2(3 * j0 + 1, row), 0), b1 = texelFetch(u_geo, ivec2(3 * j1 + 1, row), 0);
  if (b0.w < -0.5 || floor(b0.w) != floor(b1.w)) { hide(); return; }   // (between two outlines of the part, or one too small)
  vec2 root = mix(g0.xy, g1.xy, t), nl = mix(g0.zw, g1.zw, t), n = normalize(nl + vec2(1e-6, 0.0)), T = vec2(-n.y, n.x);   // (its length: how long the hair is there, lenAt)
  vec2 fl = mix(vec2(cos(b0.z), sin(b0.z)), vec2(cos(b1.z), sin(b1.z)), t);
  float dark = mix(b0.x, b1.x, t), top = mix(b0.y, b1.y, t);
  // out of the outline, more where the flow points out of it, and lying along it as far as the flow runs along it (never inward)
  vec2 dir = normalize(n * (u_a.x * mix(1.0, 0.45, u_over) + max(dot(fl, n), 0.0)) + T * (dot(fl, T) * u_a.y + a_h0.w)
    + fl * I3.y * 1.2 * smoothstep(0.1, -0.4, dot(fl, n)));   // (a leg's: hanging down it also on the side that looks up, where they stood straight out sideways)
  if (u_half > 0.5 && (top > 0.5) != (u_half > 1.5)) { hide(); return; }
  // none from an outline that lies inside the cat (a joint: the same fur goes on past it), told by what is round that spot of it
  float zz = mix(I0.x, I3.x, top), joint; { vec2 c = vec2(root.x, u_size.y - root.y) * u_zk; float in8 = 0.0;
    for (int k = 0; k < 8; k++) { float z = zAt(c + u_rad * RING[k]); in8 += mix(within(z, zz, I0), z >= zz - 0.1 ? 1.0 : 0.0, smoothstep(-0.7, 0.2, dark)); }   // (a dark sock over the pale body is no joint: it keeps its hairs)
    joint = smoothstep(0.68, 0.95, in8 / 8.0); if (joint > 0.995) { hide(); return; } }
  // (s: how far in it is rooted, 0 at the outline … 1 where they end: shorter that way, and lying the way the fur inside does)
  float mid = max(mix(texelFetch(u_geo, ivec2(3 * j0 + 2, row), 0).x, texelFetch(u_geo, ivec2(3 * j1 + 2, row), 0).x, t), 1.0), deep = u_over > 0.5 ? max(u_b.x, 0.05) * mid : min(u_back, mid);   // (to the part's middle there, and where the mask ends)
  float len = I1.w * a_h0.z * length(nl) * mix(1.0, u_b.z, u_over), bend = a_h1.w, s = u_over * pow(a_h2.w, 1.3) * min(I0.w - 1.0, 1.0);
  vec2 r = root - n * min(len * u_a.z * a_h1.z + deep * s, 0.95 * mid);
  { vec2 tw = texelFetch(u_info, ivec2(5, row), 0).xy; if (dot(tw, tw) == 0.0) tw = texelFetch(u_info, ivec2(7, row), 0).yz; if (dot(tw, tw) == 0.0) tw = fl; if (s > 0.0) dir = normalize(mix(dir, normalize(tw), 0.95 * smoothstep(0.0, 0.55, s)) + vec2(1e-5, 0.0)); }   // (as long all the way in, only fainter: shortened there to those inside, its length slider hardly showed)
  if (r.y > u_floor) { hide(); return; }
  { float dy = max(dir.y + 0.5 * bend * dir.x, 0.5 * dir.y) * len, fl0 = u_floor - a_h2.z * 0.3 * len;   // (the floor: shorter, its tip on it; a little above, by hair, so the edge is ragged)
    if (dy > 1e-4 && r.y + dy > fl0) len *= clamp((fl0 - r.y) / dy, 0.0, 1.0); }
  vec2 p; float a; strand(len, I2.w, 0.5, p, a);
  if (len < 0.5) a = 0.0;
  a *= (1.0 - mix(fract(b0.w), fract(b1.w), t) / 0.9) * clamp((u_n - float(gl_InstanceID)) / (0.15 * u_n + 1.0), 0.0, 1.0);   // (hideAt; the last of the hairs, see nOf)
  vec2 q = r + vec2(dir.x * p.x - dir.y * p.y, dir.y * p.x + dir.x * p.y);
  a *= 1.0 - joint;
  gl_Position = vec4(q.x / u_size.x * 2.0 - 1.0, 1.0 - q.y / u_size.y * 2.0, 0.0, 1.0);
  // (a marking's darkness where the hair lies, as the drawing has it there: by its root, pale hairs from above a sock hung down over the next leg's dark one)
  vec4 I5 = texelFetch(u_info, ivec2(4, row), 0); if (texelFetch(u_info, ivec2(6, row), 0).z > 0.5) dark = dot(I5.xyz, vec3(mix(r, q, 0.5 + 0.4 * u_over), 1.0));   // (half by its root: one colour along it, more or less)
  dark += (fract(a_h2.z * 7.31 + a_h2.w * 3.7) * 2.0 - 1.0) * ${JIT.toFixed(2)} * (1.0 - smoothstep(1.2, 2.0, abs(dark)));
  v_pale = I1.rgb;
  v_c = vec3(dark, 1.0 + lightAt(vec2(r.x / u_size.x, 1.0 - r.y / u_size.y), a_h1.y) + u_a.w * (a_h1.y + ${TIP.toFixed(2)} * (a_tv.x - 0.5)), a);   // (lit from above, strands lighter and darker)
  v_more = max(0.0, ${STREAK.toFixed(2)} - u_a.w) * (a_h1.y + ${TIP.toFixed(2)} * (a_tv.x - 0.5));
  v_z = vec4(zz, I0.y, I0.z, I0.w > 1.5 ? dot(root - q, n) / deep : 0.0); v_side = a_tv.y; v_soft = a_h2.y;
}`;
const FS_HAIR = `#version 300 es
precision highp float;
flat in vec3 v_pale; in vec3 v_c; in vec4 v_z; in float v_side; in float v_soft; in float v_more; out vec4 o;
uniform vec4 u_b; uniform vec3 u_sheen; uniform highp float u_over; uniform highp sampler2D u_mx;
${LOOK}
${RAMP_GLSL}
void main(){
  float g = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
  // (anything in front near here? the highest layer round each spot is kept, see pMax: mostly there is none, and nothing more to look up)
  // (the mask: whole at the outline, nothing from the part's middle on, so hairs of one side never lie over the other's)
  float vis = 1.0 - smoothstep(u_over > 0.5 ? 0.0 : 0.4, 1.0, v_z.w); if (vis < 0.003) discard;
  if (texelFetch(u_mx, ivec2(gl_FragCoord.xy * u_zk) / 4, 0).r * ${(255 / ZQ).toFixed(4)} > v_z.x + 0.1){
  // (looked at from a slightly different spot at each pixel: the picture is half as fine, and its steps showed)
  vec2 c = gl_FragCoord.xy * u_zk + 1.2 * (vec2(g, fract(g * 57.0)) - 0.5); float front = 0.0;
  for (int k = 0; k < 9; k++){
    vec2 w = k == 0 ? vec2(0.0) : vec2(cos(float(k) * 0.7853982), sin(float(k) * 0.7853982));
    float z = zAt(c + 0.35 * u_rad * w);   // (close by only: looked for further out, a far leg's hairs stopped short of the near one and left a slit of wall between them)
    front += step(v_z.x + 0.1, z);
  }
  vis *= 1.0 - smoothstep(0.12, 0.5, front / 9.0); if (vis < 0.003) discard; }
  // its colour at each pixel (pale → the brown between → dark, as the drawing's markings: worked out only at a hair's few corners, one lying over a
  // sock's top went from pale to dark through grey). Pale fur lightens toward white and darkens warm; dark fur lightens only to a lighter brown
  float d = 1.0 / (1.0 + exp(clamp(-${BAND} * v_c.x, -30.0, 30.0))), l = v_c.y, up = clamp(l - 1.0, 0.0, 1.0);
  vec3 col = marked(v_pale, d); float w = smoothstep(0.1, 0.5, dot(col, vec3(0.3, 0.59, 0.11)));
  vec3 sh = u_sheen * u_b.w * clamp(l - 1.0 + v_more, 0.0, 1.0);
  col = l < 1.0 ? mix(col * l + sh, mix(col, ${PALE_DOWN}, 1.0 - l), w) : mix(col + sh, mix(col, vec3(1.0), up), w);
  o = vec4(col, 1.0) * v_c.z * mix(0.9, 1.0 - v_side * v_side, v_soft) * vis;   // (no grain: it stood still on the screen while the hairs went through it)
  if (o.a < 0.003) discard;
}`;
// the fur inside, made once: the hairs lying on one another all over a tile, each one's light / dark kept (the colour is the part's, below)
const VS_BAKE = `#version 300 es
layout(location=0) in vec2 a_tv; layout(location=1) in vec4 a_h0; layout(location=2) in vec4 a_h1; layout(location=3) in vec4 a_h2;   // (a_h0: x, y (units), length ×, its way)
uniform vec2 u_off; uniform vec4 u_t;   // (u_t: pixels a unit, the tile's side in pixels, hair length and width in pixels)
uniform float u_least; out float v_h, v_j, v_a, v_side, v_soft;
${HAIR_GLSL}
void main(){
  vec2 p; float a; strand(u_t.z * a_h0.z, u_t.w, u_least, p, a);
  float c = cos(a_h0.w), s = sin(a_h0.w); vec2 q = (a_h0.xy + u_off) * u_t.x + vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  gl_Position = vec4(q / u_t.y * 2.0 - 1.0, 0.0, 1.0); v_h = (a_h1.y + ${TIP.toFixed(2)} * (a_tv.x - 0.5) - (${H0.toFixed(3)})) / ${HR.toFixed(3)}; v_a = a; v_side = a_tv.y; v_soft = a_h2.y; v_j = 0.75 * a_h2.z + 0.25 * (1.0 - a_tv.x);
}`;
const FS_BAKE = `#version 300 es
precision highp float; in float v_h, v_j, v_a, v_side, v_soft; out vec4 o;
void main(){ float g = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453), a = v_a * mix(0.8 + 0.2 * g, 1.0 - v_side * v_side, v_soft); o = vec4(v_h * a, v_j * a, 0.0, a); }`;
// the head's own fluff over what is behind it: the head is in the drawing, under this canvas, and the neck's fur lay over its cheeks and chin. Its picture
// again, only round its outline and only where fur lies behind it (whiskers stay whole elsewhere)
const VS_HEAD = `#version 300 es
uniform vec2 u_o, u_x, u_y, u_size; out vec2 v_uv;   // (the picture's corner and its two sides, canvas pixels)
void main(){ v_uv = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec2 p = u_o + v_uv.x * u_x + v_uv.y * u_y; gl_Position = vec4(p.x / u_size.x * 2.0 - 1.0, 1.0 - p.y / u_size.y * 2.0, 0.0, 1.0); }`;
const FS_HEAD = `#version 300 es
precision highp float; in vec2 v_uv; uniform sampler2D u_pic, u_cov; uniform vec2 u_size; uniform float u_floor, u_hz; out vec4 o;
${LOOK}
void main(){ if (u_size.y - gl_FragCoord.y > u_floor || zAt(gl_FragCoord.xy * u_zk) > u_hz + 0.1) discard;
  vec2 c = textureLod(u_cov, gl_FragCoord.xy / u_size, 0.0).rg; o = texture(u_pic, v_uv) * (1.0 - smoothstep(0.75, 0.95, c.g)); }`;
// the cat's shape, small and blurred, for the light (u_d: which way, 0: shrunk from the layer picture)
const FS_COV = `#version 300 es
precision highp float; uniform highp sampler2D u_src; uniform vec2 u_d, u_px; uniform float u_sig, u_head; out vec4 o;   // (green: the head's own, row u_head)
void main(){ vec2 uv = gl_FragCoord.xy / u_px; vec2 s = vec2(0.0); float n = 0.0;
  if (u_d == vec2(0.0)) { for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec4 t = textureLod(u_src, uv + (vec2(x, y) - 1.5) / (4.0 * u_px), 0.0); if (t.r > 0.002) s += vec2(1.0, abs(t.g * 255.0 - u_head) < 0.5 ? 1.0 : 0.0); } o = vec4(s / 16.0, 0.0, 1.0); return; }
  for (int k = -8; k <= 8; k++) { float w = exp(-0.5 * float(k * k) / (u_sig * u_sig)); s += w * textureLod(u_src, uv + float(k) * u_d / u_px, 0.0).rg; n += w; }
  o = vec4(s / n, 0.0, 1.0); }`;
// the highest layer round each spot, for the hairs: first of 4 × 4 spots of the layer picture, then as far round as they look (u_k of those)
const FS_MAX = `#version 300 es
precision highp float; uniform highp sampler2D u_src; uniform int u_k; out vec4 o;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy), S = textureSize(u_src, 0) - 1; float m = 0.0;
  if (u_k == 0) { for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) m = max(m, texelFetch(u_src, min(p * 4 + ivec2(x, y), S), 0).r); }
  else for (int y = -u_k; y <= u_k; y++) for (int x = -u_k; x <= u_k; x++) m = max(m, texelFetch(u_src, clamp(p + ivec2(x, y), ivec2(0), S), 0).r);
  o = vec4(m, 0.0, 0.0, 1.0); }`;
// and laid on each part from its own spot, turned with it (u_info), wherever a part is: the drawing under it made lighter and darker by just as
// much as a hair of the edge there would be, so the one runs into the other
const VS_FULL = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }`;
const FS_TILE = `#version 300 es
precision highp float;
uniform sampler2D u_tile; uniform highp sampler2D u_info; uniform float u_h, u_lod, u_streak, u_var; uniform vec3 u_sheen; uniform vec2 u_size; out vec4 o;
${LIGHT_GLSL}
${LOOK}
${RAMP_GLSL}
uniform float u_hz, u_all;   // (u_all 1: in its own colour all over, see view.solid)
uniform highp sampler2D u_uv;
// where a spot of a part that bends lies on the picture (skin; the layer picture's size, so blended between its spots of the same part), or -99
vec4 skin(vec2 c, float row){ c -= 0.5; ivec2 i = ivec2(floor(c)); vec2 f = fract(c); vec4 s = vec4(0.0); float n = 0.0;
  for (int k = 0; k < 4; k++){ ivec2 e = ivec2(k & 1, k >> 1), p = clamp(i + e, ivec2(0), u_zs - 1); vec4 v = texelFetch(u_uv, p, 0); if (v.x < -50.0 || texelFetch(u_zt, p, 0).g != row) continue;
    float w = (e.x == 1 ? f.x : 1.0 - f.x) * (e.y == 1 ? f.y : 1.0 - f.y) + 1e-5; s += w * v; n += w; }
  return n > 0.0 ? s / n : vec4(-99.0); }
vec4 fixedFur(vec4 at, vec3 px, bool solid, vec2 c){   // (c: the spot of the layer picture at is from)
  int row = int(at.g * 255.0 + 0.5);
  vec4 A = texelFetch(u_info, ivec2(4, row), 0), M = texelFetch(u_info, ivec2(5, row), 0), N = texelFetch(u_info, ivec2(6, row), 0);
  if (A.w <= 0.0) return vec4(0.0);
  vec2 w2 = vec2(dot(M.xyz, px), dot(vec3(M.w, N.xy), px)); vec4 w4 = w2.xyxy; float fd = 0.0; if (dot(M.xy, M.xy) == 0.0) { w4 = skin(c, at.g); fd = texelFetch(u_info, ivec2(7, row), 0).x; }
  vec2 T = textureLod(u_tile, w4.xy, u_lod).rg; if (fd > 0.0) { vec2 T2 = textureLod(u_tile, w4.zw, u_lod).rg, mT = textureLod(u_tile, vec2(0.5), 12.0).rg; T = mT + ((T - mT) * (1.0 - fd) + (T2 - mT) * fd) / sqrt(fd * fd + (1.0 - fd) * (1.0 - fd)); } float h = T.r * ${HR.toFixed(3)} + (${H0.toFixed(3)});
  // (the colour it lies on: pale → the brown between → dark, as the hairs')
  float b = at.a > 0.5 ? at.b * 4.0 - 2.0 : dot(A.xyz, px); b += clamp((T.g - 0.5) * 2.2, -1.0, 1.0) * ${JIT.toFixed(2)} * (1.0 - smoothstep(1.2, 2.0, abs(b)));
  float d = 1.0 / (1.0 + exp(clamp(-${BAND} * b, -30.0, 30.0)));
  vec3 col = marked(texelFetch(u_info, ivec2(1, row), 0).rgb, d);
  float l = 1.0 + lightAt(gl_FragCoord.xy / u_size, h) + u_var * h, up = clamp(l - 1.0, 0.0, 1.0), w = smoothstep(0.1, 0.5, dot(col, vec3(0.3, 0.59, 0.11)));
  vec3 sh = u_sheen * u_streak * clamp(l - 1.0 + max(0.0, ${STREAK.toFixed(2)} - u_var) * h, 0.0, 1.0);
  // (solid: a part with a marking, and the legs, in the fur's own colour all over, whatever the drawing under it has)
  if (solid || N.w > 0.5) return vec4(l < 1.0 ? mix(col * l + sh, mix(col, ${PALE_DOWN}, 1.0 - l), w) : mix(col + sh, mix(col, vec3(1.0), up), w), 1.0) * A.w;
  return (l < 1.0 ? vec4(${PALE_DOWN} * (1.0 - l) * w, 1.0 - l) : vec4(mix(sh, vec3(up), w), up * w)) * A.w;
}
bool solidAt(vec4 at){ return texelFetch(u_info, ivec2(6, int(at.g * 255.0 + 0.5)), 0).w > 0.5; }
vec4 partAt(vec2 q){ return texelFetch(u_zt, clamp(ivec2(q), ivec2(0), u_zs - 1), 0); }   // (r 0: none there)
void main(){
  vec2 c = gl_FragCoord.xy * u_zk; vec3 px = vec3(gl_FragCoord.x, u_h - gl_FragCoord.y, 1.0);
  vec4 r0 = partAt(c), r[4];
  if (r0.r < 0.002){   // (a narrow gap, as between two legs at their top: closed with the fur round it, where hairs from each side left a few spots of the wall)
    float n = 0.0; vec4 t = vec4(0.0); for (int k = 0; k < 12; k++){ vec2 cq = c + 1.5 * u_rad * vec2(cos(float(k) * 0.5235988), sin(float(k) * 0.5235988)); vec4 h = partAt(cq); if (h.r > 0.002 && h.r * ${(255 / ZQ).toFixed(4)} < u_hz){ t += fixedFur(h, px, true, cq); n += 1.0; } }
    vec2 cv = textureLod(u_cov, gl_FragCoord.xy / u_size, 0.0).rg; float shut = smoothstep(0.5, 0.62, cv.r - cv.g); if (n < 2.0 || shut <= 0.0) discard; o = t / n * shut;  return;
  }
  float cov = 1.0; bool one = true;
  for (int k = 0; k < 4; k++){ r[k] = partAt(c + 0.6 * u_rad * vec2(cos(float(k) * 1.5707963), sin(float(k) * 1.5707963))); if (r[k].r > 0.002) cov += 1.0; if (r[k].g != r0.g) one = false; }
  o = fixedFur(r0, px, false, c);
  if (solidAt(r0)){   // (a solid part: only ever on itself, thinning out at its edge)
    // (over another part it is whole up to its edge, its own hairs going on from there: thinned there too, what lay under it showed as a pale line along it)
    float own = 1.0; for (int k = 0; k < 4; k++) if (r[k].r > 0.002) own += 1.0;
    o *= smoothstep(0.15, 0.8, own / 5.0); return;
  }
  if (!one){ float n = 1.0; for (int k = 0; k < 4; k++) if (r[k].r > 0.002 && !solidAt(r[k])){ o += r[k].g == r0.g ? fixedFur(r0, px, false, c) : fixedFur(r[k], px, false, c + 0.6 * u_rad * vec2(cos(float(k) * 1.5707963), sin(float(k) * 1.5707963))); n += 1.0; } o /= n; }   // (where two parts meet, one's texture runs into the other's)
  // (solid by the cat's outline: the drawing under it is melted together, and was not there in narrow places; further in it shows through, whiskers and all)
  float near = max(u_all, 1.0 - smoothstep(0.8, 0.95, textureLod(u_cov, gl_FragCoord.xy / u_size, 0.0).r)); if (near > 0.0 && texelFetch(u_info, ivec2(4, int(r0.g * 255.0 + 0.5)), 0).w > 0.0) o = mix(o, fixedFur(r0, px, true, c), near);
  o *= smoothstep(0.35, 1.0, cov / 5.0);
}`;

/* ---------- main ---------- */
export function createRimFur(container, options = {}) {
  const o = { ...RIM_DEFAULTS, ...options };
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;left:0;top:0;width:10px;height:10px;transform-origin:0 0;pointer-events:none;z-index:1';
  container.appendChild(cv);
  const gl = cv.getContext('webgl2', { antialias: true, premultipliedAlpha: true, alpha: true });
  if (!gl) throw new Error('rim-fur.js needs WebGL2');
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const link = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
  const U = (p, ...n) => Object.fromEntries(n.map(k => [k, gl.getUniformLocation(p, 'u_' + k)]));
  const pMask = link(VS_MASK, FS_MASK), pHair = link(VS_HAIR, FS_HAIR), pTile = link(VS_FULL, FS_TILE), pBake = link(VS_BAKE, FS_BAKE), pCov = link(VS_FULL, FS_COV), pMax = link(VS_FULL, FS_MAX), uX = {}, pHead = link(VS_HEAD, FS_HEAD);
  for (const n of ['src', 'k']) uX[n] = gl.getUniformLocation(pMax, 'u_' + n);
  const uM = U(pMask, 'size', 'z', 'row', 'own'), uH = U(pHair, 'over', 'back', 'half', 'mx', 'geo', 'info', 'size', 'floor', 'a', 'b', 'zt', 'zs', 'zk', 'rad', 'rin', 'n', 'cov', 'cr', 'lit', 'ramp', 'sheen'), uT = U(pTile, 'uv', 'all', 'hz', 'tile', 'info', 'h', 'lod', 'zt', 'zs', 'zk', 'rad', 'streak', 'var', 'size', 'cov', 'cr', 'lit', 'ramp', 'sheen'), uB = U(pBake, 'off', 't', 'least'), uC = U(pCov, 'head', 'src', 'd', 'px', 'sig');
  const tex = (unit, fmt, ifmt, type) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  // the outlines, sampled (2 texels a sample: x, y, outward normal; dark, on top, flow's angle, which outline) and each part's values
  const LEN = new Float32Array(MS), GEO = new Float32Array(3 * MS * 4 * MAXR), INFO = new Float32Array(8 * 4 * MAXR);
  const geoT = tex(0), infoT = tex(1);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, geoT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 3 * MS, MAXR, 0, gl.RGBA, gl.FLOAT, null);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, infoT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 8, MAXR, 0, gl.RGBA, gl.FLOAT, null);
  // the layer picture (half the canvas) with a stencil for filling
  // (and beside it where each spot of a part that bends lies on the fur inside's picture: numbers finer than a byte, where the browser can)
  const FL = gl.getExtension('EXT_color_buffer_float') ? [gl.RGBA32F, gl.FLOAT] : gl.getExtension('EXT_color_buffer_half_float') ? [gl.RGBA16F, gl.HALF_FLOAT] : null, uvT = tex(10);
  const zT = tex(2); let zW = 0, zH = 0; const fbo = gl.createFramebuffer(), rb = gl.createRenderbuffer();
  const sizeZ = (w, h) => { if (w === zW && h === zH) return; zW = w; zH = h;
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, zT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    if (FL) { gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, uvT); gl.texImage2D(gl.TEXTURE_2D, 0, FL[0], w, h, 0, gl.RGBA, FL[1], null); }
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, zT, 0);
    if (FL) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, uvT, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); }
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
  // the cat's shape small and blurred (COV pixels of the canvas to one of it), two to blur back and forth
  const COV = 8, covT = [tex(4), tex(5)], covF = [gl.createFramebuffer(), gl.createFramebuffer()]; let cW = 0, cH = 0;
  for (const t of covT) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
  const sizeC = (w, h) => { if (w === cW && h === cH) return; cW = w; cH = h; gl.activeTexture(gl.TEXTURE5);
    covT.forEach((t, i) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, w, h, 0, gl.RG, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, covF[i]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
  const uHd = U(pHead, 'o', 'x', 'y', 'size', 'pic', 'cov', 'floor', 'hz', 'zt', 'zs', 'zk', 'rad'), headT = tex(9); let headOf = null;
  function headOver(h, z, sx, sy, W, H, floor, look) {
    gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, headT);
    if (h.pic !== headOf) { headOf = h.pic; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, h.pic); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
    const at = (x, y) => [sx(h.m.a * x + h.m.c * y + h.m.e), sy(h.m.b * x + h.m.d * y + h.m.f)], O = at(h.x, h.y), X = at(h.x + h.w, h.y), Y = at(h.x, h.y + h.h);
    gl.useProgram(pHead); gl.bindVertexArray(vaoF); look(uHd); gl.uniform1i(uHd.pic, 9); gl.uniform1i(uHd.cov, 4); gl.uniform2f(uHd.size, W, H); gl.uniform1f(uHd.floor, floor); gl.uniform1f(uHd.hz, z);
    gl.uniform2f(uHd.o, ...O); gl.uniform2f(uHd.x, X[0] - O[0], X[1] - O[1]); gl.uniform2f(uHd.y, Y[0] - O[0], Y[1] - O[1]);
    // (only over the fur that is here already, all of it: the page shows the head itself under this canvas. Only where the cat's shape was behind it, the neck's edge hairs lay on a long chin)
    gl.blendFunc(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(pHair); gl.bindVertexArray(vaoH); }
  const maxT = [tex(8), tex(7)], maxF = [gl.createFramebuffer(), gl.createFramebuffer()]; let xW = 0, xH = 0;
  function highest(rad) {   // (rad: in the layer picture's pixels)
    const w = Math.ceil(zW / 4), h = Math.ceil(zH / 4); gl.activeTexture(gl.TEXTURE8);
    if (w !== xW || h !== xH) { xW = w; xH = h; maxT.forEach((t, i) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, maxF[i]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); }); }
    gl.useProgram(pMax); gl.bindVertexArray(vaoF); gl.disable(gl.BLEND); gl.viewport(0, 0, w, h); gl.uniform1i(uX.src, 8);
    [[zT, 0], [maxT[0], Math.ceil((rad + 1.5) / 4)]].forEach(([src, k], i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, maxF[i]); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(uX.k, k); gl.drawArrays(gl.TRIANGLES, 0, 3); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, maxT[1]);
  }
  function coverage(W, H, unit, head) {
    sizeC(Math.max(1, Math.ceil(W / COV)), Math.max(1, Math.ceil(H / COV)));
    gl.useProgram(pCov); gl.bindVertexArray(vaoF); gl.disable(gl.BLEND); gl.viewport(0, 0, cW, cH); gl.uniform2f(uC.px, cW, cH); gl.uniform1f(uC.head, head); gl.uniform1f(uC.sig, Math.max(0.5, LIGHT / 2 * unit / COV)); gl.activeTexture(gl.TEXTURE5); gl.uniform1i(uC.src, 5);
    for (const [src, to, x, y] of [[zT, 0, 0, 0], [covT[0], 1, 1, 0], [covT[1], 0, 0, 1]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, covF[to]); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform2f(uC.d, x, y); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, covT[0]);
  }
  // the markings' fade, from view.ramp (made when it is another one)
  const rampT = tex(6); let rampOf;
  function makeRamp(list) {
    if (list === rampOf) return; rampOf = list; const L = list && list.length > 1 ? list.map(([c, a]) => [...hexRGB(c).map(v => v * a), a]) : [[0, 0, 0, 0], [0, 0, 0, 0]], px = new Uint8Array(RAMP * 4);
    for (let i = 0; i < RAMP; i++) { const f = i / (RAMP - 1) * (L.length - 1), k = Math.min(L.length - 2, Math.floor(f)); for (let j = 0; j < 4; j++) px[i * 4 + j] = Math.round(255 * (L[k][j] + (L[k + 1][j] - L[k][j]) * (f - k))); }
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, rampT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, RAMP, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  // the fur inside, as a tile with no seam: made when a value it goes by changes or the cat's size on screen does, then only laid
  const tileT = gl.createTexture(); let tileOf = '', tileK = 1;
  function makeTile(unit) {   // (unit: canvas pixels a unit)
    const len = o.len * o.lenIn, of = [len, o.per, o.width, o.seed, Math.round(Math.log(unit) * 20)].join(); if (of === tileOf) return; tileOf = of;
    const N = Math.min(2048, Math.max(256, Math.ceil(TILE * unit * 1.5 / 64) * 64)), k = N / TILE, R = seeded(o.seed + 101), n = Math.min(60000, Math.round(TILE * TILE * o.per / (0.72 * len))), H = new Float32Array(n * 12); tileK = k;
    for (let i = 0; i < n; i++) { const h = hair(R), x = R() * TILE, y = R() * TILE, p = 2 * Math.PI / TILE;   // (as many on one another as at the edge; their way in soft waves, the same at either side of the tile)
      const way = (R() - 0.5) * 0.6 + 0.2 * Math.sin(p * (x + 2 * y)) + 0.16 * Math.sin(p * (3 * x - y) + 2);
      H.set([x, y, h[2], way, ...h.slice(4)], i * 12); }
    const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, tplBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, H, gl.STATIC_DRAW); for (const l of [1, 2, 3]) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 48, (l - 1) * 16); }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tileT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const ms = gl.createRenderbuffer(), fa = gl.createFramebuffer(), fb = gl.createFramebuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, ms); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), gl.RGBA8, N, N);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tileT, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fa); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms);
    const none = -H0 / HR; gl.viewport(0, 0, N, N); gl.clearColor(none, 0.5, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(pBake); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform4f(uB.t, k, N, len * k, o.width * k); gl.uniform1f(uB.least, 0.5 * k / unit);
    for (const x of [-TILE, 0, TILE]) for (const y of [-TILE, 0, TILE]) { gl.uniform2f(uB.off, x, y); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, TV, n); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb); gl.blitFramebuffer(0, 0, N, N, 0, 0, N, N, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (const [k2, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k2, v);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindVertexArray(null); gl.deleteVertexArray(vao); gl.deleteBuffer(buf); gl.deleteRenderbuffer(ms); gl.deleteFramebuffer(fa); gl.deleteFramebuffer(fb);
  }
  // the hair: one strip, drawn once per hair (instanced)
  const vaoH = gl.createVertexArray(); gl.bindVertexArray(vaoH);
  const tplBuf = gl.createBuffer(), SEG = 3, TV = 2 * SEG + 1, tv = []; for (let i = 0; i < SEG; i++) tv.push(i / SEG, -1, i / SEG, 1); tv.push(1, 0);   // (its tip one point: most of the time goes into these)
  gl.bindBuffer(gl.ARRAY_BUFFER, tplBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tv), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const hairBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, hairBuf);
  for (const l of [1, 2, 3]) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); }
  const hairsFrom = s => { gl.bindBuffer(gl.ARRAY_BUFFER, hairBuf); [1, 2, 3].forEach((l, k) => gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 48, s * 48 + k * 16)); };
  const vaoM = gl.createVertexArray(); gl.bindVertexArray(vaoM); const maskBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, maskBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
  const vaoF = gl.createVertexArray();
  gl.bindVertexArray(null);

  // each part (by key): its row, and its hairs (made the first time it is seen, from how long its outline is then)
  const PARTS = new Map(); let HAIRS = null, nHairs = 0, dirty = true, side = [0, 0], dpr = 1, lastMs = 0;
  // as many hairs as the outline is long now, the last of them fading in and out (nOf): each next hair falls in the widest gap left by the ones
  // before (the golden ratio), so the first n of them are always spread evenly, and a part that grows only gains hairs between its own
  const nOf = (units, over) => Math.max(0, units) * o.per * (over ? 0.75 + 0.35 * o.reach : 0.6) * 1.08;
  // one hair's own numbers (row and place first): length ×, lean; width ×, light / dark, inset ×, bend; how solid, soft, two more of its own
  function hair(R, at = [0, 0]) {
    const fine = R() < 0.42, r = () => R();
    return [at[0], typeof at[1] === 'function' ? at[1](r()) : at[1], fine ? 0.45 + 0.3 * r() : 0.75 + 0.5 * r(), (r() - 0.5) * 0.5,
      fine ? 0.55 + 0.3 * r() : 0.8 + 0.4 * r(), STRAND[0] + STRAND[1] * r(), 0.5 + r(), (r() - 0.5) * (fine ? 0.8 : 0.4),
      fine ? 0.4 + 0.3 * r() : 0.5 + 0.35 * r(), r() < 0.35 ? 0.85 : 0, r(), r()];
  }
  function makeHairs(row, units, over) {
    const R = seeded(o.seed * 7919 + row * 104729 + (over ? 51713 : 0)), n = Math.max(48, Math.ceil(nOf(units, over) * 1.25)), out = new Float32Array(n * 12);
    for (let k = 0; k < n; k++) out.set(hair(R, [row, v => (k * 0.6180339887498949 + 0.001 * v) % 1]), k * 12);
    return out;
  }
  function rebuildHairs() {
    const list = [...PARTS.values()].filter(P => P.hairs).sort((a, b) => a.row - b.row).flatMap(P => P.sets);
    nHairs = list.reduce((t, P) => t + P.hairs.length / 12, 0); HAIRS = new Float32Array(nHairs * 12);
    let at = 0; for (const P of list) { HAIRS.set(P.hairs, at * 12); P.first = at; at += P.hairs.length / 12; }
    gl.bindBuffer(gl.ARRAY_BUFFER, hairBuf); gl.bufferData(gl.ARRAY_BUFFER, HAIRS, gl.STATIC_DRAW); dirty = false;
  }

  // one part's outlines (canvas pixels) sampled round by length into its row: MS samples shared among its outlines by their lengths
  /* where each sample of an outline is on it: the hairs go by them, so they must stay on the same spots of the cat. By the share of its whole length
     alone every hair slid along it whenever that changed (each breath, a bend), and the fur's edge crawled. The part says where (stations: each of
     the outline's points' share, 0 … 1 rising), else KN spots of it are followed: carried on as the part's frame goes, put on the outline as it is
     now at the nearest place, and drawn back toward even spacing, only a little while it is still. → [segment, how far along it] for each of m samples */
  let at0 = [0, 0, 1];   // (the canvas's corner on the page, and its pixels a page pixel: roots)
  function follow(rec, li, L, m, st, f, keep) {   // (keep: the hairs go with the outline's own points, see steady)
    const n = L.length, at = new Float64Array(2 * m), C = new Float64Array(n + 1); for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n]; C[i + 1] = C[i] + Math.hypot(b[0] - a[0], b[1] - a[1]); }
    const T = C[n] || 1, put = (D, hi, u, q) => { let a = 0, b = n; while (b - a > 1) { const c = (a + b) >> 1; if (D[c] <= u) a = c; else b = c; } const w = (a + 1 < n ? D[a + 1] : hi) - D[a]; at[2 * q] = a; at[2 * q + 1] = w > 1e-9 ? Math.min(1, Math.max(0, (u - D[a]) / w)) : 0; };
    if (st) { for (let q = 0; q < m; q++) { let u = (q + 0.5) / m; if (u < st[0]) u += 1; put(st, st[0] + 1, u, q); } return at; }
    let K = rec.knots[li]; const fresh = () => { let f = 0; for (let q = 0; q < KN; q++) f += K.s[q] - q / KN; f /= KN; for (let q = 0; q < KN; q++) K.s[q] = f + q / KN; };   // (evenly, from where they are)
    const spot = u => { u = (u - Math.floor(u)) * T; let a = 0, b = n; while (b - a > 1) { const c = (a + b) >> 1; if (C[c] <= u) a = c; else b = c; } const w = C[a + 1] - C[a], t = w > 1e-9 ? (u - C[a]) / w : 0, p = L[a], q = L[(a + 1) % n]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, a, t]; };
    if (!K || K.n !== nFrame - 1) { K = rec.knots[li] = { s: new Float64Array(KN), p: new Float64Array(2 * KN), f: null, n: 0 }; for (let q = 0; q < KN; q++) K.s[q] = q / KN; }
    else if (K.n !== nFrame && keep && K.len === n) { let was = -1e9; for (let q = 0; q < KN; q++) { let u = (C[K.seg[q]] + K.t[q] * (C[K.seg[q] + 1] - C[K.seg[q]])) / T; while (u < was - 1e-9) u += 1; K.s[q] = was = u; } }
    else if (K.n !== nFrame) {
      // (the frame's own move since the last time: from its spot, turned with its way)
      let c = 1, s = 0, o0 = [0, 0], o1 = [0, 0]; if (f && K.f) { const a0 = Math.atan2(K.f.to[1] - K.f.at[1], K.f.to[0] - K.f.at[0]), a1 = Math.atan2(f.to[1] - f.at[1], f.to[0] - f.at[0]), l = Math.min(Math.hypot(K.f.to[0] - K.f.at[0], K.f.to[1] - K.f.at[1]), Math.hypot(f.to[0] - f.at[0], f.to[1] - f.at[1])); let d = a1 - a0; d -= 2 * PI * Math.round(d / (2 * PI)); if (l < 5 || Math.abs(d) > 1.2) d = 0; c = Math.cos(d); s = Math.sin(d); o0 = K.f.at; o1 = f.at; }
      const D = new Float64Array(KN), E = new Float64Array(2 * KN); let off = 0, moved = 0;
      for (let q = 0; q < KN; q++) { const x = K.p[2 * q] - o0[0], y = K.p[2 * q + 1] - o0[1], X = o1[0] + c * x - s * y, Y = o1[1] + s * x + c * y; moved += Math.hypot(X - K.p[2 * q], Y - K.p[2 * q + 1]); E[2 * q] = X; E[2 * q + 1] = Y; }
      // (the nearest place on the outline to where a spot was carried, from share u on, over a share w of it → its share; miss: how far off, squared)
      let miss = 0; const nearest = (q, u, w) => { const X = E[2 * q], Y = E[2 * q + 1]; let i = spot(u)[2], best = 1e18, bu = u;
        for (let k = 0, go = 0; k < n && go <= w * T; k++, i = (i + 1) % n) { const a = L[i], b = L[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; if (k) go += Math.sqrt(l2); if (l2 < 1e-12) continue; const t = Math.min(1, Math.max(0, ((X - a[0]) * dx + (Y - a[1]) * dy) / l2)), e = (a[0] + dx * t - X) ** 2 + (a[1] + dy * t - Y) ** 2; if (e < best) { best = e; bu = (C[i] + t * Math.sqrt(l2)) / T; } }
        miss = best; return bu; }, wrap = v => v - Math.round(v);
      const look = () => { off = 0; for (let q = 0; q < KN; q++) { const u = K.s[q] - Math.floor(K.s[q]); D[q] = wrap(nearest(q, K.s[q] - 0.05, 0.1) - u); off += Math.sqrt(miss); } };
      // (an outline may start at another of its corners from one frame to the next, the part hardly moved: every spot's share of it is then another, all by as
      // much. Looked for there, they were far off, and all the hairs swung round the leg at once: first how much, by what most of them say, looking all round)
      const turned = () => { const was = off, A = []; for (let q = 0; q < KN; q += 3) A.push(wrap(nearest(q, K.s[q], 1) - K.s[q])); let by = 0, least = 1e9; for (const a of A) { let t = 0; for (const b of A) t += Math.min(0.1, Math.abs(wrap(b - a))); if (t < least) { least = t; by = a; } }
        for (let q = 0; q < KN; q++) K.s[q] += by; look(); if (off > was) { for (let q = 0; q < KN; q++) K.s[q] -= by; look(); } };
      look(); if (off / KN > 1) turned();
      // (or the part is where it was and only its frame is another: as a turn ends the spine is the other way round, the body is not)
      if (off / KN > 2) { const was = off, E0 = E.slice(), S0 = K.s.slice(); E.set(K.p); look(); if (off / KN > 1) turned(); if (off > 0.6 * was) { E.set(E0); K.s.set(S0); look(); } }
      if (off / KN < 8) {   // (further off: another shape altogether, they keep their shares of it)
        for (let r = 0; r < 2; r++) { let a = D[KN - 1]; const z = D[0]; for (let q = 0; q < KN; q++) { const b = D[q], e = q + 1 < KN ? D[q + 1] : z; D[q] = 0.25 * a + 0.5 * b + 0.25 * e; a = b; } }
        for (let q = 0; q < KN; q++) K.s[q] += D[q];
        const even = k => { let a = K.s[KN - 1] - 1; const z = K.s[0] + 1; for (let q = 0; q < KN; q++) { const b = K.s[q], e = q + 1 < KN ? K.s[q + 1] : z; K.s[q] = b + k * ((a + e) / 2 - b); a = b; } };
        even(0.01 + 0.15 * Math.min(1, moved / KN / 1.5)); for (let r = 0; r < 12; r++) { let g = 1; for (let q = 0; q < KN; q++) g = Math.min(g, (q + 1 < KN ? K.s[q + 1] : K.s[0] + 1) - K.s[q]); if (g > 0.25 / KN) break; even(0.5); if (r === 11 && g < 0.02 / KN) fresh(); } }
    }
    if (K.n !== nFrame) { K.n = nFrame; K.len = n; K.seg ||= new Int32Array(KN); K.t ||= new Float64Array(KN); K.f = f ? { at: [...f.at], to: [...f.to] } : null; for (let q = 0; q < KN; q++) { const p = spot(K.s[q]); K.p[2 * q] = p[0]; K.p[2 * q + 1] = p[1]; K.seg[q] = p[2]; K.t[q] = p[3]; } }
    for (let q = 0; q < m; q++) { const u = (q + 0.5) / m * KN, i = Math.floor(u), a = K.s[i % KN], b = i + 1 < KN ? K.s[i + 1] : K.s[0] + 1; let v = a + (b - a) * (u - i); v -= Math.floor(v); put(C, T, v * T, q); }
    return at;
  }
  function sampleRow(row, loops, aux, flowC, M, darkAt, own, hideAt, lenAt, rec, stations, frameOf, cap, onPage, steady, turning) {   // (darkAt(x, y) in the part's units, own: its outlines there; cap: DEEP, canvas pixels; onPage: from its units to the page, in the settings' units)
    const base = row * 3 * MS * 4, lens = loops.map(L => { let s = 0; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); } return s; });
    const tot = lens.reduce((a, b) => a + b, 0); if (!(tot > 1)) return false;
    // (how many each outline gets: kept until it is far off, as one more for the first moved every hair of the next)
    let cnt = rec.cnt; if (!cnt || cnt.length !== lens.length || lens.some((l, i) => Math.abs(cnt[i] - MS * l / tot) > 12 + 0.7 * cnt[i])) {
      cnt = rec.cnt = lens.map(l => Math.round(MS * l / tot)); const sum = cnt.reduce((a, b) => a + b, 0), big = lens.indexOf(Math.max(...lens)); cnt[big] += MS - sum; rec.mid = []; if (rec.knots.length > lens.length) rec.knots = []; }
    let j = 0;
    loops.forEach((L, li) => {
      const m = cnt[li], A = aux && aux[li], n = L.length; if (m <= 0) return;
      let area = 0; for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
      let sg = area > 0 ? 1 : -1; const j0 = j, ok = m >= 5 && Math.abs(area) > 4;
      // (followed as it is on the screen, always round the same way there: as a turn ends the cat's own units are mirrored, and nothing on the screen moves)
      const back = steady ? (rec.back[li] ??= area < 0) : area < 0, at = onPage, st = stations && stations[li];   // (steady: its points are the same spots of him also mirrored)
      const R = st ? own[li] : own[li].map(at); if (!st && back) R.reverse();
      const where = follow(rec, li, R, m, st, st ? null : frameOf ? { at: at(frameOf.at), to: at(frameOf.to) } : { at: at([0, 0]), to: at([10, 0]) }, steady && turning);   // (a part with none goes as its own units do)
      if (!st && back) sg = -sg;   // (the samples go the other way than its points: out is their other side)
      if (!st && back) for (let q = 0; q < m; q++) { where[2 * q] = (2 * n - 2 - where[2 * q]) % n; where[2 * q + 1] = 1 - where[2 * q + 1]; }   // (its stretches counted from the other end)
      for (let q = 0; q < m; q++, j++) {
        const seg = where[2 * q], t = where[2 * q + 1], a = L[seg], b = L[(seg + 1) % n], k = base + j * 12;
        GEO[k] = a[0] + (b[0] - a[0]) * t; GEO[k + 1] = a[1] + (b[1] - a[1]) * t;
        let dark = -3, top = 0, fx = flowC[0], fy = flowC[1];
        if (A) { const u = A[seg], v = A[(seg + 1) % n]; dark = u[0] + (v[0] - u[0]) * t; top = u[1] + (v[1] - u[1]) * t;
          if (u.length > 3 && (u[2] || u[3])) { const gx = u[2] + (v[2] - u[2]) * t, gy = u[3] + (v[3] - u[3]) * t; fx = M[0] * gx + M[2] * gy; fy = M[1] * gx + M[3] * gy; } }
        if (darkAt) { const u = own[li][seg], v = own[li][(seg + 1) % n]; dark = darkAt(u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t); }
        let hid = 0; if (hideAt) { const u = own[li][seg], v = own[li][(seg + 1) % n]; hid = Math.min(1, Math.max(0, hideAt(u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t))); }
        LEN[j] = lenAt ? lenAt(own[li][seg][0] + (own[li][(seg + 1) % n][0] - own[li][seg][0]) * t, own[li][seg][1] + (own[li][(seg + 1) % n][1] - own[li][seg][1]) * t) : 1;
        GEO[k + 4] = dark; GEO[k + 5] = top; GEO[k + 6] = Math.atan2(fy, fx); GEO[k + 7] = ok ? li + 0.9 * hid : -1;
      }
      for (let q = 0; q < m; q++) {   // outward normals, from the samples two either side (within this outline)
        const P = base + (j0 + (q + m - 2) % m) * 12, N = base + (j0 + (q + 2) % m) * 12, tx = GEO[N] - GEO[P], ty = GEO[N + 1] - GEO[P + 1], l = Math.hypot(tx, ty) || 1, k = base + (j0 + q) * 12;
        const f = LEN[j0 + q] / l; GEO[k + 2] = sg * ty * f; GEO[k + 3] = -sg * tx * f;   // (as long as the hair is there: see lenAt)
      }
      // how far it is to the part's middle: half way to its other side, straight in, every STEP samples; the least of it and the next ones' (a round end's is its width)
      // (worked out every third frame, each part in its turn: it changes slowly)
      const STEP = 8, g = Math.ceil(m / STEP), was = rec.mid[li]; let J = was;
      if (!was || was.length !== g || FRAMES.still || (nFrame + row) % 3 === 0) { const H = new Float64Array(g), hop = Math.max(1, Math.floor(n / 48));
        for (let i = 0; i < g; i++) { const k = base + (j0 + i * STEP) * 12, l = Math.hypot(GEO[k + 2], GEO[k + 3]) || 1, dx = -GEO[k + 2] / l, dy = -GEO[k + 3] / l, X = GEO[k] + 2 * dx, Y = GEO[k + 1] + 2 * dy; let best = 2 * cap, a = L[0];
          for (let e = 0; e < n; e += hop) { const b = L[e + hop < n ? e + hop : 0], ex = b[0] - a[0], ey = b[1] - a[1], w = dx * ey - dy * ex, ax = a[0] - X, ay = a[1] - Y; a = b; if (w < 1e-9 && w > -1e-9) continue; const u = (ax * ey - ay * ex) / w; if (u <= 0 || u >= best) continue; const v = (ax * dy - ay * dx) / w; if (v >= 0 && v <= 1) best = u; }
          H[i] = best / 2 + 1; }
        J = rec.mid[li] = H.map((v, i) => Math.min(v, H[(i + 1) % g], H[(i + g - 1) % g])); }
      for (let q = 0; q < m; q++) { const u = q / STEP, i = Math.floor(u), t = u - i; GEO[base + (j0 + q) * 12 + 8] = J[i] + (J[(i + 1) % g] - J[i]) * t; }
    });
    return true;
  }

  /* the fixed fur goes with its part: each part (or several, frame.key) has a spot and a way on it, and the texture is laid from that spot,
     turned with that way. In the screen's own directions, never mirrored: where the cat turns round (its drawing mirrored end on) nothing jumps.
     A way has no front end here (it is kept to the nearest of its two): turning, the body's goes short and comes back pointing the other way,
     and the texture spun round with it; and one gone short is no way at all, so it is left as it was */
  const FRAMES = new Map(), PI = Math.PI, wrapPi = a => a - PI * Math.round(a / PI);
  function tileFrame(P, sx, sy, B, px) {   // → canvas pixels → the tile (0 … 1): [a, b, c], [d, e, f]
    const f = P.frame; if (!f || !B) return [0, 0, 0, 0, 0, 0];
    const at = ([x, y]) => [sx(B.a * x + B.c * y + B.e), sy(B.b * x + B.d * y + B.f)], A = at(f.at), E = at(f.to), dx = E[0] - A[0], dy = E[1] - A[1], l = Math.hypot(dx, dy) / px;
    const left = B.a < 0, D = TILE_DIR * PI / 180, lie = f.along ? 0 : left ? D - PI : -D;   // (along: its hairs run along the way; else TILE_DIR round from it, the other way round when the cat is)
    let F = FRAMES.get(f.key || P.key);
    if (!F) FRAMES.set(f.key || P.key, F = { th: l > 1e-3 ? wrapPi(Math.atan2(dy, dx)) : 0, lie, n: 0 });
    if (F.n !== nFrame) { F.n = nFrame; const k = Math.min(1, Math.max(0, (l - 4) / 14));   // (once a frame)
      F.th += wrapPi(Math.atan2(dy, dx) - F.th) * k * k * (3 - 2 * k); F.lie += wrapPi(lie - F.lie) * (FRAMES.still ? 1 : 0.12); }
    const a = F.lie - F.th, c = Math.cos(a), s = Math.sin(a), K = 1 / (px * TILE * (P.tileK ?? 1));
    return [c * K, -s * K, -(c * A[0] - s * A[1]) * K, s * K, c * K, -(s * A[0] + c * A[1]) * K];
  }
  let nFrame = 0, turnedAt = -9;
  /* one motion for all of his fur: the knots the edge's hairs go by (follow) carry the fur inside too. It was one stiff picture a part, pinned at one spot, and
     slid under the edge's hairs as the part changed shape (the user, 2026-12-20). Each knot on a part's border keeps the spot of the tile it had, and between
     them the tile is bent smoothly (moving least squares on a grid). Bent too far (BENT), or lying the wrong way (SWING), a fresh one fades in, going with the
     same knots: the hairs' pattern changes over, nothing slides. The parts of one frame.key are one skin.
     While he turns round (view.turn) the body's is wrapped round him and goes with the turn itself: his one side's passes over to the other's as he is end on,
     and each lies as it should on its side (it swung round by itself once he had turned) */
  const SKINS = new Map(), FADE = 16, BENT = 1.25, SWING = 0.7, GRID = 8;
  const skinOf = P => P.skin || P.hairs === false || !P.frame || (P.tile ?? 1) === 0 ? null : P.frame.key || P.key;
  // the tile on a page spot, a plain one (affine), best for the knots: { x, y → u, v, and L, its 2 × 2 }
  const fit = (Q, m) => { let n = 1e-9, x = 0, y = 0, u = 0, v = 0; for (const e of Q) { const w = e.wt, t = e.w[m]; n += w; x += w * e.x; y += w * e.y; u += w * t[0]; v += w * t[1]; } x /= n; y /= n; u /= n; v /= n;
    let a = 1e-6, b = 0, c = 1e-6, p = 0, q = 0, r = 0, s = 0; for (const e of Q) { const w = e.wt, t = e.w[m], X = e.x - x, Y = e.y - y, U = t[0] - u, V = t[1] - v; a += w * X * X; b += w * X * Y; c += w * Y * Y; p += w * U * X; q += w * U * Y; r += w * V * X; s += w * V * Y; }
    // (the best turn and size, then as much of a stretch as the knots bear out)
    const k = 1 / (a + c), C = (p + s) * k, S = (r - q) * k, g = 30 * n, D = (a + g) * (c + g) - b * b, A = [[p - C * a + S * b, q - C * b + S * c], [r - S * a - C * b, s - S * b - C * c]];
    const L = A.map(([i, j], z) => [(z ? S : C) + (i * (c + g) - j * b) / D, (z ? C : -S) + (j * (a + g) - i * b) / D]), G = { x, y, u, v, L };
    for (const e of Q) { const X = e.x - x, Y = e.y - y, t = e.w[m]; e.r[m] = [t[0] - u - L[0][0] * X - L[0][1] * Y, t[1] - v - L[1][0] * X - L[1][1] * Y]; }   // (and what it leaves at each knot, for fieldAt)
    return G; };
  let near = new Float64Array(1024);
  const fieldAt = (Q, G, m, X, Y) => { let n = 1e-12, x = 0, y = 0, u = 0, v = 0; if (near.length < Q.length) near = new Float64Array(2 * Q.length);
    for (let i = 0; i < Q.length; i++) { const e = Q[i], dx = e.x - X, dy = e.y - Y, d = dx * dx + dy * dy + 2, w = near[i] = e.wt / (d * d), r = e.r[m]; n += w; x += w * dx; y += w * dy; u += w * r[0]; v += w * r[1]; }
    x /= n; y /= n; u /= n; v /= n; let a = 36, b = 0, c = 36, p = 0, q = 0, r = 0, s = 0;
    for (let i = 0; i < Q.length; i++) { const e = Q[i], w = near[i] / n, dx = e.x - X - x, dy = e.y - Y - y, R = e.r[m], U = R[0] - u, V = R[1] - v; a += w * dx * dx; b += w * dx * dy; c += w * dy * dy; p += w * U * dx; q += w * U * dy; r += w * V * dx; s += w * V * dy; }
    const D = a * c - b * b, L = G.L, gx = X - G.x, gy = Y - G.y;
    return [G.u + L[0][0] * gx + L[0][1] * gy + u - (p * c - q * b) / D * x - (q * a - p * b) / D * y, G.v + L[1][0] * gx + L[1][1] * gy + v - (r * c - s * b) / D * x - (s * a - r * b) / D * y]; };
  const inLoops = (S, x, y) => { let w = 0; for (const L of S) for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const a = L[j], b = L[i]; if ((a[1] <= y) !== (b[1] <= y) && (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] > x) w += b[1] > a[1] ? 1 : -1; } return w !== 0; };
  const stretch = (a, b, c, d) => { const t = a * a + b * b + c * c + d * d, D = Math.abs(a * d - b * c), hi = Math.sqrt((t + Math.sqrt(Math.max(0, t * t - 4 * D * D))) / 2); return Math.max(hi, hi / Math.max(1e-6, D)); };   // (how far from its own size, longer or shorter, × )
  function skins(list, unit, toC, tris, B, sx, sy, turn) {   // → each part's piece of tris: its grid { first, n }
    const out = new Map(), groups = new Map(); for (const it of list) { const g = skinOf(it.P); if (g) (groups.get(g) || groups.set(g, []).get(g)).push(it); }
    const px = unit * dpr, left = B.a < 0, kx = B.a / unit, ky = B.d / unit, ex = B.e / unit, ey = B.f / unit, smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
    for (const [g, its] of groups) {
      const main = (its.find(i => i.P.key === g) || its[0]).P, K0 = TILE * (main.tileK ?? 1), F = FRAMES.get(main.frame.key || main.key), D = TILE_DIR * PI / 180;
      // a fresh one: the tile as it lies on him still (tileFrame), its way at once: page spots in, tile units out
      F.lie = main.frame.along ? 0 : left ? D - PI : -D; const T = tileFrame(main, sx, sy, B, px), plain = (x, y) => { const [X, Y] = toC(x, y); return [(T[0] * X + T[1] * Y + T[2]) * K0, (T[3] * X + T[4] * Y + T[5]) * K0]; };
      let Z = SKINS.get(g); if (!Z || Z.n !== nFrame - 1 || FRAMES.still) SKINS.set(g, Z = { E: new Map(), maps: [0], next: 1, fade: 0, bent: 1, left, turn: null }); Z.n = nFrame; Z.turnAt = null;
      const rows = its.map(it => PARTS.get(it.P.key).row * 32), lay = (gr, f, w) => its.forEach((it, i) => { INFO.set([0, 0, 0, 0, 0, 0], rows[i] + 20); INFO.set([f, w[0] || 1e-3, w[1], 0], rows[i] + 28); out.set(it.P.key, gr); });
      const loops = its.map(i => i.S.map(L => L.map(([x, y]) => [x / unit, y / unit]))), boxes = loops.map(S => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const L of S) for (const [x, y] of L) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return [a, b, c, d]; });
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const b of boxes) { x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); } x0--; y0--; x1++; y1++;
      const mainTurn = turn && g === 'body' ? turn : null; let start = null;
      if (!mainTurn && Z.turn) {   // (turned: from where the turn left it, his other side now the one seen)
        const U = Z.turn, A = left !== U.left ? U.b : U.a; start = left === U.left && U.th > PI / 2 ? plain : (x, y) => { const X = (x - ex) / kx, Y = (y - ey) / ky; return [A[0] * X + A[1] * Y + A[2], A[3] * X + A[4] * Y + A[5]]; };
        Z.E.clear(); Z.maps = [Z.next++]; Z.fade = 0; Z.bent = 1; Z.left = left; Z.turn = null; }
      const U = Z.turn;
      if (!U || U.f < 1) {
        // the knots, where they are now; one inside another part of the same skin fades out
        const seen = new Set(), fresh = [];
        its.forEach((it, pi) => { const rec = PARTS.get(it.P.key); if (it.P.stations) return; rec.knots.forEach((K, li) => { if (!K || K.n !== nFrame) return; for (let q = 0; q < KN; q++) { const x = K.p[2 * q], y = K.p[2 * q + 1], id = it.P.key + li + '|' + q;
          let hid = false; for (let o = 0; o < its.length && !hid; o++) if (o !== pi && x > boxes[o][0] && x < boxes[o][2] && y > boxes[o][1] && y < boxes[o][3]) hid = inLoops(loops[o], x, y);
          let e = Z.E.get(id); if (e && (e.K !== K || Math.hypot(x - e.x, y - e.y) > 14)) { Z.E.delete(id); e = null; }   // (followed anew, or thrown: it takes the spot of the tile where it is now)
          if (!e) { if (!hid) fresh.push([id, x, y, K]); continue; }
          e.x = x; e.y = y; e.wt = hid ? e.wt * 0.8 : Math.min(1, e.wt + 0.12); if (e.wt > 0.01) seen.add(id); } }); });
        for (const id of Z.E.keys()) if (!seen.has(id)) Z.E.delete(id);
        const Q = [...Z.E.values()], G = {}, fits = () => { for (const m of Z.maps) G[m] = fit(Q, m); }, blank = Q.length < 8; if (blank) { Z.E.clear(); Q.length = 0; } else fits();
        for (const e of fresh.map(([id, x, y, K]) => ({ id, x, y, K, wt: blank ? 1 : 0.12, w: Object.fromEntries(Z.maps.map(m => [m, blank ? (start || plain)(x, y) : fieldAt(Q, G[m], m, x, y)])), r: {} }))) { Z.E.set(e.id, e); Q.push(e); }
        if (Q.length < 4) continue; fits();
        const cur = Z.maps[Z.maps.length - 1], L = G[cur].L; let sw = Math.atan2(L[1][0] - L[0][1], L[0][0] + L[1][1]) - Math.atan2(T[3], T[0]); sw -= 2 * PI * Math.round(sw / (2 * PI));
        if (Z.maps.length > 1) { Z.fade += (1 + 3 * Math.min(2, Math.max(0, (Z.bent - BENT) / 0.4))) / FADE; if (Z.fade >= 1) { const old = Z.maps.shift(); for (const e of Q) { delete e.w[old]; delete e.r[old]; } Z.fade = 0; } }   // (the sooner, the further it is bent)
        else if (!mainTurn && (Z.bent > BENT || Math.abs(sw) > SWING || Z.left !== left)) { const m = Z.next++; Z.made = (Z.made || 0) + 1; for (const e of Q) e.w[m] = plain(e.x, e.y); Z.maps.push(m); G[m] = fit(Q, m); }
        Z.left = left;
        if (mainTurn && !U) {   // (a turn begins: his side as it lies now, and his other as it will lie, in body's units: [u: x, y, 1; v: x, y, 1])
          const c = G[Z.fade > 0.5 ? Z.maps[Z.maps.length - 1] : Z.maps[0]], l = c.L, of = (i, o) => [l[i][0] * kx, l[i][1] * ky, o + l[i][0] * (ex - c.x) + l[i][1] * (ey - c.y)];
          const th = wrapPi(PI - F.th), w = (left ? -D : D - PI) - th, C = Math.cos(w), S = Math.sin(w); Z.turn = { a: [...of(0, c.u), ...of(1, c.v)], b: [-C * kx, -S * ky, 0, -S * kx, C * ky, 0], f: FRAMES.still ? 1 : 0, left, th: 0 }; }
        Z.Q = Q; Z.G = G;
        if (!mainTurn) {
          // the grid over it, each corner's spot of the tile; and how far the tile is bent inside it
          const nx = Math.ceil((x1 - x0) / GRID) + 1, ny = Math.ceil((y1 - y0) / GRID) + 1, hx = (x1 - x0) / (nx - 1), hy = (y1 - y0) / (ny - 1), V = [], a = Z.maps[0], b = Z.maps[1] ?? a;
          for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * hx, y = y0 + j * hy, u = fieldAt(Q, G[a], a, x, y), v = b === a ? u : fieldAt(Q, G[b], b, x, y), c = toC(x, y); V.push([c[0], c[1], 0, u[0] / K0, u[1] / K0, v[0] / K0, v[1] / K0]); }
          const first = tris.length / 7, hop = Math.max(1, Math.ceil((nx - 1) * (ny - 1) / 90)), bent = []; let k = 0;
          for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) { const p = V[j * nx + i], q = V[j * nx + i + 1], r = V[(j + 1) * nx + i], s = V[(j + 1) * nx + i + 1]; tris.push(...p, ...q, ...r, ...q, ...s, ...r);
            if (k++ % hop === 0 && loops.some(S => inLoops(S, x0 + (i + 0.5) * hx, y0 + (j + 0.5) * hy))) bent.push(stretch((q[5] - p[5]) * K0 / hx, (r[5] - p[5]) * K0 / hy, (q[6] - p[6]) * K0 / hx, (r[6] - p[6]) * K0 / hy)); }
          if (b !== a || !bent.length) { const c = G[b].L; Z.bent = Math.max(1, stretch(c[0][0], c[0][1], c[1][0], c[1][1])); } if (bent.length) Z.bent = bent.sort((p, q) => p - q)[Math.floor(0.93 * bent.length)];
          // (which way its hairs lie, for the edge's)
          const way = m => { const l = G[m].L, d = Math.hypot(l[0][0], l[0][1]) || 1; return [l[0][0] / d, l[0][1] / d]; }, p = way(a), q = way(b), f = Z.fade;
          lay({ first, n: tris.length / 7 - first }, f, [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); continue; }
      }
      // turning: what shows at each x, as two rows of the tile from his top to his bottom (it goes with him across, never up or down)
      const R = Z.turn, A = turn.at, end = A.length - 1, Y = y => (y - ey) / ky, la = (x0 - ex) / kx, lb = (x1 - ex) / kx, lo = Math.min(la, lb), hi = Math.max(la, lb); R.th = turn.th;
      const cols = [[Math.min(lo, A[0][0] - 1), A[0][1] - Math.max(1, A[0][0] - lo)], ...A, [Math.max(hi, A[end][0] + 1), A[end][1] + Math.max(1, hi - A[end][0])]], past = smooth((R.th / PI - 0.3) / 0.4);
      const on = (M, x, y) => [M[0] * x + M[1] * y + M[2], M[3] * x + M[4] * y + M[5]], first = tris.length / 7; R.f = Math.min(1, R.f + 1 / 8);
      const starts = R.f < 1 && Z.Q, m = starts && Z.maps[Z.maps.length - 1], Gm = starts && Z.G[m], rowsY = starts ? Array.from({ length: 9 }, (_, i) => y0 + (y1 - y0) * i / 8) : [y0, y1], at = ([x, s], y) => { const X = x * kx + ex, c = toC(X, y), a = starts ? fieldAt(Z.Q, Gm, m, X, y) : on(R.a, s, Y(y)), b = starts ? on(R.a, s, Y(y)) : on(R.b, turn.far - s, Y(y)); return [c[0], c[1], 0, a[0] / K0, a[1] / K0, b[0] / K0, b[1] / K0]; };
      for (let j = 0; j + 1 < rowsY.length; j++) for (let i = 0; i + 1 < cols.length; i++) { const p = at(cols[i], rowsY[j]), q = at(cols[i + 1], rowsY[j]), r = at(cols[i], rowsY[j + 1]), s = at(cols[i + 1], rowsY[j + 1]); tris.push(...p, ...q, ...r, ...q, ...s, ...r); }
      const f = starts ? R.f : past, g0 = kx < 0 ? -1 : 1, p = [R.a[0] * g0, R.a[1]], q = starts ? p : [-R.b[0] * g0, R.b[1]]; lay({ first, n: tris.length / 7 - first }, f, [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
    }
    return out;
  }

  /* frame(parts, view): every frame.
     parts: [{ key, el, loops?, z, lo?, hi?, zTop?, hairs?, solid?, pale, flow?, aux?, band?, dark?, hideAt?, lenK?, lenAt?, depthK?, frame?, tileK?, shade? }]
       el: the SVG element (its outlines, unless loops are given in its units, and where it is on screen: its whole transform)
       z: its layer (higher in front; 1 … 60); lo, hi: the layers it melts into (left out: none); union: its outlines are pieces, each filled by itself
       hairs: false: only a shape in the layer picture (a part painted again over others, a head with fur of its own)
       tile: how strong the fur inside is on its layer (×; 0 none: a head with fur of its own); tileK: its hairs' size ×, as shorter fur's
       pale: its colour (#rrggbb), where no marking is (view.ramp); aux(loops) → for each outline point [dark (as band: −1 pale … 1 point), on top (0 … 1: its z goes to zTop), flow x, y]
       band: { at: [x, y], u: [x, y], ramp } in its units: dark past `at` the way u runs, over ramp each side (asked at every hair's root: between an
       outline's few points the darkness was a straight blend, so a sock's hairs were pale and the leg's above it grey); dark: all of it is dark
       shade: [[[x, y, d], …], …] in its units: pieces (each convex) covering it, how dark it is at their corners (as band: −1 pale … 1 dark, −2 … 2), for the fixed fur where one
       straight band won't do (a tail curling round)
       skin: true: the shade's corners are [x, y, d, u, v], where each lies along and across the part (units): the fur inside is bent with it, its hairs along u
       stations: for each outline, each of its points' share of the way round (0 … 1, rising): its hairs keep to those (left out: followed, see follow)
       steady: its points are the same spots of it in every frame: while he turns round, its hairs go with them
       floor: its own floor (a y in units of view.body; left out: view.floor), where its fur is cut
       hideAt(x, y) in its units: how faint the hair there is (0 … 1 gone), as where other fur lies over it
       frame: { at: [x, y], to: [x, y], key?, along? } in units of view.body: the spot of the part its fixed fur goes with, and the way it turns with
       flow: [x, y] in its units, the way its fur runs (left out: down); lenK: its hairs' length ×; lenAt(x, y) in its units: and × at each spot of its outline (a leg's hair shorter toward its paw); depthK: × how far in they grow (depth)
     view: { turn (while he turns round: { at: [[x, s], …], far, th }: which spot round his body shows at each x of body's units, left to right: s is x on the side seen first and
       runs on round his chest; on his other side x is far − s; th: how far round he is, 0 … π), head (the head's own picture, whose fluff goes over what is behind it: { pic: a canvas, x, y, w, h, m: its units → the screen }), solid (the fur inside covers the drawing all over, not only by the outline), ramp: the markings' fade, [[#rrggbb, opacity], …] evenly from pale to dark, over a part's pale (a new array when it changes; none: no markings), unit (screen pixels per unit), floor (a y in units of body, or none), body (a DOMMatrix: units → screen, for the floor and the tile) } */
  function frame(parts, view) {
    const t0 = performance.now(); nFrame++;
    dpr = Math.min(window.devicePixelRatio || 1, o.maxDpr);
    const R0 = container.getBoundingClientRect(), list = [];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const P of parts) {
      const el = P.el; if (!el) continue;
      const loops = P.loops || outlinesOf(el); if (!loops.length) continue;
      const m = el.getScreenCTM(); if (!m) continue;
      const S = loops.map(L => L.map(([x, y]) => { const X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; return [X, Y]; }));
      list.push({ P, loops, S, m });
    }
    const unit = view.unit || 1, pad = (o.len * 1.3 * Math.max(1, ...parts.map(P => P.lenK ?? 1)) + 4) * unit;
    if (!list.length) { cv.style.visibility = 'hidden'; return; }
    cv.style.visibility = '';
    // the canvas: round the drawing (grown when it reaches further, never shrunk), moved there
    const needW = x1 - x0 + 2 * pad, needH = y1 - y0 + 2 * pad;
    if (needW > side[0] || needH > side[1]) { side = [Math.ceil(Math.max(needW, side[0]) * 1.15), Math.ceil(Math.max(needH, side[1]) * 1.15)]; cv.style.width = side[0] + 'px'; cv.style.height = side[1] + 'px'; }
    const W = Math.round(side[0] * dpr), H = Math.round(side[1] * dpr); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ox = Math.round((x0 + x1) / 2 - side[0] / 2 - R0.left), oy = Math.round((y0 + y1) / 2 - side[1] / 2 - R0.top);
    cv.style.transform = `translate(${ox}px, ${oy}px)`;
    const sx = X => (X - R0.left - ox) * dpr, sy = Y => (Y - R0.top - oy) * dpr;
    // each part's row (new parts: their hairs), outlines in canvas pixels, the layer picture's shapes
    const tris = [], drawsM = [], B = view.body;
    INFO.fill(0); makeTile(unit * dpr); makeRamp(view.ramp);
    for (const it of list) {
      const { P, m } = it;
      let rec = PARTS.get(P.key), len = 0;
      if (!rec) { if (PARTS.size >= MAXR) continue; PARTS.set(P.key, rec = { row: PARTS.size, hairs: false, sets: [0, 1].map(over => ({ over, hairs: null, first: 0, n: 0, goal: 0 })), knots: [], mid: [], cnt: null, back: [] }); }
      if (P.hairs !== false) {
        for (const L of it.S) for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; len += Math.hypot(b[0] - a[0], b[1] - a[1]); }
        // (as many as its length asks for, kept until that is well off and then eased there: by every breath, some of the hairs came and went)
        for (const Q of rec.sets) { const want = nOf(len / unit, Q.over); if (!Q.n || FRAMES.still) Q.n = Q.goal = want; else if (Math.abs(want - Q.goal) > 0.15 * Q.goal) Q.goal = want; Q.n += (Q.goal - Q.n) * 0.08;
        if (!Q.hairs || Q.n > Q.hairs.length / 12) { Q.hairs = makeHairs(rec.row, len / unit, Q.over); rec.hairs = dirty = true; } }   // (longer than ever: the same hairs and more)
      }
      const C = it.S.map(L => L.map(([X, Y]) => [sx(X), sy(Y)]));
      const M = [m.a, m.b, m.c, m.d], fl = P.flow || [0, 1], fc = [M[0] * fl[0] + M[2] * fl[1], M[1] * fl[0] + M[3] * fl[1]];
      const bd = P.band, gg = bd ? bd.u[0] * bd.u[0] + bd.u[1] * bd.u[1] || 1 : 1, at = bd && ((x, y) => ((x - bd.at[0]) * bd.u[0] + (y - bd.at[1]) * bd.u[1]) / gg / bd.ramp);   // (the band, −1 pale … 1 dark)
      const ok = P.hairs !== false && sampleRow(rec.row, C, P.aux ? P.aux(it.loops) : null, fc, M, at && ((x, y) => Math.max(-3, Math.min(3, at(x, y)))), it.loops, P.hideAt, P.lenAt, rec, P.stations, P.frame, DEEP * unit * dpr, q => [(m.a * q[0] + m.c * q[1] + m.e) / unit, (m.b * q[0] + m.d * q[1] + m.f) / unit], P.steady, !!view.turn || turnedAt === nFrame - 1);
      const pale = hexRGB(P.pale), r4 = rec.row * 32, lenPx = o.len * (P.lenK ?? 1) * unit * dpr;
      INFO.set([P.z, P.lo ?? -100, P.hi ?? -100, ok && rec.hairs ? 1 + (P.depthK ?? 1) : 0, ...pale, lenPx, 0, 0, 0, o.width * unit * dpr, P.zTop ?? P.z, P.frame && P.frame.along ? 1 : 0, 0, 0], r4);
      // (the layer picture: fans from each outline's first point, then a box over them all)
      // (union: each outline filled by itself and the fills added up, so a shape made of pieces that fold over one another has no holes)
      for (const G of P.union ? C.map(L => [L]) : [C]) {
        const first = tris.length / 7; let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
        for (const L of G) { for (let i = 1; i + 1 < L.length; i++) tris.push(L[0][0], L[0][1], 0, 0, 0, 0, 0, L[i][0], L[i][1], 0, 0, 0, 0, 0, L[i + 1][0], L[i + 1][1], 0, 0, 0, 0, 0);
          for (const q of L) { if (q[0] < bx0) bx0 = q[0]; if (q[0] > bx1) bx1 = q[0]; if (q[1] < by0) by0 = q[1]; if (q[1] > by1) by1 = q[1]; } }
        const fan = tris.length / 7 - first; for (const [x, y] of [[bx0, by0], [bx1, by0], [bx0, by1], [bx1, by0], [bx1, by1], [bx0, by1]]) tris.push(x, y, 0, 0, 0, 0, 0);
        drawsM.push({ first, fan, z: P.z, row: rec.row, floor: P.floor, key: P.key });
      }
      // (its own darkness: each piece laid over its fill, a fan too, as dark as its corners say)
      const skinned = !!(FL && P.skin), kT = 1 / (TILE * (P.tileK ?? 1)), hand = m.a * m.d - m.b * m.c < 0 ? -kT : kT;   // (mirrored on screen, its other side: nothing jumps as the cat turns round)
      if (P.shade) { const first = tris.length / 7, D = drawsM[drawsM.length - 1];
        for (const Q of P.shade) { const c = Q.map(([x, y, d, u, v]) => [sx(m.a * x + m.c * y + m.e), sy(m.b * x + m.d * y + m.f), d / 4 + 0.5, skinned ? u * kT : 0, skinned ? v * hand : 0, skinned ? u * kT : 0, skinned ? v * hand : 0]); for (let i = 1; i + 1 < c.length; i++) tris.push(...c[0], ...c[i], ...c[i + 1]); }
        D.own = first; D.ownN = tris.length / 7 - first; }
      // (how dark it is at a spot: past its band, or all of it; as band units over canvas pixels, gx x + gy y + c. And how strong the fixed fur is on it)
      let g = [0, 0, P.dark ? 9 : -9];
      if (at) { const I = new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]).inverse(), A = (cx, cy) => { const q = I.transformPoint(new DOMPoint(cx / dpr + ox + R0.left, cy / dpr + oy + R0.top)); return at(q.x, q.y); }, c = A(0, 0); g = [A(1, 0) - c, A(0, 1) - c, c]; }
      INFO.set([...g, P.tile ?? 1, ...(skinned ? [0, 0, 0, 0, 0, 0] : tileFrame(P, sx, sy, B, unit * dpr)), at && !P.aux ? 1 : 0, P.solid ? 1 : 0], r4 + 16);
    }
    at0 = [ox + R0.left, oy + R0.top, dpr];
    const grids = FL ? skins(list, unit, (X, Y) => [(X * unit - R0.left - ox) * dpr, (Y * unit - R0.top - oy) * dpr], tris, B, sx, sy, view.turn) : new Map();
    if (view.turn) turnedAt = nFrame;
    if (dirty) rebuildHairs();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, geoT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 3 * MS, PARTS.size, gl.RGBA, gl.FLOAT, GEO.subarray(0, PARTS.size * 3 * MS * 4));
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, infoT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 8, PARTS.size, gl.RGBA, gl.FLOAT, INFO.subarray(0, PARTS.size * 32));
    // the floor, in canvas pixels (the cat is never turned on screen, only moved, sized and mirrored)
    const floorAt = y => B && typeof y === 'number' ? sy(B.d * y + B.f) : 1e9, floor = floorAt(view.floor), lowOf = P => P.floor === undefined ? floor : floorAt(P.floor);
    // 1. the layer picture
    const zw = Math.max(1, Math.round(W / 2)), zh = Math.max(1, Math.round(H / 2)); sizeZ(zw, zh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, zw, zh);
    gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); if (FL) { gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, null); } gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST); const cutAt = y => { const fz = Math.max(0, Math.min(zh, Math.round((H - y) / 2))); gl.scissor(0, fz, zw, zh - fz); };   // (nothing below the floor: the drawing is cut there)
    gl.useProgram(pMask); gl.bindVertexArray(vaoM); gl.bindBuffer(gl.ARRAY_BUFFER, maskBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tris), gl.STREAM_DRAW);
    gl.uniform2f(uM.size, W, H); gl.enable(gl.STENCIL_TEST); gl.disable(gl.BLEND);   // (from the back: the last one painted is the one on top)
    for (const D of drawsM.sort((a, b) => a.z - b.z)) {
      cutAt(lowOf(D));
      gl.colorMask(false, false, false, false); gl.stencilFunc(gl.ALWAYS, 0, 0xff);
      gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP); gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP);
      gl.drawArrays(gl.TRIANGLES, D.first, D.fan);
      gl.colorMask(true, true, true, true); gl.stencilFunc(gl.NOTEQUAL, 0, 0xff); const GR = grids.get(D.key); gl.stencilOp(...(GR ? [gl.KEEP, gl.KEEP, gl.KEEP] : [gl.ZERO, gl.ZERO, gl.ZERO]));
      gl.uniform1f(uM.z, D.z); gl.uniform1f(uM.row, D.row); gl.uniform1f(uM.own, 0); gl.drawArrays(gl.TRIANGLES, D.first + D.fan, 6); if (GR) { gl.uniform1f(uM.own, 2); gl.colorMask(false, false, false, false); gl.colorMask(true, true, true, true); gl.drawBuffers([gl.NONE, gl.COLOR_ATTACHMENT1]); gl.drawArrays(gl.TRIANGLES, GR.first, GR.n); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO); gl.colorMask(false, false, false, false); gl.drawArrays(gl.TRIANGLES, D.first + D.fan, 6); gl.colorMask(true, true, true, true); }
      if (D.ownN) { gl.stencilFunc(gl.ALWAYS, 0, 0xff); gl.uniform1f(uM.own, 1); gl.drawArrays(gl.TRIANGLES, D.own, D.ownN); }
    }
    gl.disable(gl.STENCIL_TEST); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const rad = o.melt * unit * dpr / 2, look = (u) => { gl.uniform1i(u.zt, 2); gl.uniform2i(u.zs, zw, zh); gl.uniform2f(u.zk, zw / W, zh / H); gl.uniform1f(u.rad, rad); };
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, zT);
    // 2. the light, then the fur inside, each part's own way round (tileFrame)
    const hd = parts.find(P => P.head), hRec = hd && PARTS.get(hd.key);
    coverage(W, H, unit * dpr, hRec ? hRec.row : -9); highest(0.35 * rad); gl.viewport(0, 0, W, H);
    const lit = u => { gl.uniform1i(u.cov, 4); gl.uniform1i(u.ramp, 6); gl.uniform1f(u.cr, LIGHT * unit * dpr / H); gl.uniform2f(u.lit, o.rim, o.shade); gl.uniform3fv(u.sheen, hexRGB(o.sheen)); gl.uniform2f(u.size, W, H); gl.uniform1f(u.hz, hRec ? hd.z : -1); };
    if (B) {
      gl.useProgram(pTile); gl.bindVertexArray(vaoF); look(uT); lit(uT);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tileT); gl.uniform1i(uT.tile, 3);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, infoT); gl.uniform1i(uT.info, 1); gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, uvT); gl.uniform1i(uT.uv, 10);
      gl.uniform1f(uT.h, H); gl.uniform1f(uT.lod, Math.max(0, Math.log2(tileK / (unit * dpr)))); gl.uniform1f(uT.streak, o.streak); gl.uniform1f(uT.all, view.solid ? 1 : 0); gl.uniform1f(uT.var, o.variation);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // 3. the hairs, part by part from the back
    if (nHairs) {
      gl.useProgram(pHair); gl.bindVertexArray(vaoH); look(uH); lit(uH);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, geoT); gl.uniform1i(uH.geo, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, infoT); gl.uniform1i(uH.info, 1);
      gl.uniform4f(uH.a, o.out, o.lean, o.inset, o.variation); gl.uniform4f(uH.b, o.reach, o.lenIn, o.lenOver, o.streak); gl.uniform1f(uH.back, BACK * unit * dpr); gl.uniform1i(uH.mx, 7);
      // (the tail's outer part is over the body: its hairs after the body's, which painted them out where it crosses his outline)
      const order = list.flatMap(it => { const rec = PARTS.get(it.P.key), z = it.P.z, zt = it.P.zTop ?? z; const low = lowOf(it.P); return zt === z ? [{ z, rec, half: 0, low }] : [{ z, rec, half: 1, low }, { z: zt, rec, half: 2, low }]; }).filter(q => q.rec && q.rec.hairs).sort((a, b) => a.z - b.z);
      let hd0 = hRec && view.head && view.head.pic ? hd.z : null; const over = () => { headOver(view.head, hd0, sx, sy, W, H, floor, look); hd0 = null; };
      for (const { rec, z, half, low } of order) { if (hd0 !== null && z > hd0) over(); gl.uniform1f(uH.half, half); gl.uniform1f(uH.floor, low); for (const Q of rec.sets) { hairsFrom(Q.first); gl.uniform1f(uH.over, Q.over); gl.uniform1f(uH.n, Q.n); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, TV, Math.min(Q.hairs.length / 12, Math.ceil(Q.n))); } }
      if (hd0 !== null) over();
      hairsFrom(0);
    }
    gl.bindVertexArray(null);
    lastMs = performance.now() - t0;
  }
  return {
    frame,
    canvas: cv,
    set still(v) { FRAMES.still = v; },   // (a cat held still: values take at once, nothing eases)
    set(patch) { const was = { ...o }; Object.assign(o, patch);
      if (['per', 'seed', 'reach'].some(k => was[k] !== o[k])) { PARTS.clear(); dirty = true; } },
    get: () => ({ ...o }),
    // where each part's hairs grow now: [x, y, its outward way] (page pixels) for each of MS spots round it, by part (the checks: tools/furcheck/slide.js)
    roots: () => new Map([...PARTS].map(([k, r]) => [k, Float64Array.from({ length: 4 * MS }, (_, i) => { const v = GEO[(r.row * 3 * MS + 3 * (i >> 2)) * 4 + (i & 3)]; return (i & 3) === 0 ? v / at0[2] + at0[0] : (i & 3) === 1 ? v / at0[2] + at0[1] : v; })])),
    stats: () => ({ hairs: nHairs, parts: PARTS.size, ms: +lastMs.toFixed(2), canvas: [cv.width, cv.height] }),
    destroy() { gl.getExtension('WEBGL_lose_context')?.loseContext(); cv.remove(); },
  };
}

/* ---------- a head's colours ----------
   Its markings, soft, on its pale, lit from above as the body is (rim, shade), for paintHead. Painted small (a cell every 0.6 units: they are soft anyway).
     d: its outline; pale: its colour; marks: an SVG drawing of its markings ('' none), in d's units; lines: another, of fine ones, laid over them as sharp as they are drawn; box: [x, y, w, h] the piece of it to paint;
     unit: d's units to one of the settings'; blur: how soft the markings' edges are (settings' units); o: the settings → { cv, x, y, w, h } */
const HEAD_LIT = 0.05, HEAD_UP = 1.045;   // the shade under a head, of the body's: the neck and the chest go on from it, so it is no underside like a belly; and a face a little brighter all over
export async function headColours({ d, pale, marks, lines, box, unit, blur, o }) {
  const [x, y, w, h] = box, cell = 0.6 * unit, W = Math.max(8, Math.ceil(w / cell)), H = Math.max(8, Math.ceil(h / cell)), N = W * H;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true });
  const paint = async inner => { const im = new Image();
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${x} ${y} ${W * cell} ${H * cell}">${inner}</svg>`);
    await im.decode(); c.clearRect(0, 0, W, H); c.drawImage(im, 0, 0, W, H); return c.getImageData(0, 0, W, H).data; };
  const sm = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  const soften = (A, n, r) => { r = Math.max(1, Math.round(r)); const T = new Float32Array(A.length);   // (n numbers a cell, three box blurs)
    for (let k = 0; k < 3; k++) for (const [P, Q, L, M, a, b] of [[A, T, W, H, n, n * W], [T, A, H, W, n * W, n]]) for (let m = 0; m < M; m++) for (let q = 0; q < n; q++) {
      const at = i => P[m * b + Math.min(L - 1, Math.max(0, i)) * a + q]; let s = 0; for (let i = -r; i <= r; i++) s += at(i);
      for (let i = 0; i < L; i++) { Q[m * b + i * a + q] = s / (2 * r + 1); s += at(i + r + 1) - at(i - r); } }
    return A; };
  const shape = await paint(`<path d="${d}"/>`), IN = new Float32Array(N); for (let i = 0; i < N; i++) IN[i] = shape[i * 4 + 3] / 255;
  const px = await paint(`<rect x="${x}" y="${y}" width="${W * cell}" height="${H * cell}" fill="${pale}"/>` + marks), C = new Float32Array(N * 4);
  // (past its edge each cell has the colour of the nearest one inside, so the blur there is of its edge's own colour; D: how far, near: which)
  const D = new Float32Array(N), near = new Int32Array(N); for (let i = 0; i < N; i++) { D[i] = IN[i] > 0.5 ? 0 : 1e9; near[i] = IN[i] > 0.5 ? i : -1; }
  for (const s of [1, -1]) for (let m = 0; m < N; m++) { const i = s > 0 ? m : N - 1 - m, X = i % W, Y = i / W | 0;
    for (const [u, v, e] of [[-1, 0, 1], [-1, -1, 1.414], [0, -1, 1], [1, -1, 1.414]]) { const a = X + u * s, b = Y + v * s, j = b * W + a; if (a >= 0 && b >= 0 && a < W && b < H && D[j] + e < D[i]) { D[i] = D[j] + e; near[i] = near[j]; } } }
  for (let i = 0; i < N; i++) { const j = near[i] < 0 ? i : near[i]; for (let q = 0; q < 3; q++) C[i * 4 + q] = Math.min(1, px[j * 4 + q] / 255 * HEAD_UP); C[i * 4 + 3] = 1; }
  soften(C, 4, blur * unit / cell);
  if (lines) { const L = await paint(lines); for (let i = 0; i < N; i++) { const a = L[i * 4 + 3] / 255; if (a) for (let q = 0; q < 3; q++) C[i * 4 + q] += (L[i * 4 + q] / 255 - C[i * 4 + q]) * a; } }
  // the light (LIGHT_GLSL): how much more of it is below a spot than above, on its blurred shape
  const UP = hexRGB(o.sheen), S = soften(Float32Array.from(IN), 1, 0.4 * LIGHT * unit / cell), at = (i, j) => j < 0 || j >= H ? 0 : S[j * W + i], R = LIGHT * unit / cell;
  const out = c.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const e = j * W + i, g = near[e] < 0 ? e : near[e], X = g % W, Y = g / W | 0; let l = 1;   // (past the edge: the edge's light, for the hairs that reach out there)
    for (let k = 0; k < 3; k++) { const r = Math.round(R * (1 + 1.1 * k)), f = at(X, Y + r) - at(X, Y - r); if (f > 0 && !k) l += 0.7 * o.rim * f; if (f < 0) l += o.shade * 0.8 * HEAD_LIT * f; }
    const p = [0, 1, 2].map(q => C[e * 4 + q]), wh = sm((0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2] - 0.1) / 0.4), up = Math.min(1, Math.max(0, l - 1));
    for (let q = 0; q < 3; q++) { const v = p[q], z = l < 1 ? v * l + ((v + (DOWN[q] - v) * (1 - l)) - v * l) * wh : v + UP[q] * o.streak * up * (1 - wh) + (1 - v) * up * wh; out.data[e * 4 + q] = 255 * Math.min(1, z); }
    out.data[e * 4 + 3] = 255; }
  c.putImageData(out, 0, 0);
  return { cv, x, y, w: W * cell, h: H * cell };
}
const DOWN = [0.50, 0.36, 0.28];   // (PALE_DOWN, for the 2D canvas)

/* ---------- a head, drawn once ----------
   The same hairs (hair: their length, width, number, strands) all over a head, painted into a 2D canvas that is then shown as a picture: lying out from
   the middle of its face, inside by lenFace and as long as the edge's toward its outline, each in the colour it lies on.
     o: the settings (RIM_DEFAULTS); d: its outline; colour: a canvas with its colours, as big as the picture and filled past the outline;
     at: [x, y] of the picture's corner, k: its pixels for each of d's units; unit: d's units to one of the settings'; from: [[x, y], …] where its fur
     starts; marks: { pale, ramp } its markings' colours (as a part's pale and view.ramp): they go from pale to dark as those do, strand by strand; short(x, y): how much shorter there (1: none; below 0 longer); pause(): awaited between pieces of the work, so the page never stops for it */
export async function paintHead(cv, { o, d, colour, at, k, unit, from, short, marks, pause }) {
  // (a face is close furred: its hairs finer than the body's and so many more of them; as thick and long they stood out of it as spikes and its round shape was gone)
  const FINE = o.faceWide, LEN = o.len * o.lenHead, WIDE = o.width * FINE, PER = 0.8 * o.per / FINE;
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, px = colour.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, R = seeded(o.seed + 311), UNDER = new Uint8ClampedArray(marks ? px.length : 0);
  // its markings as the socks' and the tail's: how dark the picture is at a spot (by its light), and the colour the fade has there. As it came, blurred, dark
  // and pale were mixed into a grey brown, and the face looked airbrushed beside the socks, which go through the coat's own brown
  const lumOf = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, BD = +BAND; let mark = null;
  if (marks && marks.ramp) {
    const p = hexRGB(marks.pale), n = marks.ramp.length - 1, T = marks.ramp.map(([q, a]) => hexRGB(q).map((v, m) => v * a + p[m] * (1 - a))), lums = T.map(q => lumOf(...q)), INV = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const l = i / 255; let k = 0; while (k < n && lums[k + 1] > l) k++; INV[i] = k >= n ? 1 : Math.min(1, Math.max(0, (k + Math.min(1, Math.max(0, (lums[k] - l) / (lums[k] - lums[k + 1] || 1)))) / n)); }
    mark = (r, g, b, jit) => { let d = INV[Math.min(255, Math.max(0, Math.round(lumOf(r, g, b) * 255)))]; const e = Math.min(1, Math.max(0, (d - 0.03) / 0.12)); if (e <= 0) return [r, g, b];
      if (jit) { const q = Math.min(0.9995, Math.max(0.0005, d)); d = 1 / (1 + Math.exp(-(Math.log(q / (1 - q)) + BD * jit * Math.min(1, (1 - d) * 8)))); }
      const u = d * n, k = Math.min(n - 1, Math.floor(u)), f = u - k; return [r, g, b].map((v, m) => v + (T[k][m] + (T[k + 1][m] - T[k][m]) * f - v) * e); };
    for (let i = 0; i < px.length; i += 4) { const q = mark(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255, 0); UNDER[i] = q[0] * 255; UNDER[i + 1] = q[1] * 255; UNDER[i + 2] = q[2] * 255; UNDER[i + 3] = 255; if (pause && !(i & 0x3ffff)) await pause(); }
    const t = document.createElement('canvas'); t.width = W; t.height = H; t.getContext('2d').putImageData(new ImageData(UNDER, W, H), 0, 0); c.save(); c.globalCompositeOperation = 'source-atop'; c.drawImage(t, 0, 0); c.restore();   // (under the hairs)
  }
  // (P: the outline every unit or so, with its way out: round all its shapes as one, the head's top and the chin. By the first alone the chin had no fur)
  const SH = flattenPath(d), P = [], isIn = (Q, x, y) => { let r = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const a = Q[i], b = Q[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
  let per = 0; for (const L of SH) { const n = L.length, own = P.length;
  let area = 0; for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const sg = area > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) { const a = L[i], b = L[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; per += l; for (let t = 0, m = Math.max(1, Math.ceil(l / unit)); t < m; t++) P.push([a[0] + (b[0] - a[0]) * t / m, a[1] + (b[1] - a[1]) * t / m, sg * (b[1] - a[1]) / l, -sg * (b[0] - a[0]) / l]); }
  for (let i = P.length - 1; i >= own; i--) if (SH.some(Q => Q !== L && isIn(Q, P[i][0], P[i][1]))) P.splice(i, 1); }
  const inside = (x, y) => SH.some(Q => isIn(Q, x, y));
  // how far in from the outline, and which way out, on a coarse grid
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of P) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  const G = 48, gx = (x1 - x0) / (G - 1), gy = (y1 - y0) / (G - 1), F = new Float32Array(G * G * 3);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = x0 + i * gx, y = y0 + j * gy; let b = 1e9, nx = 0, ny = 0, D = 0;
    for (const q of P) { const e = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (e < b) { b = e; D = (q[0] - x) * q[2] + (q[1] - y) * q[3]; } const w = 1 / (e + 20 * unit * unit) ** 2; nx += q[2] * w; ny += q[3] * w; }
    const l = Math.hypot(nx, ny) || 1; F.set([(inside(x, y) ? 1 : -1) * Math.sqrt(b), nx / l, ny / l], (j * G + i) * 3); }
  const field = (x, y) => { const u = Math.min(G - 1.001, Math.max(0, (x - x0) / gx)), v = Math.min(G - 1.001, Math.max(0, (y - y0) / gy)), i = u | 0, j = v | 0, s = u - i, t = v - j, a = (j * G + i) * 3, z = a + G * 3;
    return [0, 1, 2].map(m => (F[a + m] * (1 - s) + F[a + 3 + m] * s) * (1 - t) + (F[z + m] * (1 - s) + F[z + 3 + m] * s) * t); };
  const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, deep = 24 * unit, hairs = [];
  // rooted anywhere inside, as many on one another as the body's, and along the outline
  const inner = Math.min(60000, Math.round((x1 - x0) * (y1 - y0) / (unit * unit) * PER / (0.72 * LEN * Math.max(0.3, o.lenFace)))), edge = Math.min(40000, Math.round(per / unit * o.per * 1.1));
  for (let i = 0; i < inner + edge; i++) {
    const h = STRANDS(R); let x, y, f;
    if (i < inner) { x = x0 + R() * (x1 - x0); y = y0 + R() * (y1 - y0); f = field(x, y); if (f[0] < 0) continue; }
    else { const q = P[R() * P.length | 0], m = 1 - (short ? short(q[0], q[1]) : 0), e = (LEN * o.inset * h.inset + R() * 3) * m * unit;   // (as far in as its length there: short ones rooted as deep as long ones never came out, and the chin was bare)
      x = q[0] - q[2] * e; y = q[1] - q[3] * e; f = field(x, y); if (f[0] < 0) continue; }
    const s = smooth(f[0] / deep); let dx = 0, dy = 0; for (const q of from) { const a = x - q[0], b = y - q[1], w = 1 / (a * a + b * b + 9 * unit * unit); dx += a * w; dy += b * w; }
    const l = Math.hypot(dx, dy) || 1, e = (1 - s) * 0.75; dx = dx / l * (1 - e) + f[1] * e; dy = dy / l * (1 - e) + f[2] * e + o.faceHang; const a = Math.atan2(dy, dx) + h.lean * (0.5 + 0.3 * s);
    hairs.push([x, y, a, LEN * unit * h.len * (1 + (o.lenFace - 1) * s) * (1 - (short ? short(x, y) : 0)), WIDE * unit * h.wide, h.light, h.bend, h.solid, f[0]]);
  }
  hairs.sort((a, b) => a[8] - b[8] + 3 * unit * (a[5] - b[5]) * 0.5);   // (from the outline in: each lies over the root of the next one out)
  const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b, mix = (a, b, t) => a + (b - a) * t, UP = hexRGB(o.sheen);
  let t0 = performance.now();
  for (let i = 0; i < hairs.length; i++) {
    const [x, y, a, len, wide, light, bend, solid] = hairs[i], X = (x - at[0]) * k, Y = (y - at[1]) * k, cx = X + Math.cos(a) * len * k * 0.5, cy = Y + Math.sin(a) * len * k * 0.5, j = (Math.min(H - 1, Math.max(0, cy | 0)) * W + Math.min(W - 1, Math.max(0, cx | 0))) * 4;   // (the colour half way along it: by its root, each dragged the dark of the face out over the pale)
    let r = px[j] / 255, g = px[j + 1] / 255, b = px[j + 2] / 255; if (mark) [r, g, b] = mark(r, g, b, (Math.abs(Math.sin(x * 12.9898 / unit + y * 78.233 / unit) * 43758.5453) % 1 * 2 - 1) * MARK_JIT);
    const w = smooth((lum(r, g, b) - 0.1) / 0.4), v = 1 + (1 + w) * o.variation * (light + 0.12)   /* (dark: as the body's; pale: more, or it was flat) */, up = Math.min(1, Math.max(0, v - 1)), sh = o.streak * Math.min(1, Math.max(0, Math.max(STREAK, o.variation) * (light + 0.12)));
    const col = [r, g, b].map((q, m) => Math.round(255 * Math.min(1, v < 1 ? mix(q * v, mix(q, DOWN[m], 1 - v), w) : mix(q + UP[m] * sh, mix(q, 1, up), w))));
    const C = Math.cos(a), S = Math.sin(a), l = len * k, e = Math.max(0.5, wide * k), by = 0.5 * bend * l, tip = [X + C * l - S * by, Y + S * l + C * by], mid = [X + C * l * 0.5, Y + S * l * 0.5];
    c.globalAlpha = solid * Math.min(1, wide * k / e) * 0.85; c.fillStyle = `rgb(${col})`; c.beginPath(); c.moveTo(X, Y);
    c.quadraticCurveTo(mid[0] - S * e, mid[1] + C * e, tip[0], tip[1]); c.quadraticCurveTo(mid[0] + S * e, mid[1] - C * e, X, Y); c.fill();
    if (pause && !(i & 255) && performance.now() - t0 > 5) { await pause(); t0 = performance.now(); }
  }
  c.globalAlpha = 1; return hairs.length;
}
// one hair's own numbers, as the edge's (hair, above)
function STRANDS(R) { const fine = R() < 0.42; return { len: fine ? 0.45 + 0.3 * R() : 0.75 + 0.5 * R(), lean: (R() - 0.5), wide: fine ? 0.55 + 0.3 * R() : 0.8 + 0.4 * R(), light: STRAND[0] + STRAND[1] * R(), inset: 0.5 + R(), bend: (R() - 0.5) * (fine ? 0.8 : 0.4), solid: fine ? 0.4 + 0.3 * R() : 0.5 + 0.35 * R() }; }
