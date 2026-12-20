#!/usr/bin/env node
// Renders every profile card twice (light + dark) into profile/cards/ and writes README.md.
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import subsetFont from "subset-font";
import * as SI from "simple-icons";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const cardsDir = path.join(__dirname, "cards");
const dataPath = path.join(__dirname, "data", "github.json");

const config = JSON.parse(await fs.readFile(path.join(__dirname, "config.json"), "utf8"));

// ---------------------------------------------------------------- utilities
const r = (n) => Math.round(n * 100) / 100;
const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seedOf(s) {
  let h = 2166136261;
  for (const ch of String(s)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbToHex = (a) => "#" + a.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const mix = (a, b, t) => {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(A.map((v, i) => v + (B[i] - v) * t));
};
// 7 shades (empty -> full) interpolated from the 5 theme stops.
function ramp(squares) {
  const out = [];
  for (let i = 0; i < 7; i++) {
    const t = (i / 6) * (squares.length - 1);
    const k = Math.min(squares.length - 2, Math.floor(t));
    out.push(mix(squares[k], squares[k + 1], t - k));
  }
  return out;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmtDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00Z");
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
};
const isoDay = (d) => d.toISOString().slice(0, 10);
const days = (n) => `${n} day${n === 1 ? "" : "s"}`;

// ---------------------------------------------------------------- font
const fontBuf = await fs.readFile(path.resolve(root, config.font.path));
const fontCache = new Map();
async function fontFaceCss(chars) {
  const set = [...new Set((" " + chars).split(""))].sort().join("");
  if (fontCache.has(set)) return fontCache.get(set);
  let css;
  try {
    const buf = await subsetFont(fontBuf, set, { targetFormat: "woff2" });
    css = `@font-face{font-family:'JBM';src:url(data:font/woff2;base64,${buf.toString("base64")}) format('woff2');font-weight:400;font-style:normal;font-display:block}`;
  } catch {
    const buf = await subsetFont(fontBuf, set, { targetFormat: "woff" });
    css = `@font-face{font-family:'JBM';src:url(data:font/woff;base64,${buf.toString("base64")}) format('woff');font-weight:400;font-style:normal;font-display:block}`;
  }
  fontCache.set(set, css);
  return css;
}
function textFromSvg(body) {
  const parts = [...body.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]*>/g, ""));
  return parts
    .join(" ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

// ---------------------------------------------------------------- data
function computeStreaks(days) {
  let longest = { length: 0, start: null, end: null };
  let run = 0;
  let runStart = null;
  for (const d of days) {
    if (d.contributionCount > 0) {
      if (run === 0) runStart = d.date;
      run++;
      if (run > longest.length) longest = { length: run, start: runStart, end: d.date };
    } else {
      run = 0;
      runStart = null;
    }
  }
  let current = { length: 0, start: null, end: null };
  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i];
    if (d.contributionCount > 0) {
      if (current.length === 0) current.end = d.date;
      current.start = d.date;
      current.length++;
    } else if (i === days.length - 1) {
      continue;
    } else break;
  }
  return { longest, current };
}

function sampleData() {
  const rnd = mulberry32(seedOf("sample-github-data"));
  const today = new Date();
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - 364 - start.getUTCDay());
  const weeks = [];
  let total = 0;
  const allDays = [];
  for (let w = 0; w < 53; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + w * 7 + d);
      const future = date > today;
      const wd = date.getUTCDay();
      let count = 0;
      if (!future) {
        const base = wd === 0 || wd === 6 ? rnd() * 3 : rnd() * 7;
        count = Math.floor(base);
        if (rnd() < 0.2) count = 0;
        if (rnd() < 0.05) count += Math.floor(rnd() * 8);
      }
      const day = { date: isoDay(date), contributionCount: count };
      contributionDays.push(day);
      allDays.push(day);
      total += count;
    }
    weeks.push({ contributionDays });
  }
  const streaks = computeStreaks(allDays.filter((d) => d.date <= isoDay(today)));
  return {
    isSample: true,
    stats: { commits: 640, prs: 38, issues: 21, stars: 47, repos: 12 },
    languages: [
      { name: "JavaScript", size: 42000, color: "#F1E05A" },
      { name: "PHP", size: 30000, color: "#4F5D95" },
      { name: "Python", size: 18000, color: "#3572A5" },
      { name: "Vue", size: 12000, color: "#41B883" },
      { name: "CSS", size: 6000, color: "#563D7C" },
      { name: "HTML", size: 4000, color: "#E34C26" },
    ],
    calendar: { totalContributions: total, weeks },
    streaks,
  };
}

