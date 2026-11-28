// News Image — 27 November 2026. One-day world news front page, drawn in code.
// Node 22, stdlib only, no network. Writes /output/entry.png (or $MAKEFUN_OUTPUT_DIR).
// 1024x1024 PNG, deterministic: two runs are byte-identical.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024, H = 1024;

// ---------- 5x7 bitmap font (7 rows of 5 bits per glyph) ----------
const FONT: Record<string, string[]> = {
  A: ["01110","10001","10001","11111","10001","10001","10001"],
  B: ["11110","10001","10001","11110","10001","10001","11110"],
  C: ["01110","10001","10000","10000","10000","10001","01110"],
  D: ["11110","10001","10001","10001","10001","10001","11110"],
  E: ["11111","10000","10000","11110","10000","10000","11111"],
  F: ["11111","10000","10000","11110","10000","10000","10000"],
  G: ["01110","10001","10000","10111","10001","10001","01111"],
  H: ["10001","10001","10001","11111","10001","10001","10001"],
  I: ["01110","00100","00100","00100","00100","00100","01110"],
  J: ["00111","00010","00010","00010","00010","10010","01100"],
  K: ["10001","10010","10100","11000","10100","10010","10001"],
  L: ["10000","10000","10000","10000","10000","10000","11111"],
  M: ["10001","11011","10101","10101","10001","10001","10001"],
  N: ["10001","11001","10101","10011","10001","10001","10001"],
  O: ["01110","10001","10001","10001","10001","10001","01110"],
  P: ["11110","10001","10001","11110","10000","10000","10000"],
  Q: ["01110","10001","10001","10001","10101","10010","01101"],
  R: ["11110","10001","10001","11110","10100","10010","10001"],
  S: ["01111","10000","10000","01110","00001","00001","11110"],
  T: ["11111","00100","00100","00100","00100","00100","00100"],
  U: ["10001","10001","10001","10001","10001","10001","01110"],
  V: ["10001","10001","10001","10001","10001","01010","00100"],
  W: ["10001","10001","10001","10101","10101","10101","01010"],
  X: ["10001","10001","01010","00100","01010","10001","10001"],
  Y: ["10001","10001","01010","00100","00100","00100","00100"],
  Z: ["11111","00001","00010","00100","01000","10000","11111"],
  "0": ["01110","10001","10011","10101","11001","10001","01110"],
  "1": ["00100","01100","00100","00100","00100","00100","01110"],
  "2": ["01110","10001","00001","00110","01000","10000","11111"],
  "3": ["11111","00010","00100","00010","00001","10001","01110"],
  "4": ["00010","00110","01010","10010","11111","00010","00010"],
  "5": ["11111","10000","11110","00001","00001","10001","01110"],
  "6": ["00110","01000","10000","11110","10001","10001","01110"],
  "7": ["11111","00001","00010","00100","01000","01000","01000"],
  "8": ["01110","10001","10001","01110","10001","10001","01110"],
  "9": ["01110","10001","10001","01111","00001","00010","01100"],
  " ": ["00000","00000","00000","00000","00000","00000","00000"],
  ".": ["00000","00000","00000","00000","00000","01100","01100"],
  ",": ["00000","00000","00000","00000","01100","00100","01000"],
  ":": ["00000","01100","01100","00000","01100","01100","00000"],
  ";": ["00000","01100","01100","00000","01100","00100","01000"],
  "!": ["00100","00100","00100","00100","00100","00000","00100"],
  "?": ["01110","10001","00001","00110","00100","00000","00100"],
  "'": ["00100","00100","01000","00000","00000","00000","00000"],
  '"': ["01010","01010","00000","00000","00000","00000","00000"],
  "-": ["00000","00000","00000","01110","00000","00000","00000"],
  "(": ["00010","00100","01000","01000","01000","00100","00010"],
  ")": ["01000","00100","00010","00010","00010","00100","01000"],
  "/": ["00001","00010","00010","00100","01000","01000","10000"],
  "%": ["11001","11010","00010","00100","01000","01011","10011"],
  "$": ["00100","01111","10100","01110","00101","11110","00100"],
  "&": ["01100","10010","10100","01000","10101","10010","01101"],
  "+": ["00000","00100","00100","11111","00100","00100","00000"],
  "=": ["00000","00000","11111","00000","11111","00000","00000"],
  "*": ["00000","10101","01110","11111","01110","10101","00000"],
  "#": ["01010","01010","11111","01010","11111","01010","01010"],
  "@": ["01110","10001","10111","10101","10110","10000","01110"],
  "_": ["00000","00000","00000","00000","00000","00000","11111"],
  "[": ["01110","01000","01000","01000","01000","01000","01110"],
  "]": ["01110","00010","00010","00010","00010","00010","01110"],
  "<": ["00010","00100","01000","10000","01000","00100","00010"],
  ">": ["01000","00100","00010","00001","00010","00100","01000"],
  "\\": ["10000","01000","01000","00100","00010","00010","00001"],
  "|": ["00100","00100","00100","00100","00100","00100","00100"],
};