async function loadData() {
  try {
    return JSON.parse(await fs.readFile(dataPath, "utf8"));
  } catch {
    return sampleData();
  }
}
const data = await loadData();

// ---------------------------------------------------------------- avatar
async function loadAvatarLevels() {
  const N = config.avatar.gridSize || 40;
  const local = path.resolve(root, config.avatar.fallbackPath);
  let input;
  try {
    input = await fs.readFile(local);
  } catch {
    const res = await fetch(config.avatar.url);
    if (!res.ok) throw new Error(`avatar fetch failed: ${res.status}`);
    input = Buffer.from(await res.arrayBuffer());
  }
  const meta = await sharp(input).metadata();
  const w = meta.width;
  const h = meta.height;
  const zoom = config.avatar.cropZoom || 1;
  const side = Math.max(8, Math.min(w, h) / zoom);
  const left = Math.round(Math.min(w - side, Math.max(0, (w - side) / 2 + ((config.avatar.cropOffsetX || 0) * side) / 2)));
  const top = Math.round(Math.min(h - side, Math.max(0, (h - side) / 2 + ((config.avatar.cropOffsetY || 0) * side) / 2)));
  const { data: px, info } = await sharp(input)
    .extract({ left, top, width: Math.round(side), height: Math.round(side) })
    .resize(N, N, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  const samples = [];
  for (let x = 0; x < N; x++)
    for (const y of [0, N - 1]) {
      const i = (y * N + x) * ch;
      samples.push([px[i], px[i + 1], px[i + 2]]);
    }
  for (let y = 0; y < N; y++)
    for (const x of [0, N - 1]) {
      const i = (y * N + x) * ch;
      samples.push([px[i], px[i + 1], px[i + 2]]);
    }
  const bg = [0, 1, 2].map((k) => {
    const v = samples.map((s) => s[k]).sort((a, b) => a - b);
    return v[Math.floor(v.length / 2)];
  });
  const levels = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * ch;
      const rr = px[i];
      const gg = px[i + 1];
      const bb = px[i + 2];
      const dist = Math.hypot(rr - bg[0], gg - bg[1], bb - bg[2]);
      const lum = 0.2126 * rr + 0.7152 * gg + 0.0722 * bb;
      let lvl;
      if (dist < 52) lvl = 0;
      else lvl = 1 + Math.round(Math.pow(1 - lum / 255, 1.1) * 5);
      levels.push(Math.max(0, Math.min(6, lvl)));
    }
  }
  return levels;
}
const AVATAR_LEVELS = await loadAvatarLevels();

// ---------------------------------------------------------------- svg helpers
const DUR = {
  header: 14,
  about: 12,
  stack: 12,
  stats: 11,
  languages: 11,
  streak: 14,
  projectsHeading: 10,
  project: 10,
  links: 10,
  footer: 12,
};

const BASE_CSS = `text{font-family:'JBM',monospace}
.pop{transform-box:fill-box;transform-origin:center;animation:pop var(--d,12s) cubic-bezier(.22,.68,.32,1) infinite both}
.fade{animation:fade var(--d,12s) ease-out infinite both}
.drop{transform-box:fill-box;transform-origin:center;animation:drop var(--d,12s) cubic-bezier(.22,.68,.32,1) infinite both}
.flip{transform-box:fill-box;transform-origin:center;animation:flip var(--d,12s) cubic-bezier(.22,.68,.32,1) infinite both}
.draw{animation:draw var(--d,12s) ease-out infinite both}
.hl{opacity:0;animation:hl var(--d,14s) linear infinite both}
@keyframes pop{0%{opacity:0;transform:scale(.25)}7%{opacity:1;transform:scale(1)}83%{opacity:1;transform:scale(1)}90%,100%{opacity:0;transform:scale(.25)}}
@keyframes fade{0%{opacity:0}5%{opacity:1}85%{opacity:1}92%,100%{opacity:0}}
@keyframes drop{0%{opacity:0;transform:translateY(-16px)}6%{opacity:1;transform:translateY(0)}84%{opacity:1;transform:translateY(0)}91%,100%{opacity:0;transform:translateY(-16px)}}
@keyframes flip{0%{opacity:0;transform:scaleX(.05)}6%{opacity:1;transform:scaleX(1)}84%{opacity:1;transform:scaleX(1)}91%,100%{opacity:0;transform:scaleX(.05)}}
@keyframes draw{0%{stroke-dashoffset:var(--len)}8%{stroke-dashoffset:0}84%{stroke-dashoffset:0}92%,100%{stroke-dashoffset:var(--len)}}
@keyframes hl{0%{opacity:0}2%{opacity:1}80%{opacity:1}88%,100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.pop,.fade,.drop,.flip,.draw,.hl{animation:none!important}.sweep{display:none!important}.hl{opacity:0}}`;

const rect = (x, y, s, fill, { rx = 2, cls = "pop", delay = 0, w = s, h = s } = {}) =>
  `<rect${cls ? ` class="${cls}"` : ""}${delay ? ` style="animation-delay:${Math.round(delay)}ms"` : ""} x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" rx="${r(rx)}" fill="${fill}"/>`;

const tx = (x, y, str, { size = 20, fill, anchor = "start", cls = "fade", delay = 0, opacity = 1 } = {}) =>
  `<text${cls ? ` class="${cls}"` : ""}${delay ? ` style="animation-delay:${Math.round(delay)}ms"` : ""} x="${r(x)}" y="${r(y)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${opacity !== 1 ? ` opacity="${opacity}"` : ""}>${esc(str)}</text>`;

function icon(slug, x, y, size, color, { cls = "flip", delay = 0 } = {}) {
  const ic = SI[slug];
  if (ic && ic.path) {
    return `<g transform="translate(${r(x)},${r(y)}) scale(${r(size / 24)})"><path${cls ? ` class="${cls}"` : ""}${delay ? ` style="animation-delay:${Math.round(delay)}ms"` : ""} d="${ic.path}" fill="${color}"/></g>`;
  }
  return fallbackIcon(slug, x, y, size, color, { cls, delay });
}

function fallbackIcon(slug, x, y, size, color, { cls = "flip", delay = 0 } = {}) {
  const st = `${delay ? ` style="animation-delay:${Math.round(delay)}ms"` : ""}`;
  const sw = Math.max(1.5, size / 16);
  if (/linkedin/i.test(slug)) {
    return `<g${cls ? ` class="${cls}"` : ""}${st}><rect x="${r(x)}" y="${r(y)}" width="${r(size)}" height="${r(size)}" rx="${r(size * 0.18)}" fill="none" stroke="${color}" stroke-width="${sw}"/><text x="${r(x + size / 2)}" y="${r(y + size * 0.7)}" font-size="${r(size * 0.5)}" text-anchor="middle" fill="${color}">in</text></g>`;
  }
  if (/mail|email/i.test(slug)) {
    return `<g${cls ? ` class="${cls}"` : ""}${st} fill="none" stroke="${color}" stroke-width="${sw}" stroke-linejoin="round"><rect x="${r(x)}" y="${r(y + size * 0.18)}" width="${r(size)}" height="${r(size * 0.64)}" rx="${r(size * 0.08)}"/><path d="M${r(x)} ${r(y + size * 0.22)} L${r(x + size / 2)} ${r(y + size * 0.56)} L${r(x + size)} ${r(y + size * 0.22)}"/></g>`;
  }
  return `<g${cls ? ` class="${cls}"` : ""}${st}><rect x="${r(x)}" y="${r(y)}" width="${r(size)}" height="${r(size)}" rx="${r(size * 0.18)}" fill="none" stroke="${color}" stroke-width="${sw}"/><line x1="${r(x + size * 0.22)}" y1="${r(y + size * 0.78)}" x2="${r(x + size * 0.78)}" y2="${r(y + size * 0.22)}" stroke="${color}" stroke-width="${sw}"/></g>`;
}

function wrapText(str, maxChars, maxLines) {
  const words = String(str).replace(/\s+/g, " ").trim().split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? cur + " " + w : w;
    if (next.length <= maxChars) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  const flat = String(str).replace(/\s+/g, " ").trim();
  if (lines.length === maxLines && lines.join(" ").length < flat.length) {
    let last = lines[maxLines - 1];
    if (last.length > maxChars - 1) last = last.slice(0, maxChars - 1).trimEnd();
    lines[maxLines - 1] = last + "…";
  }
  return lines;
}