// ---------- canvas ----------
type RGB = [number, number, number];
const buf = new Uint8Array(W * H * 3);
function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++)
    for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) px(xx, yy, c);
}
function hline(x0: number, x1: number, y: number, c: RGB): void {
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) px(x, y, c);
}
function vline(x: number, y0: number, y1: number, c: RGB): void {
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) px(x, y, c);
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  for (let n = 0; n < 4000; n++) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}
function circle(cx: number, cy: number, r: number, c: RGB): void {
  cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++)
      if (x * x + y * y <= r * r) px(cx + x, cy + y, c);
}
function ring(cx: number, cy: number, r: number, t: number, c: RGB): void {
  cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
  for (let y = -r - t; y <= r + t; y++)
    for (let x = -r - t; x <= r + t; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d >= r - t && d <= r + t) px(cx + x, cy + y, c);
    }
}
// filled polygon (scanline, even-odd)
function poly(pts: number[][], c: RGB): void {
  let minY = H, maxY = 0;
  for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.ceil(maxY)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
    }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(W - 1, Math.floor(xs[k + 1])); x++) px(x, y, c);
  }
}
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  poly([[x0, y0], [x1, y1], [x2, y2]], c);
}
// vertical gradient band
function vgrad(x: number, y: number, w: number, h: number, top: RGB, bot: RGB): void {
  for (let yy = 0; yy < h; yy++) {
    const t = h <= 1 ? 0 : yy / (h - 1);
    const c: RGB = [Math.round(top[0] + (bot[0] - top[0]) * t), Math.round(top[1] + (bot[1] - top[1]) * t), Math.round(top[2] + (bot[2] - top[2]) * t)];
    rect(x, y + yy, w, 1, c);
  }
}