const sampleBadge = (theme, isSample) =>
  isSample ? tx(616, 28, "Sample data", { size: 13, fill: theme.secondary, anchor: "end" }) : "";

// ---------------------------------------------------------------- cards
const PIXEL_FONT = {
  m: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  a: ["01110", "10001", "10001", "01111", "10001", "10001", "01111"],
  r: ["10110", "11001", "10000", "10000", "10000", "10000", "10000"],
  c: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
};

function buildHeader(theme, c) {
  const dur = DUR.header;
  const shade = ramp(theme.squares);

  // portrait
  const N = 40;
  const cp = 8;
  const cs = 7;
  const ax = 40;
  const ay = 50;
  let avatar = "";
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const lvl = AVATAR_LEVELS[y * N + x];
      avatar += rect(ax + x * cp, ay + y * cp, cs, shade[lvl], { rx: 1.5, delay: (x + y) * 7 });
    }
  }

  // name grid
  const cols = 33;
  const rows = 11;
  const p = 16;
  const s = 13;
  const gx = 450;
  const gy = 100;
  const gw = cols * p - (p - s);
  const gh = rows * p - (p - s);
  const rnd = mulberry32(seedOf(config.username + ":header"));
  const letters = new Map();
  [...config.name.toLowerCase()].forEach((ch, li) => {
    const bmp = PIXEL_FONT[ch] || PIXEL_FONT.z;
    bmp.forEach((line, ry) =>
      [...line].forEach((bit, rx) => {
        if (bit === "1") letters.set(`${2 + li * 6 + rx},${2 + ry}`, li);
      })
    );
  });
  let nameCells = "";
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const key = `${col},${row}`;
      let lvl;
      let delay;
      if (letters.has(key)) {
        lvl = 6;
        delay = col * 38 + row * 6;
      } else {
        const q = rnd();
        lvl = q < 0.38 ? 0 : q < 0.72 ? 1 : q < 0.9 ? 2 : 3;
        delay = Math.floor(rnd() * 900);
      }
      nameCells += rect(gx + col * p, gy + row * p, s, shade[lvl], { rx: 2.5, delay });
    }
  }

  c.defs.push(
    `<linearGradient id="${c.id}-sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`
  );
  c.defs.push(
    `<clipPath id="${c.id}-clip"><rect x="${gx - 4}" y="${gy - 4}" width="${gw + 8}" height="${gh + 8}" rx="10"/></clipPath>`
  );
  c.styles.push(
    `@keyframes sw{0%,16%{transform:translateX(-300px);opacity:0}20%{opacity:.9}46%{transform:translateX(${gw + 60}px);opacity:.9}54%,100%{transform:translateX(${gw + 60}px);opacity:0}}`,
    `.sweep{animation:sw ${dur}s ease-in-out infinite}`
  );

  return `${avatar}${nameCells}
<g clip-path="url(#${c.id}-clip)"><rect class="sweep" x="${gx - 280}" y="${gy}" width="300" height="${gh}" fill="url(#${c.id}-sweep)"/></g>
${tx(450, 342, config.role, { size: 22, fill: theme.text, delay: 1600 })}
${tx(450, 376, config.location, { size: 16, fill: theme.secondary, delay: 1800 })}`;
}

function buildAbout(theme, c) {
  const dur = DUR.about;
  const shade = ramp(theme.squares);
  const y0 = 120;
  const step = 62;
  const gx = 46;
  const len = step * (config.about.length - 1);
  let out = "";
  if (len > 0) {
    out += `<line class="draw" style="--len:${len};stroke-dasharray:${len};animation-delay:300ms" x1="${gx}" y1="${y0}" x2="${gx}" y2="${y0 + len}" stroke="${theme.border}" stroke-width="2"/>`;
  }
  config.about.forEach((entry, i) => {
    const y = y0 + i * step;
    const hash = crypto.createHash("sha256").update(entry.message + entry.date).digest("hex").slice(0, 7);
    const head = i === 0 ? ` <tspan fill="${shade[4]}">(HEAD -&gt; main)</tspan>` : "";
    out += rect(gx - 5, y - 10, 11, i === 0 ? shade[6] : shade[3], { rx: 3, delay: i * 420 });
    out += tx(80, y, hash, { size: 20, fill: shade[4], delay: i * 420 });
    const msg = entry.message.length > 72 ? entry.message.slice(0, 71) + "…" : entry.message;
    out += `<text class="fade" style="animation-delay:${i * 420}ms" x="190" y="${y}" font-size="20" fill="${theme.text}">${esc(msg)}${head}</text>`;
    out += tx(1240, y, entry.date, { size: 16, fill: theme.secondary, anchor: "end", delay: i * 420 });
  });
  return out;
}

function buildStack(theme, c) {
  const shade = ramp(theme.squares);
  const cols = 8;
  const tileW = 120;
  const tileH = 150;
  const gap = 22;
  const x0 = (1280 - (cols * tileW + (cols - 1) * gap)) / 2;
  let out = "";
  config.stack.slice(0, 16).forEach((tool, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = x0 + col * (tileW + gap);
    const y = 60 + row * 190;
    out += `<g class="flip" style="animation-delay:${i * 110}ms">`;
    out += `<rect x="${r(x)}" y="${r(y)}" width="${tileW}" height="${tileH}" rx="18" fill="${shade[0]}" stroke="${theme.border}"/>`;
    out += icon(tool.icon, x + 36, y + 24, 48, theme.text, { cls: "", delay: 0 });
    const fnSize = tool.name.length > 12 ? 12 : 14;
    out += tx(x + tileW / 2, y + 120, tool.name, { size: fnSize, fill: theme.text, anchor: "middle", cls: "" });
    out += `</g>`;
  });
  return out;
}

function buildStats(theme, c) {
  const dur = DUR.stats;
  const shade = ramp(theme.squares);
  const s = data.stats;
  const items = [
    ["commits", s.commits],
    ["PRs", s.prs],
    ["issues", s.issues],
    ["stars", s.stars],
    ["repos", s.repos],
  ];
  const max = Math.max(1, ...items.map((i) => i[1]));
  const maxBlocks = 12;
  const bw = 64;
  const gapY = 3;
  const blockH = 16;
  const bottom = 300;
  const x0 = 52;
  const pitch = (630 - 104) / 5;
  let out = "";
  items.forEach(([label, value], i) => {
    const n = value <= 0 ? 0 : Math.max(1, Math.round((Math.log10(value + 1) / Math.log10(max + 1)) * maxBlocks));
    const cx = x0 + i * pitch + (pitch - bw) / 2;
    for (let k = 0; k < n; k++) {
      const y = bottom - (k + 1) * (blockH + gapY);
      const lvl = 1 + Math.round((k / Math.max(1, n - 1)) * 3);
      out += rect(cx, y, bw, shade[Math.min(6, lvl)], { h: blockH, rx: 3, cls: "drop", delay: i * 90 + (n - 1 - k) * 55 });
    }
    const topY = bottom - n * (blockH + gapY) - 14;
    out += tx(cx + bw / 2, topY, String(value), { size: 26, fill: theme.text, anchor: "middle", delay: i * 90 + n * 55 });
    out += tx(cx + bw / 2, 340, label, { size: 15, fill: theme.secondary, anchor: "middle", delay: 400 + i * 90 });
  });
  out += tx(616, 380, "log scale", { size: 12, fill: theme.secondary, anchor: "end", delay: 800 });
  return sampleBadge(theme, data.isSample) + out;
}

function largestRemainder(values, total) {
  const raw = values.map((v) => (v / values.reduce((a, b) => a + b, 0)) * total);
  const base = raw.map((v) => Math.floor(v));
  let left = total - base.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - base[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; k < order.length && left > 0; k++, left--) base[order[k][1]]++;
  return base;
}

function buildLanguages(theme, c) {
  const shade = ramp(theme.squares);
  const langs = (data.languages || []).slice().sort((a, b) => b.size - a.size);
  const counts = largestRemainder(langs.map((l) => l.size), 100);
  const entries = langs.map((l, i) => ({ ...l, cells: counts[i], pct: counts[i] }));
  const topN = 5;
  const top = entries.slice(0, topN);
  const other = entries.slice(topN);
  const legend = top.map((e, i) => ({ name: e.name, cells: e.cells, fill: shade[6 - i] }));
  const otherCells = other.reduce((a, e) => a + e.cells, 0);
  if (otherCells > 0) legend.push({ name: "Other", cells: otherCells, fill: shade[1] });
  const cellEntries = [];
  for (const e of legend) for (let k = 0; k < e.cells; k++) cellEntries.push(e);

  const cell = 24;
  const gapC = 4;
  const x0 = 40;
  const y0 = 90;
  let out = "";
  cellEntries.slice(0, 100).forEach((e, i) => {
    const col = i % 10;
    const row = Math.floor(i / 10);
    out += rect(x0 + col * (cell + gapC), y0 + row * (cell + gapC), cell, e.fill, { rx: 3, delay: Math.floor(i / 2) * 70 });
  });

  let legendOut = "";
  legend.slice(0, 6).forEach((e, i) => {
    const y = 110 + i * 40;
    legendOut += rect(370, y - 14, 16, e.fill, { rx: 3, delay: 900 + i * 80 });
    legendOut += tx(398, y, e.name, { size: 15, fill: theme.text, delay: 900 + i * 80 });
    legendOut += tx(600, y, `${e.cells}%`, { size: 15, fill: theme.secondary, anchor: "end", delay: 900 + i * 80 });
  });

  return sampleBadge(theme, data.isSample) + out + legendOut;
}