// ---------- text ----------
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: RGB, bold = false): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === "1") {
          rect(cx + col * scale, y + r * scale, scale, scale, c);
          if (bold) rect(cx + col * scale + 1, y + r * scale, scale, scale, c);
        }
    cx += 6 * scale;
  }
}
function wrap(s: string, maxW: number, scale: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (textWidth(t, scale) <= maxW) cur = t;
    else { if (cur) lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function textBlock(x: number, y: number, s: string, maxW: number, scale: number, c: RGB, lh: number, bold = false): number {
  const lines = wrap(s, maxW, scale);
  for (let i = 0; i < lines.length; i++) drawText(x, y + i * lh, lines[i], scale, c, bold);
  return lines.length;
}

// ---------- PNG encoder (RGB, filter 0) ----------
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- palette ----------
const INK: RGB = [24, 24, 28];
const PAPER: RGB = [250, 247, 238];
const NAVY: RGB = [16, 34, 64];
const RED: RGB = [198, 32, 32];
const BLUE: RGB = [38, 92, 168];
const SKY: RGB = [135, 206, 235];
const SKY2: RGB = [210, 235, 250];
const SUN: RGB = [255, 196, 66];
const GREEN: RGB = [46, 125, 50];
const LAND: RGB = [52, 130, 66];
const SEA: RGB = [178, 216, 238];
const SAND: RGB = [238, 214, 160];
const GREY: RGB = [120, 120, 118];
const DARK: RGB = [60, 60, 62];

// ---------- scene helpers ----------
function sky(x: number, y: number, w: number, h: number): void {
  vgrad(x, y, w, h, SKY, SKY2);
}
function sun(x: number, y: number, r: number): void {
  circle(x, y, r + 4, [255, 224, 130]);
  circle(x, y, r, SUN);
}
function cloud(x: number, y: number, s: number): void {
  const w: RGB = [255, 255, 255];
  circle(x, y, 9 * s, w); circle(x + 12 * s, y - 4 * s, 11 * s, w);
  circle(x + 26 * s, y, 9 * s, w); rect(x - 8 * s, y, 42 * s, 8 * s, w);
}
function person(x: number, y: number, s: number, shirt: RGB, skin: RGB, pants: RGB): void {
  circle(x, y, 6 * s, skin); // head
  rect(x - 6 * s, y + 7 * s, 12 * s, 14 * s, shirt); // torso
  rect(x - 6 * s, y + 21 * s, 5 * s, 12 * s, pants);
  rect(x + 1 * s, y + 21 * s, 5 * s, 12 * s, pants);
}
function bag(x: number, y: number, c: RGB): void {
  rect(x, y, 12, 10, c); rect(x + 3, y - 4, 6, 4, c);
}

// ---------- HERO 1: Trump tariffs — bright container port ----------
// x,y = panel top-left, w = panel width, art height 132
function heroTariffs(x: number, y: number, w: number): void {
  const h = 132;
  sky(x, y, w, 78);
  sun(x + w - 34, y + 22, 13);
  cloud(x + 18, y + 16, 1); cloud(x + w - 120, y + 44, 1);
  // sea
  rect(x, y + 78, w, h - 78, [52, 140, 190]);
  rect(x, y + 78, w, 4, [120, 200, 235]);
  // container ship: hull + stacked colourful containers + bridge
  const sx = x + 14, sy = y + 52;
  rect(sx + 8, sy + 44, w - 60, 16, [30, 40, 60]); // hull
  tri(sx + w - 52, sy + 44, sx + w - 28, sy + 44, sx + w - 52, sy + 60, [30, 40, 60]);
  const cols: RGB[] = [[198, 32, 32], [255, 196, 66], [38, 92, 168], [46, 125, 50], [230, 120, 40], [120, 60, 160]];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 7; c++)
      rect(sx + 10 + c * 30, sy + 14 + r * 10 - (r === 2 ? 0 : 0), 28, 9, cols[(r * 7 + c) % 6]);
  rect(sx + w - 82, sy - 6, 26, 50, [245, 245, 245]); // bridge tower
  rect(sx + w - 82, sy - 6, 26, 6, RED);
  for (let r = 0; r < 3; r++) rect(sx + w - 78, sy + 2 + r * 12, 18, 6, [90, 160, 210]);
  // big tariff chart board on the dock, left foreground
  rect(x + 8, y + 92, 66, 36, [255, 255, 255]);
  rect(x + 8, y + 92, 66, 36, [0, 0, 0]); // placeholder outline replaced below
  rect(x + 9, y + 93, 64, 34, [255, 255, 255]);
  drawText(x + 14, y + 96, "20%", 2, RED, true);
  rect(x + 14, y + 112, 54, 3, RED);
  drawText(x + 14, y + 117, "TARIFF", 1, INK, true);
  // dock crane
  line(x + w - 46, y + 78, x + w - 46, y + 18, [240, 200, 40]);
  line(x + w - 46, y + 18, x + w - 8, y + 18, [240, 200, 40]);
  line(x + w - 20, y + 18, x + w - 20, y + 40, [240, 200, 40]);
  rect(x + w - 24, y + 40, 9, 8, [240, 200, 40]);
  // waves
  for (let i = 0; i < 5; i++) { hline(x + 30 + i * 52, x + 58 + i * 52, y + 118, [200, 235, 250]); }
}

// ---------- HERO 2: Kuwait drone strike — bright desert air-defence station ----------
function heroKuwait(x: number, y: number, w: number): void {
  const h = 132;
  sky(x, y, w, 84);
  sun(x + 30, y + 20, 14);
  cloud(x + w - 110, y + 18, 1); cloud(x + 90, y + 40, 1);
  // desert ground
  rect(x, y + 84, w, h - 84, SAND);
  rect(x, y + 84, w, 3, [214, 178, 110]);
  // distant dunes
  poly([[x, y + 84], [x + 60, y + 66], [x + 130, y + 84]], [228, 196, 128]);
  poly([[x + w - 140, y + 84], [x + w - 70, y + 64], [x + w, y + 84]], [228, 196, 128]);
  poly([[x + 140, y + 84], [x + 190, y + 72], [x + 240, y + 84]], [228, 196, 128]);
  // rocks and bushes fill the empty sand
  circle(x + 60, y + 118, 3, [150, 140, 125]);
  rect(x + 286, y + 120, 9, 4, [150, 140, 125]);
  circle(x + 40, y + 116, 4, [120, 150, 80]); circle(x + 47, y + 118, 3, [120, 150, 80]);
  circle(x + 316, y + 120, 4, [120, 150, 80]);
  // radar tower left: mast + big dish
  rect(x + 34, y + 44, 8, 42, [90, 96, 100]);
  circle(x + 38, y + 38, 20, [245, 245, 245]);
  ring(x + 38, y + 38, 20, 2, [120, 120, 120]);
  line(x + 22, y + 24, x + 54, y + 52, [120, 120, 120]);
  line(x + 54, y + 24, x + 22, y + 52, [120, 120, 120]);
  // second smaller dish
  rect(x + 84, y + 62, 6, 24, [90, 96, 100]);
  circle(x + 87, y + 58, 12, [245, 245, 245]);
  ring(x + 87, y + 58, 12, 2, [120, 120, 120]);
  // Kuwait Towers, right edge: main tower with two spheres + shorter tower
  rect(x + w - 50, y + 40, 5, 44, [120, 140, 160]);
  circle(x + w - 47, y + 56, 10, [40, 120, 170]);
  ring(x + w - 47, y + 56, 10, 1, [255, 255, 255]);
  circle(x + w - 47, y + 42, 6, [40, 120, 170]);
  line(x + w - 47, y + 36, x + w - 47, y + 40, [120, 140, 160]);
  rect(x + w - 28, y + 56, 4, 28, [120, 140, 160]);
  circle(x + w - 26, y + 62, 7, [40, 120, 170]);
  // thick smoke column rising from the blast
  circle(x + 150, y + 80, 13, [150, 150, 150]);
  circle(x + 142, y + 64, 15, [170, 170, 170]);
  circle(x + 154, y + 48, 12, [190, 190, 190]);
  circle(x + 146, y + 34, 9, [205, 205, 205]);
  // big explosion: fireball, flame tongues, flying debris
  circle(x + 150, y + 94, 14, [240, 110, 30]);
  circle(x + 158, y + 96, 11, [240, 140, 40]);
  circle(x + 146, y + 98, 9, [255, 196, 66]);
  tri(x + 138, y + 96, x + 150, y + 96, x + 144, y + 74, [255, 180, 40]);
  tri(x + 152, y + 96, x + 164, y + 96, x + 160, y + 78, [255, 200, 80]);
  rect(x + 126, y + 76, 4, 3, DARK); rect(x + 174, y + 70, 4, 3, DARK);
  rect(x + 138, y + 66, 3, 3, [90, 60, 40]); rect(x + 168, y + 82, 3, 3, DARK);
  // big drones in the bright sky (quadcopters ~2.5x the old size, with motion trails)
  const drone = (dx: number, dy: number) => {
    hline(dx - 36, dx - 16, dy, [200, 210, 220]);
    hline(dx - 28, dx - 16, dy + 7, [215, 225, 232]);
    rect(dx - 13, dy - 4, 26, 8, DARK);
    rect(dx - 18, dy - 8, 14, 3, DARK); rect(dx + 4, dy - 8, 14, 3, DARK);
    rect(dx - 18, dy + 5, 14, 3, DARK); rect(dx + 4, dy + 5, 14, 3, DARK);
    circle(dx, dy + 7, 3, [40, 40, 40]);
  };
  drone(x + 155, y + 26); drone(x + 215, y + 48); drone(x + 105, y + 16);
  // technicians: one pointing at the sky, the rest watching; hard hats on two
  person(x + 118, y + 98, 1, [60, 90, 60], [210, 170, 130], [60, 60, 60]);
  circle(x + 118, y + 93, 5, [240, 200, 40]);
  person(x + 192, y + 96, 1, [60, 90, 60], [210, 170, 130], [60, 60, 60]);
  line(x + 186, y + 103, x + 176, y + 88, [60, 90, 60]);
  person(x + 210, y + 97, 1, [90, 60, 60], [190, 150, 115], [50, 50, 50]);
  person(x + 228, y + 96, 1, [40, 80, 140], [200, 160, 120], [50, 50, 50]);
  circle(x + 228, y + 91, 5, [240, 200, 40]);
  person(x + 248, y + 98, 1, [200, 120, 40], [210, 170, 130], [60, 60, 60]);
}

// ---------- HERO 3: Black Friday — bright crowded shopfront ----------
function heroBlackFriday(x: number, y: number, w: number): void {
  const h = 132;
  sky(x, y, w, 60);
  sun(x + w - 30, y + 18, 12);
  // shop building
  rect(x, y + 46, w, 86, [245, 235, 220]);
  rect(x, y + 46, w, 8, [180, 40, 40]);
  // striped awning
  for (let i = 0; i < 10; i++) rect(x + i * 33, y + 54, 17, 14, i % 2 ? [255, 255, 255] : RED);
  rect(x, y + 68, w, 3, DARK);
  // big SALE sign
  rect(x + w / 2 - 52, y + 8, 104, 30, [255, 210, 40]);
  rect(x + w / 2 - 52, y + 8, 104, 30, [0, 0, 0]);
  rect(x + w / 2 - 50, y + 10, 100, 26, [255, 210, 40]);
  drawText(x + w / 2 - 40, y + 14, "SALE", 3, RED, true);
  // shop windows with goods
  rect(x + 12, y + 76, 70, 34, [150, 200, 235]);
  rect(x + 12, y + 76, 70, 34, [0, 0, 0]);
  rect(x + 13, y + 77, 68, 32, [150, 200, 235]);
  rect(x + 22, y + 86, 16, 16, [255, 120, 120]); rect(x + 44, y + 84, 14, 18, [120, 200, 120]);
  rect(x + 62, y + 88, 12, 14, [255, 200, 80]);
  rect(x + w - 82, y + 76, 70, 34, [150, 200, 235]);
  rect(x + w - 82, y + 76, 70, 34, [0, 0, 0]);
  rect(x + w - 81, y + 77, 68, 32, [150, 200, 235]);
  rect(x + w - 72, y + 86, 16, 16, [120, 120, 255]); rect(x + w - 50, y + 84, 14, 18, [255, 150, 200]);
  // door centre
  rect(x + w / 2 - 22, y + 76, 44, 34, [120, 80, 50]);
  rect(x + w / 2 - 18, y + 80, 36, 30, [90, 160, 210]);
  // crowd of shoppers with bags, bright clothes
  const shirts: RGB[] = [[198, 32, 32], [38, 92, 168], [46, 125, 50], [230, 120, 40], [120, 60, 160], [0, 140, 140]];
  const skins: RGB[] = [[235, 200, 165], [210, 170, 130], [190, 150, 115], [245, 215, 180]];
  for (let i = 0; i < 9; i++) {
    const px0 = x + 16 + i * 34;
    person(px0, y + 96, 1, shirts[i % 6], skins[i % 4], [50, 50, 60]);
    if (i % 2 === 0) bag(px0 + 8, y + 106, shirts[(i + 2) % 6]);
  }
}

// ---------- small tile scenes (64x64 box at x,y) ----------
function tileUK(x: number, y: number): void {
  sky(x, y, 64, 64);
  rect(x, 0 + y + 40, 64, 24, [120, 180, 120]); // green
  rect(x + 26, y + 12, 12, 44, [180, 160, 120]); // Big Ben tower
  tri(x + 24, y + 12, x + 40, y + 12, x + 32, y + 2, [60, 90, 60]);
  circle(x + 32, y + 20, 5, [255, 255, 255]);
  line(x + 32, y + 20, x + 32, y + 16, INK); line(x + 32, y + 20, x + 35, y + 20, INK);
  rect(x + 44, y + 34, 16, 22, [200, 170, 130]);
  rect(x + 4, y + 44, 16, 12, [200, 170, 130]);
}
function tileECB(x: number, y: number): void {
  sky(x, y, 64, 64);
  rect(x, y + 44, 64, 20, [150, 150, 150]);
  rect(x + 10, y + 18, 44, 28, [220, 220, 215]); // bank
  tri(x + 6, y + 18, x + 58, y + 18, x + 32, y + 6, [120, 120, 120]);
  for (let i = 0; i < 4; i++) rect(x + 14 + i * 10, y + 24, 5, 22, [160, 160, 155]);
  drawText(x + 24, y + 48, "EU", 1, NAVY, true);
  circle(x + 50, y + 10, 7, SUN);
}
function tileGermany(x: number, y: number): void {
  sky(x, y, 64, 64);
  rect(x, y + 40, 64, 24, [140, 140, 140]);
  rect(x + 6, y + 26, 26, 18, [200, 80, 60]); // factory
  rect(x + 36, y + 30, 20, 14, [200, 80, 60]);
  rect(x + 12, y + 14, 5, 14, [90, 90, 90]);
  rect(x + 44, y + 18, 5, 14, [90, 90, 90]);
  circle(x + 52, y + 10, 6, [200, 200, 200]);
  // German flag stripes on a pole
  line(x + 8, y + 44, x + 8, y + 4, DARK);
  rect(x + 8, y + 6, 16, 4, [0, 0, 0]); rect(x + 8, y + 10, 16, 4, RED); rect(x + 8, y + 14, 16, 4, SUN);
}
function tileNKorea(x: number, y: number): void {
  sky(x, y, 64, 64);
  rect(x, y + 46, 64, 18, [110, 140, 110]);
  // missile on launcher, tipped up
  rect(x + 14, y + 46, 36, 6, [80, 80, 80]);
  line(x + 32, y + 46, x + 32, y + 16, [120, 120, 120]);
  rect(x + 29, y + 8, 6, 34, [220, 220, 220]);
  tri(x + 29, y + 8, x + 35, y + 8, x + 32, y + 0, RED);
  rect(x + 29, y + 22, 6, 4, RED);
  // red pause sign
  circle(x + 50, y + 14, 9, RED);
  rect(x + 44, y + 12, 12, 4, [255, 255, 255]);
}
function tileIndia(x: number, y: number): void {
  sky(x, y, 64, 64);
  rect(x, y + 46, 64, 18, [200, 180, 140]);
  rect(x + 18, y + 28, 28, 18, [240, 230, 210]); // dome building
  circle(x + 32, y + 28, 10, [240, 230, 210]);
  rect(x + 30, y + 14, 4, 6, [240, 230, 210]);
  rect(x + 6, y + 36, 8, 10, [240, 230, 210]); rect(x + 50, y + 36, 8, 10, [240, 230, 210]);
  // two flags
  line(x + 12, y + 46, x + 12, y + 20, DARK); rect(x + 12, y + 20, 12, 7, [255, 150, 50]);
  line(x + 52, y + 46, x + 52, y + 20, DARK); rect(x + 40, y + 20, 12, 7, [200, 40, 40]);
}
function tileMyanmar(x: number, y: number): void {
  sky(x, y, 64, 64);
  rect(x, y + 44, 64, 20, [150, 150, 150]);
  rect(x + 12, y + 20, 40, 26, [225, 220, 205]); // court
  tri(x + 8, y + 20, x + 56, y + 20, x + 32, y + 8, [140, 140, 140]);
  for (let i = 0; i < 4; i++) rect(x + 16 + i * 9, y + 26, 4, 20, [170, 170, 165]);
  // scales of justice above
  line(x + 32, y + 8, x + 32, y + 2, INK);
  line(x + 22, y + 4, x + 42, y + 4, INK);
  tri(x + 20, y + 4, x + 24, y + 4, x + 22, y + 10, INK);
  tri(x + 40, y + 4, x + 44, y + 4, x + 42, y + 10, INK);
}
function tileEbola(x: number, y: number): void {
  sky(x, y, 64, 64);
  rect(x, y + 44, 64, 20, [140, 170, 120]);
  // medical tent
  tri(x + 6, y + 44, x + 58, y + 44, x + 32, y + 16, [245, 245, 245]);
  rect(x + 28, y + 36, 8, 8, RED);
  rect(x + 30, y + 32, 4, 16, RED);
  rect(x + 24, y + 38, 16, 4, RED);
  // cross sign on tent
  rect(x + 29, y + 20, 6, 6, RED);
  person(x + 12, y + 34, 1, [255, 255, 255], [190, 150, 115], [60, 60, 60]);
  person(x + 52, y + 34, 1, [255, 255, 255], [210, 170, 130], [60, 60, 60]);
}
function tileGDP(x: number, y: number): void {
  sky(x, y, 64, 64);
  rect(x, y + 44, 64, 20, [200, 200, 200]);
  // bar chart
  rect(x + 8, y + 34, 8, 10, BLUE); rect(x + 20, y + 28, 8, 16, BLUE);
  rect(x + 32, y + 20, 8, 24, RED); rect(x + 44, y + 30, 8, 14, BLUE);
  line(x + 6, y + 44, x + 58, y + 44, INK);
  // magnifier
  ring(x + 40, y + 14, 10, 2, INK);
  line(x + 48, y + 22, x + 56, y + 30, INK);
}
function tileFootball(x: number, y: number): void {
  // green pitch, goal, ball
  rect(x, y, 64, 64, [70, 160, 70]);
  rect(x, y + 8, 64, 3, [255, 255, 255]);
  rect(x, y + 52, 64, 3, [255, 255, 255]);
  rect(x + 6, y + 14, 4, 30, [255, 255, 255]);
  rect(x + 6, y + 14, 24, 4, [255, 255, 255]);
  rect(x + 6, y + 40, 24, 4, [255, 255, 255]);
  circle(x + 44, y + 32, 7, [255, 255, 255]);
  circle(x + 42, y + 30, 2, INK); circle(x + 46, y + 34, 2, INK);
  person(x + 52, y + 34, 1, [255, 255, 255], [210, 170, 130], [20, 60, 140]);
}
function tileNZ(x: number, y: number): void {
  sky(x, y, 64, 64);
  rect(x, y + 44, 64, 20, [120, 170, 120]);
  // beehive parliament (round tower)
  rect(x + 20, y + 16, 24, 30, [210, 200, 180]);
  for (let r = 0; r < 4; r++) rect(x + 20, y + 18 + r * 7, 24, 2, [160, 150, 130]);
  tri(x + 18, y + 16, x + 46, y + 16, x + 32, y + 6, [160, 150, 130]);
  // ballot box
  rect(x + 46, y + 34, 14, 12, [200, 60, 60]);
  rect(x + 48, y + 30, 10, 4, [255, 255, 255]);
  rect(x + 6, y + 34, 10, 12, [60, 90, 180]);
}

// ---------- world map (relative coords in a 692x110 box at mx,my) ----------
// Map box is 692x110: x = (lon+180)*692/360, y = 55-lat*110/180 (equator y=55).
// Coastlines are simplified but geographically placed: clear Atlantic gap
// between the Americas (ends x~244) and Europe/Africa (starts x~312).
const CONTINENTS: number[][][] = [
  // North America: Alaska notch, Hudson Bay bite, Florida, Mexico taper
  [[23,15],[48,12],[115,12],[150,14],[183,17],[205,19],[231,21],[244,26],[232,28],[215,27],[202,31],[196,35],[190,40],[188,38],[182,36],[173,37],[168,40],[159,43],[186,50],[194,50],[190,46],[175,44],[160,44],[144,41],[131,38],[124,35],[121,35],[108,26],[95,22],[60,18],[35,16]],
  // Greenland
  [[240,8],[280,4],[305,8],[300,14],[270,18],[245,15]],
  // South America: wide north coast, Brazil bulge, taper to the tip
  [[198,50],[227,49],[246,52],[262,55],[279,60],[272,70],[255,80],[235,87],[219,89],[210,80],[211,67],[205,58],[192,58],[192,53]],
  // Britain
  [[340,18],[352,18],[350,26],[342,26]],
  // Europe: Iberia, Scandinavia, Mediterranean south edge
  [[328,32],[328,29],[335,26],[342,24],[350,22],[360,20],[365,20],[372,16],[381,13],[395,12],[404,12],[415,15],[423,18],[423,28],[410,30],[400,32],[390,32],[385,34],[378,31],[368,31],[355,33],[345,33],[335,33]],
  // Africa: west bulge, east coast, southern taper
  [[335,34],[365,32],[390,33],[408,36],[425,40],[444,48],[438,55],[423,58],[415,65],[413,67],[400,72],[384,76],[375,72],[369,66],[363,58],[363,53],[350,50],[330,48],[313,46],[313,37],[322,35]],
  // Madagascar
  [[434,62],[440,62],[440,70],[434,70]],
  // Asia: Turkey/Levant west edge, Arabia, India, SE Asia, Pacific coast, Arctic north
  [[396,32],[410,26],[425,22],[440,16],[461,12],[500,10],[538,9],[600,9],[650,9],[692,10],[692,15],[673,15],[640,24],[619,28],[600,32],[590,34],[581,37],[577,40],[560,45],[548,49],[538,51],[534,45],[529,43],[523,45],[515,42],[500,50],[484,43],[477,41],[457,41],[452,44],[444,48],[436,44],[428,46],[420,42],[412,38],[404,40],[400,36]],
  // Indonesia islands
  [[530,54],[560,52],[600,54],[615,58],[600,62],[560,62],[535,60]],
  // Australia
  [[565,62],[590,62],[619,62],[632,66],[640,72],[634,78],[615,78],[600,76],[594,75],[580,74],[567,75],[563,68]],
  // New Zealand
  [[678,74],[684,72],[686,78],[682,82],[677,78]],
];
// [discX, discY, trueX, trueY, label] — true spots from real lat/lon on the
// same projection as CONTINENTS; discs staggered so none overlap.
const PINS: [number, number, number, number, string][] = [
  [176, 16, 198, 31, "WASHINGTON - TARIFFS"],
  [328, 12, 346, 24, "LONDON - MIGRATION"],
  [366, 10, 363, 24, "FRANKFURT - ECB"],
  [398, 48, 412, 36, "GAZA - STRIKES"],
  [462, 20, 438, 37, "KUWAIT - DRONE ATTACK"],
  [612, 44, 588, 31, "PYONGYANG - AID HALT"],
  [488, 66, 494, 38, "NEW DELHI - TRADE DEAL"],
  [574, 64, 550, 42, "HANOI - TRUMP TOWER"],
  [528, 56, 531, 43, "NAYPYIDAW - ICJ REFUSAL"],
  [350, 63, 375, 58, "KINSHASA - EBOLA"],
  [147, 57, 156, 43, "MEXICO CITY - LIGA MX"],
  [664, 92, 682, 80, "WELLINGTON - NZ VOTE"],
];
function drawMap(mx: number, my: number): void {
  rect(mx, my, 692, 110, SEA);
  // graticule
  for (let gx = 0; gx <= 692; gx += 86) vline(mx + gx, my, my + 110, [200, 228, 242]);
  hline(mx, mx + 692, my + 55, [200, 228, 242]);
  for (const c of CONTINENTS) poly(c.map(p => [mx + p[0], my + p[1]]), LAND);
  // pins: leader line + red dot at true spot + numbered disc
  for (let i = 0; i < PINS.length; i++) {
    const [dx, dy, tx, ty] = PINS[i];
    line(mx + dx, my + dy, mx + tx, my + ty, RED);
    circle(mx + tx, my + ty, 2, RED);
    circle(mx + dx, my + dy, 8, RED);
    ring(mx + dx, my + dy, 8, 1, [255, 255, 255]);
    const n = String(i + 1);
    drawText(mx + dx - (n.length === 1 ? 3 : 6), my + dy - 4, n, 1, [255, 255, 255], true);
  }
}

// ---------- content ----------
const REGIONS: [string, number, RGB][] = [
  ["EUR", 7, [38, 92, 168]], ["ME", 7, [198, 32, 32]], ["ASI", 6, [230, 120, 40]],
  ["AFR", 4, [46, 125, 50]], ["AME", 9, [120, 60, 160]], ["OCE", 4, [0, 140, 140]],
  ["WLD", 6, [120, 120, 118]],
];
const NUMBERS: [string, string][] = [
  ["14", "PARTNERS HIT BY NEW US TARIFFS"],
  ["77,000", "UK NET MIGRATION, LOWEST SINCE 1997"],
  ["20%", "TOP TARIFF RATE ON CHINESE GOODS"],
  ["2", "ITALIANS KILLED IN KUWAIT DRONE STRIKE"],
  ["11,613", "EBOLA CASES IN DR CONGO, WHO 17 NOV"],
  ["944,000", "UK MIGRATION PEAK, IN 2023"],
];
const HEROES: { draw: (x: number, y: number, w: number) => void; head: string; sub: string }[] = [
  { draw: heroTariffs, head: "TRUMP'S NEW TARIFF BLITZ HITS 14 PARTNERS",
    sub: "China faces 20%, up to 40% if the truce lapses." },
  { draw: heroKuwait, head: "DRONES KILL TWO IN KUWAIT AS IRAN IS BLAMED",
    sub: "Italian technicians die; Tehran denies any role." },
  { draw: heroBlackFriday, head: "BLACK FRIDAY CROWDS HIT THE SHOPS",
    sub: "Stores open at dawn; sales run to Cyber Monday." },
];
const GRID: { draw: (x: number, y: number) => void; head: string; text: string }[] = [
  { draw: tileUK, head: "UK MIGRATION FALLS TO 77,000", text: "Lowest since 1997 as arrivals drop; 738,000 in, 661,000 out." },
  { draw: tileECB, head: "DE COS TO LEAD THE ECB", text: "Crisis veteran, 55, takes over from Lagarde in February." },
  { draw: tileGermany, head: "GERMANY FACES TWO HARD YEARS", text: "DIW warns of more Trump tariff pain; growth seen above 1%." },
  { draw: tileNKorea, head: "PYONGYANG HALTS MISSILE AID", text: "KN-23 shipments paused in a row over Seoul; 8,500 troops stay." },
  { draw: tileIndia, head: "INDIA-US TRADE DEAL NEARLY DONE", text: "Minister Goyal says talks are close; 17% tariff cap if signed." },
  { draw: tileMyanmar, head: "MYANMAR REJECTS ICJ RULING", text: "Min Aung Hlaing rejects parts of the Hague verdict of 19 Nov." },
  { draw: tileEbola, head: "EBOLA CASES PASS 11,600 IN CONGO", text: "WHO counts 11,613 cases, 5,678 dead, as of 17 Nov; fighting disrupts aid." },
  { draw: tileGDP, head: "TRUMP DEMANDS PROBE OF GDP DATA", text: "Calls pre-midterm growth figures 'fake' without evidence." },
  { draw: tileFootball, head: "PACHUCA 2-1 GUADALAJARA", text: "Liga MX quarter-final, leg one; Sao Paulo beat Remo 3-1." },
  { draw: tileNZ, head: "NZ COALITION ONE SEAT SHORT", text: "Luxon preferred for a second term as PM; no majority yet." },
];
const ALSO: string[] = [
  "FRANCE FAILS TO AGREE 2027 SOCIAL SECURITY BUDGET",
  "SPAIN HEADS TO ELECTIONS AS IMMIGRATION FEARS GROW",
  "SWEDEN SUMMONS RUSSIAN ENVOY OVER AIRSPACE BREACH",
  "UK CONTACTS 100,000 VETERANS OVER MILITARY READINESS",
  "IRAN DENIES KUWAIT STRIKE, CALLS IT A \"FALSE FLAG\"",
  "ISRAELI STRIKES DEMOLISH 5 GAZA FLATS, FAMILIES FLEE",
  "HAMAS WEIGHS RESPONSE TO ESCALATING ISRAELI STRIKES",
  "HOUTHIS WARN OF MORE THREATS TO RED SEA SHIPPING",
  "IRAQ AND TURKEY PLAN 2027 LAUNCH FOR DEVELOPMENT ROAD",
  "KNESSET ADVANCES BILL FOR OCT 7 INQUIRY PANEL",
  "TRUMP TOWER PLANNED IN HANOI, PARTNERS SAY",
  "ILLEGAL GOLD MINE FLOOD KILLS 13 IN INDONESIA",
  "TAIWAN PLANS DRONE LINK TO CENTRAL EUROPE",
  "SUDAN ARMY SAYS IT DOWNED A DRONE IN KORDOFAN",
  "RUSSIAN FLEET TURNED BACK OFF LIBYA AFTER STRIKES",
  "FIGHTING DISRUPTS EBOLA AID IN EAST CONGO",
  "THANKSGIVING CHAOS: 800,000+ LOSE POWER IN THE US",
  "MEXICO PRESSES MADRID OVER DEPORTED ACTRESS",
  "SAO PAULO BEAT REMO 3-1 IN BRAZIL",
  "TRUMP URGES PUTIN TO HALT HOSTILITIES IN EUROPE",
  "US APPROVES $621.9M MILITARY AID FOR UKRAINE",
  "LUXON PREFERRED FOR SECOND TERM AS NZ PM",
  "PNG FAMILY-SIZE POLICY: THE NUMBERS BEHIND IT",
  "ADVOCATE'S PARTNER ASKS ALBANESE TO WIN FREEDOM",
  "UN FORECASTS ZERO GROWTH IN MARITIME TRADE",
  "WORLD STOCKS FALL AS TARIFFS RATTLE MARKETS",
  "QUANTUM DRONE SETS 727 KM/H SPEED RECORD",
  "G20 IN FLORIDA: TRUMP UNSURE PUTIN WILL ATTEND",
  "MUSK PLEDGES 2 SPACEX SHARES FOR EVERY US CHILD",
  "AI SURGE FADES AS MARKETS SLIDE",
];
const CLOCK: [string, string][] = [
  ["01:00", "Pachuca 2-1 Guadalajara"],
  ["09:00", "NK halts missile aid"],
  ["09:30", "UK migration 77,000"],
  ["11:00", "Black Friday doors open"],
  ["17:00", "Kuwait strike kills two"],
  ["20:00", "Milan 4-2, Bournemouth 2-1"],
];

// ---------- page ----------
// ---------- page ----------
// Vertical budget (1024): masthead 0-64, count 64-94, numbers 98-178,
// heroes 186-376, grid 384-570, map 576-706, also-on 714-944,
// clock 946-990, footer 992-1024.
function build(): void {
  rect(0, 0, W, H, PAPER);
  // masthead
  rect(0, 0, W, 64, NAVY);
  drawText(14, 8, "THE WORLD IN ONE DAY", 4, [255, 255, 255], true);
  drawText(14, 42, "FRIDAY 27 NOVEMBER 2026 - THE DAY'S NEWS IN ONE PICTURE", 2, [255, 210, 40], true);
  drawText(1024 - 14 - textWidth("NO. 27", 2), 42, "NO. 27", 2, [255, 255, 255], true);
  // count header + region counts on one line, bar below
  drawText(8, 68, "43 STORIES - 7 REGIONS - ONE DAY", 2, INK, true);
  let rx = 1024 - 8;
  for (let i = REGIONS.length - 1; i >= 0; i--) {
    const [name, n, col] = REGIONS[i];
    const s = name + " " + n;
    rx -= textWidth(s, 1);
    drawText(rx, 71, s, 1, col, true);
    rx -= 12;
  }
  let bx = 8;
  const total = 43;
  for (const [name, n, col] of REGIONS) {
    const seg = Math.round((n / total) * (W - 16));
    rect(bx, 86, seg, 8, col);
    bx += seg;
  }
  // Day in Numbers
  drawText(8, 98, "THE DAY IN NUMBERS", 2, RED, true);
  const bw = Math.floor((W - 16 - 5 * 6) / 6);
  for (let i = 0; i < 6; i++) {
    const x = 8 + i * (bw + 6);
    rect(x, 116, bw, 62, [255, 255, 255]);
    rect(x, 116, bw, 62, [0, 0, 0]);
    rect(x + 1, 117, bw - 2, 60, [255, 255, 255]);
    const [num, lab] = NUMBERS[i];
    drawText(x + 6, 122, num, 3, NAVY, true);
    textBlock(x + 6, 146, lab, bw - 12, 1, INK, 10);
  }
  // heroes
  const hw = 330, hx = [8, 347, 686];
  for (let i = 0; i < 3; i++) {
    const x = hx[i];
    rect(x, 186, hw, 190, [255, 255, 255]);
    rect(x, 186, hw, 190, [0, 0, 0]);
    rect(x + 1, 187, hw - 2, 188, [255, 255, 255]);
    HEROES[i].draw(x + 1, 187, hw - 2);
    textBlock(x + 6, 324, HEROES[i].head, hw - 12, 2, INK, 16, true);
    drawText(x + 6, 358, HEROES[i].sub, 1, DARK);
  }
  // grid: 10 tiles, 2 rows x 5 cols
  for (let i = 0; i < 10; i++) {
    const col = i % 5, row = Math.floor(i / 5);
    const x = 8 + col * 204, y = 384 + row * 96;
    rect(x, y, 200, 90, [255, 255, 255]);
    rect(x, y, 200, 90, [0, 0, 0]);
    rect(x + 1, y + 1, 198, 88, [255, 255, 255]);
    textBlock(x + 6, y + 4, GRID[i].head, 188, 1, INK, 9, true);
    GRID[i].draw(x + 4, y + 22);
    textBlock(x + 72, y + 24, GRID[i].text, 124, 1, DARK, 10);
  }
  // map
  drawText(8, 576, "WHERE IT HAPPENED", 2, RED, true);
  drawMap(8, 596);
  // map key, 2 columns x 6 rows
  for (let i = 0; i < 12; i++) {
    const col = Math.floor(i / 6), row = i % 6;
    const x = 712 + col * 156, y = 600 + row * 18;
    circle(x + 7, y + 5, 7, RED);
    const n = String(i + 1);
    drawText(x + 7 - (n.length === 1 ? 3 : 6), y + 1, n, 1, [255, 255, 255], true);
    drawText(x + 18, y + 1, PINS[i][4], 1, INK);
  }
  // Also on 27 November
  drawText(8, 714, "ALSO ON 27 NOVEMBER", 2, RED, true);
  for (let i = 0; i < 30; i++) {
    const col = Math.floor(i / 15), row = i % 15;
    const x = 8 + col * 508, y = 734 + row * 14;
    drawText(x, y, String(i + 1) + ".", 1, RED, true);
    drawText(x + 22, y, ALSO[i], 1, INK);
  }
  // By the Clock — one short line per entry, room to breathe above the footer
  drawText(8, 938, "BY THE CLOCK - UTC", 2, RED, true);
  const cw = Math.floor((W - 16) / 6);
  for (let i = 0; i < 6; i++) {
    const x = 8 + i * cw;
    drawText(x, 956, CLOCK[i][0], 1, RED, true);
    textBlock(x, 966, CLOCK[i][1], cw - 4, 1, INK, 9);
  }
  // footer
  rect(0, 992, W, 32, NAVY);
  drawText(8, 996, "SOURCES: REUTERS, AP, AFP, BBC, AL JAZEERA, BLOOMBERG, WHO", 1, [255, 255, 255]);
  drawText(8, 1006, "DATE CHECK: EVERY STORY HAPPENED, OR WAS FIRST REPORTED, ON 27 NOV 2026 (UTC);", 1, [200, 210, 225]);
  drawText(8, 1016, "LEADS FIRST REPORTED 26 NOV BUT HEADLINING THE 27 NOV PAPERS COUNT. SPORTS SCORES CHECKED AGAINST TWO SOURCES.", 1, [200, 210, 225]);
}

function main(): void {
  build();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  fs.mkdirSync(outDir, { recursive: true });
  const png = encodePNG();
  fs.writeFileSync(path.join(outDir, "entry.png"), png);
  console.log("wrote " + path.join(outDir, "entry.png") + " " + png.length + " bytes");
}
main();