function buildStreak(theme, c) {
  const shade = ramp(theme.squares);
  const weeks = data.calendar.weeks;
  const pitch = 15;
  const size = 12;
  const x0 = 40;
  const y0 = 80;
  const level = (n) => (n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 9 ? 3 : 4);
  let out = "";
  const cellIndex = new Map();
  weeks.forEach((w, wi) => {
    w.contributionDays.forEach((d, di) => {
      const x = x0 + wi * pitch;
      const y = y0 + di * pitch;
      cellIndex.set(d.date, { x, y });
      out += rect(x, y, size, shade[level(d.contributionCount)], { rx: 2, delay: (wi + di) * 10 });
    });
  });

  const { start, end } = data.streaks.longest;
  if (start && end) {
    const inRange = [...cellIndex.keys()].filter((d) => d >= start && d <= end).sort();
    inRange.forEach((d, i) => {
      const pos = cellIndex.get(d);
      out += rect(pos.x, pos.y, size, shade[6], { rx: 2, cls: "hl", delay: 1600 + i * 130 });
    });
  }

  const sx = 900;
  out += tx(sx, 112, String(data.calendar.totalContributions), { size: 38, fill: theme.text, delay: 500 });
  out += tx(sx, 138, "contributions in the last year", { size: 13, fill: theme.secondary, delay: 500 });

  const cur = data.streaks.current;
  out += tx(sx, 204, "current streak", { size: 13, fill: theme.secondary, delay: 700 });
  out += tx(sx, 238, days(cur.length), { size: 30, fill: theme.text, delay: 700 });
  out += tx(sx, 262, cur.start && cur.end ? `${fmtDate(cur.start)} - ${fmtDate(cur.end)}` : "No active streak", { size: 13, fill: theme.secondary, delay: 700 });

  const lon = data.streaks.longest;
  out += tx(sx, 312, "longest streak", { size: 13, fill: theme.secondary, delay: 900 });
  out += tx(sx, 346, days(lon.length), { size: 30, fill: theme.text, delay: 900 });
  out += tx(sx, 370, lon.start ? `${fmtDate(lon.start)} - ${fmtDate(lon.end)}` : "No streak yet", { size: 13, fill: theme.secondary, delay: 900 });

  return sampleBadge(theme, data.isSample) + out;
}

function buildProjectsHeading(theme, c) {
  const shade = ramp(theme.squares);
  let out = tx(40, 86, "Projects", { size: 36, fill: theme.text });
  out += tx(40, 116, "$ ls ~/projects", { size: 15, fill: theme.secondary, delay: 300 });
  for (let i = 0; i < 6; i++) out += rect(1150 + i * 16, 68, 10, shade[i + 1], { rx: 2, delay: i * 100 });
  return out;
}

function buildProject(theme, c, project) {
  const shade = ramp(theme.squares);
  let out = tx(36, 56, project.name, { size: 24, fill: theme.text });
  const lines = wrapText(project.description, 62, 3);
  lines.forEach((line, i) => {
    out += tx(36, 100 + i * 26, line, { size: 15, fill: theme.secondary, delay: 200 + i * 120 });
  });
  out += `<circle class="fade" style="animation-delay:500ms" cx="42" cy="232" r="5" fill="${project.languageColor || shade[4]}"/>`;
  out += tx(56, 237, project.language, { size: 14, fill: theme.secondary, delay: 500 });

  let right = 594;
  const tags = (project.tags || []).slice().reverse();
  tags.forEach((tag, i) => {
    const size = 12;
    const w = 20 + tag.length * 7.2;
    const x = right - w;
    const y = 216;
    out += `<rect class="fade" style="animation-delay:${650 + i * 120}ms" x="${r(x)}" y="${y}" width="${r(w)}" height="26" rx="13" fill="${shade[0]}" stroke="${theme.border}"/>`;
    out += tx(x + w / 2, y + 18, tag, { size, fill: theme.secondary, anchor: "middle", delay: 650 + i * 120 });
    right = x - 8;
  });
  return out;
}

function buildLink(theme, c, link) {
  return (
    icon(link.icon, 32, 52, 36, theme.text, { cls: "fade", delay: 100 }) +
    tx(86, 84, link.label, { size: 18, fill: theme.text, delay: 250 })
  );
}

function buildFooter(theme, c) {
  const shade = ramp(theme.squares);
  let out = tx(40, 66, "git push origin main", { size: 22, fill: theme.text });
  const count = 48;
  for (let i = 0; i < count; i++) {
    out += rect(40 + i * 22, 100, 18, shade[i % 2 === 0 ? 3 : 4], { rx: 3, delay: 500 + i * 70 });
  }
  out += tx(40, 172, "Everything up-to-date", { size: 18, fill: theme.secondary, delay: 4200 });
  return out;
}

// ---------------------------------------------------------------- registry
const cardDefs = [
  { name: "header", w: 1280, h: 420, dur: DUR.header, alt: `${config.name}, ${config.role} in ${config.location}`, build: buildHeader },
  { name: "about", w: 1280, h: 380, dur: DUR.about, alt: "About me as a git log graph", build: buildAbout },
  { name: "stack", w: 1280, h: 440, dur: DUR.stack, alt: `Tools I use: ${config.stack.map((s) => s.name).join(", ")}`, build: buildStack },
  { name: "stats", w: 630, h: 400, dur: DUR.stats, alt: "GitHub stats: commits, pull requests, issues, stars and repositories", build: buildStats },
  { name: "languages", w: 630, h: 400, dur: DUR.languages, alt: "Most used languages as a 10 by 10 percent grid", build: buildLanguages },
  { name: "streak", w: 1280, h: 400, dur: DUR.streak, alt: "Contribution calendar with current and longest streaks", build: buildStreak },
  { name: "projects", w: 1280, h: 130, dur: DUR.projectsHeading, alt: "Projects", build: buildProjectsHeading },
  ...config.projects.map((project, i) => ({
    name: `project-${i + 1}`,
    w: 630,
    h: 280,
    dur: DUR.project,
    link: project.url,
    alt: `${project.name}: ${project.description}`,
    build: (theme, c) => buildProject(theme, c, project),
  })),
  ...config.links.map((link, i) => ({
    name: `link-${i + 1}`,
    w: 320,
    h: 140,
    dur: DUR.links,
    link: link.url,
    alt: `${link.label} link`,
    build: (theme, c) => buildLink(theme, c, link),
  })),
  { name: "footer", w: 1280, h: 200, dur: DUR.footer, alt: "git push origin main, Everything up-to-date", build: buildFooter },
];

// ---------------------------------------------------------------- render
await fs.mkdir(cardsDir, { recursive: true });

for (const def of cardDefs) {
  for (const mode of ["light", "dark"]) {
    const theme = config.theme[mode];
    const c = { id: def.name, defs: [], styles: [] };
    const body = def.build(theme, c);
    const fontCss = await fontFaceCss(textFromSvg(body));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${def.w}" height="${def.h}" viewBox="0 0 ${def.w} ${def.h}" role="img" aria-label="${esc(def.alt)}">
<style>${fontCss}
${BASE_CSS}
${c.styles.join("\n")}</style>
${c.defs.length ? `<defs>${c.defs.join("")}</defs>` : ""}
<rect x="0.5" y="0.5" width="${def.w - 1}" height="${def.h - 1}" rx="14" fill="${theme.card}" stroke="${theme.border}"/>
<g style="--d:${def.dur}s">${body}</g>
</svg>
`;
    await fs.writeFile(path.join(cardsDir, `${def.name}-${mode}.svg`), svg, "utf8");
  }
}

// ---------------------------------------------------------------- readme
const byName = Object.fromEntries(cardDefs.map((d) => [d.name, d]));
const picture = (name, width) => {
  const def = byName[name];
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg">
  <img alt="${esc(def.alt)}" src="profile/cards/${name}-light.svg" width="${width}">
</picture>`;
};
const linked = (name, width) => `<a href="${esc(byName[name].link)}">${picture(name, width)}</a>`;

const readme = [
  `<p align="center">${picture("header", "100%")}</p>`,
  picture("about", "100%"),
  picture("stack", "100%"),
  `<p align="center">${picture("stats", "49%")}${picture("languages", "49%")}</p>`,
  picture("streak", "100%"),
  picture("projects", "100%"),
  `<p align="center">${linked("project-1", "49%")}${linked("project-2", "49%")}</p>`,
  `<p align="center">${linked("project-3", "49%")}${linked("project-4", "49%")}</p>`,
  `<p align="center">${["link-1", "link-2", "link-3", "link-4"].map((n) => linked(n, "23%")).join("")}</p>`,
  picture("footer", "100%"),
].join("\n\n");
await fs.writeFile(path.join(root, "README.md"), readme + "\n", "utf8");

// ---------------------------------------------------------------- preview
function previewPanel(mode, title) {
  const src = (name) => `profile/cards/${name}-${mode}.svg`;
  const img = (name, width, style = "") => {
    const def = byName[name];
    const inner = `<img alt="${esc(def.alt)}" src="${src(name)}" width="${width}"${style ? ` style="${style}"` : ""}>`;
    return def.link ? `<a href="${esc(def.link)}">${inner}</a>` : inner;
  };
  return `<section class="panel ${mode}">
  <h2>${title}</h2>
  <figure>${img("header", "100%")}<figcaption>header.svg</figcaption></figure>
  <figure>${img("about", "100%")}<figcaption>about.svg</figcaption></figure>
  <figure>${img("stack", "100%")}<figcaption>stack.svg</figcaption></figure>
  <figure class="pair">${img("stats", "49%")}${img("languages", "49%")}<figcaption>stats.svg + languages.svg</figcaption></figure>
  <figure>${img("streak", "100%")}<figcaption>streak.svg</figcaption></figure>
  <figure>${img("projects", "100%")}<figcaption>projects.svg</figcaption></figure>
  <figure class="pair">${img("project-1", "49%")}${img("project-2", "49%")}<figcaption>project-1.svg + project-2.svg</figcaption></figure>
  <figure class="pair">${img("project-3", "49%")}${img("project-4", "49%")}<figcaption>project-3.svg + project-4.svg</figcaption></figure>
  <figure class="links">${["link-1", "link-2", "link-3", "link-4"].map((n) => img(n, "23%")).join("")}<figcaption>link buttons</figcaption></figure>
  <figure>${img("footer", "100%")}<figcaption>footer.svg</figcaption></figure>
</section>`;
}

const preview = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile cards preview</title>
<style>
  body{margin:0;background:#e9e5e2;color:#1e0b0c;font:14px/1.5 'JetBrains Mono',ui-monospace,monospace}
  .wrap{width:880px;max-width:calc(100vw - 32px);margin:28px auto 64px}
  h1{font-size:18px;font-weight:400;letter-spacing:.02em}
  h2{font-size:12px;font-weight:400;text-transform:uppercase;letter-spacing:.14em;opacity:.6;margin:0 0 16px}
  .panel{padding:24px;border-radius:14px;margin:20px 0}
  .light{background:#fff;color:#1e0b0c}
  .dark{background:#0d1117;color:#f0f6fc}
  figure{margin:0 0 22px}
  figcaption{font-size:11px;opacity:.45;margin-top:6px}
  img{display:block;max-width:100%;height:auto}
  .pair img,.links img{display:inline-block;vertical-align:top}
  a{display:inline-block}
  .pair a,.links a{margin-right:.8%}
</style>
</head>
<body>
<div class="wrap">
  <h1>Profile cards preview &middot; GitHub README width (880px)</h1>
  ${previewPanel("light", "Light mode")}
  ${previewPanel("dark", "Dark mode")}
</div>
</body>
</html>
`;
await fs.writeFile(path.join(root, "preview.html"), preview, "utf8");

console.log(`Rendered ${cardDefs.length} cards x 2 themes -> ${path.relative(root, cardsDir)}/`);
console.log(`Wrote ${path.relative(root, path.join(root, "README.md"))} and preview.html`);
if (data.isSample) console.log("Using SAMPLE data (no profile/data/github.json). Cards are labelled.");
