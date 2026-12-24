import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/check/mz-playtest.mts
import { execFileSync } from "node:child_process";
import { existsSync as existsSync2, mkdirSync as mkdirSync2, readFileSync as readFileSync3, readdirSync as readdirSync2, renameSync, rmSync, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join3 } from "node:path";

// packages/pixel/src/png.ts
import { crc32, deflateSync, inflateSync } from "node:zlib";
var kSignature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
var kChannels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
var latin1 = new TextDecoder("latin1");
var u32 = (b, o) => (b[o] << 24 | b[o + 1] << 16 | b[o + 2] << 8 | b[o + 3]) >>> 0;
function decodePng(bytes) {
  if (bytes.length < 8 || kSignature.some((v, i) => bytes[i] !== v)) throw new Error("PNG \u306E\u5370\u304C\u7121\u3044");
  let pos2 = 8;
  let ihdr;
  let palette;
  let trns;
  const idat = [];
  for (; ; ) {
    if (pos2 + 12 > bytes.length) throw new Error("IEND \u306E\u524D\u3067\u7D42\u308F\u3063\u3066\u3044\u308B");
    const len = u32(bytes, pos2);
    const type = latin1.decode(bytes.subarray(pos2 + 4, pos2 + 8));
    if (pos2 + 12 + len > bytes.length) throw new Error(`${type} \u306E\u9577\u3055\u304C\u30D5\u30A1\u30A4\u30EB\u3092\u8D85\u3048\u308B`);
    const body = bytes.subarray(pos2 + 8, pos2 + 8 + len);
    if (crc32(bytes.subarray(pos2 + 4, pos2 + 8 + len)) !== u32(bytes, pos2 + 8 + len)) throw new Error(`${type} \u306E CRC \u304C\u5408\u308F\u306A\u3044`);
    pos2 += 12 + len;
    if (type === "IHDR") ihdr = body;
    else if (type === "PLTE") palette = body;
    else if (type === "tRNS") trns = body;
    else if (type === "IDAT") idat.push(body);
    else if (type === "IEND") break;
    else if (/^[A-Z]/.test(type)) throw new Error(`\u5FC5\u9808\u306E\u30C1\u30E3\u30F3\u30AF ${type} \u3092\u6271\u308F\u306A\u3044`);
  }
  if (!ihdr || ihdr.length !== 13) throw new Error("IHDR \u304C\u7121\u3044");
  if (idat.length === 0) throw new Error("IDAT \u304C\u7121\u3044");
  const width = u32(ihdr, 0);
  const height = u32(ihdr, 4);
  const depth = ihdr[8];
  const colorType = ihdr[9];
  const channels = kChannels[colorType];
  if (channels === void 0) throw new Error(`\u8272\u306E\u5F62 ${colorType} \u3092\u6271\u308F\u306A\u3044`);
  if (colorType === 3 ? ![1, 2, 4, 8].includes(depth) : depth !== 8) throw new Error(`\u8272\u306E\u5F62 ${colorType} \u306E\u6DF1\u3055 ${depth} \u3092\u6271\u308F\u306A\u3044`);
  if (ihdr[12] !== 0) throw new Error("\u98DB\u3073\u8D8A\u3057\uFF08interlace\uFF09\u3092\u6271\u308F\u306A\u3044");
  if (colorType === 3 && !palette) throw new Error("\u30D1\u30EC\u30C3\u30C8\uFF08PLTE\uFF09\u304C\u7121\u3044");
  const raw = inflateSync(Buffer.concat(idat));
  const bpp = Math.max(1, channels * depth >> 3);
  const stride = Math.ceil(width * channels * depth / 8);
  if (raw.length < (stride + 1) * height) throw new Error("IDAT \u306E\u4E2D\u8EAB\u304C\u8DB3\u308A\u306A\u3044");
  const rows = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = rows.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? rows.subarray((y - 1) * stride, y * stride) : void 0;
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev ? prev[i] : 0;
      const c = prev && i >= bpp ? prev[i - bpp] : 0;
      let p;
      if (filter === 0) p = 0;
      else if (filter === 1) p = a;
      else if (filter === 2) p = b;
      else if (filter === 3) p = a + b >> 1;
      else if (filter === 4) {
        const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      } else throw new Error(`${y} \u884C\u76EE\u306E\u30D5\u30A3\u30EB\u30BF ${filter} \u3092\u6271\u308F\u306A\u3044`);
      cur[i] = src[i] + p & 255;
    }
  }
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = rows.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (colorType === 3) {
        const bit = x * depth;
        const idx = row[bit >> 3] >> 8 - depth - (bit & 7) & (1 << depth) - 1;
        if (idx * 3 + 2 >= palette.length) throw new Error(`\u30D1\u30EC\u30C3\u30C8\u306E\u756A\u53F7 ${idx} \u304C\u30D1\u30EC\u30C3\u30C8\u3092\u8D85\u3048\u308B`);
        data[o] = palette[idx * 3];
        data[o + 1] = palette[idx * 3 + 1];
        data[o + 2] = palette[idx * 3 + 2];
        data[o + 3] = trns && idx < trns.length ? trns[idx] : 255;
        continue;
      }
      const s = x * channels;
      const gray = colorType === 0 || colorType === 4;
      data[o] = row[s];
      data[o + 1] = gray ? row[s] : row[s + 1];
      data[o + 2] = gray ? row[s] : row[s + 2];
      data[o + 3] = colorType === 4 ? row[s + 1] : colorType === 6 ? row[s + 3] : 255;
      if (trns && colorType === 0 && trns.length >= 2 && row[s] === trns[1]) data[o + 3] = 0;
      if (trns && colorType === 2 && trns.length >= 6 && row[s] === trns[1] && row[s + 1] === trns[3] && row[s + 2] === trns[5]) data[o + 3] = 0;
    }
  }
  return { width, height, data };
}
function chunk(type, body) {
  const out2 = new Uint8Array(12 + body.length);
  const view = new DataView(out2.buffer);
  view.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out2[4 + i] = type.charCodeAt(i);
  out2.set(body, 8);
  view.setUint32(8 + body.length, crc32(out2.subarray(4, 8 + body.length)));
  return out2;
}
function encodePng(img) {
  const { width, height, data } = img;
  if (data.length !== width * height * 4) throw new Error(`data \u306E\u9577\u3055 ${data.length} \u304C ${width}\xD7${height}\xD74 \u3068\u5408\u308F\u306A\u3044`);
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const raw = new Uint8Array((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) raw.set(data.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  const parts = [kSignature, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", new Uint8Array(0))];
  return new Uint8Array(Buffer.concat(parts));
}

// packages/pixel/src/imago.ts
var kAliases = { "\xB7": "\u30FB", "\u2014": "\u2015", "\u2212": "\uFF0D", "\\": "\uFF3C", "~": "\uFF5E" };
var kMissing = "\u25A1";
function misakiFont(full, half) {
  if (full.width !== 752 || full.height !== 752) throw new Error(`\u5168\u89D2\u306E\u7D75\u306F 752\xD7752\uFF08\u4ECA ${full.width}\xD7${full.height}\uFF09`);
  if (half.width !== 64 || half.height !== 128) throw new Error(`\u534A\u89D2\u306E\u7D75\u306F 64\xD7128\uFF08\u4ECA ${half.width}\xD7${half.height}\uFF09`);
  const glyphs = /* @__PURE__ */ new Map();
  for (let code = 32; code < 127; code++) {
    if (code === 92 || code === 126) continue;
    glyphs.set(String.fromCharCode(code), { src: half, x: code % 16 * 4, y: Math.floor(code / 16) * 8, w: 4 });
  }
  const euc = new TextDecoder("euc-jp");
  for (let ku = 1; ku <= 94; ku++) for (let ten = 1; ten <= 94; ten++) {
    const ch = euc.decode(Uint8Array.of(160 + ku, 160 + ten));
    if ([...ch].length !== 1 || ch === "\uFFFD" || glyphs.has(ch)) continue;
    glyphs.set(ch, { src: full, x: (ten - 1) * 8, y: (ku - 1) * 8, w: 8 });
  }
  for (const [from, to] of Object.entries(kAliases)) {
    const g = glyphs.get(to);
    if (g && !glyphs.has(from)) glyphs.set(from, g);
  }
  return { glyphs, height: 8 };
}
var glyphOf = (font, ch) => font.glyphs.get(ch) ?? font.glyphs.get(kMissing);
function textWidth(font, s) {
  let w = 0;
  for (const ch of s) w += glyphOf(font, ch).w;
  return w;
}
function drawText(img, font, x0, y0, s, rgb, scale = 1) {
  let x = x0;
  for (const ch of s) {
    const g = glyphOf(font, ch);
    for (let gy = 0; gy < font.height; gy++) for (let gx = 0; gx < g.w; gx++) {
      if (g.src.data[((g.y + gy) * g.src.width + g.x + gx) * 4] >= 128) continue;
      for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) {
        const px = x + gx * scale + sx, py = y0 + gy * scale + sy;
        if (px < 0 || py < 0 || px >= img.width || py >= img.height) continue;
        img.data.set([rgb[0], rgb[1], rgb[2], 255], (py * img.width + px) * 4);
      }
    }
    x += g.w * scale;
  }
}
var kInk = [32, 32, 32];
var kSub = [96, 96, 96];
var kBad = [216, 32, 32];
var kPage = 236;
var kCell = 255;
var kRule = 200;
var T = 2;
var M = 12;
var G = 12;
function rowBox(cells) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (const { img: s } of cells) if (s) for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) {
    if (s.data[(y * s.width + x) * 4 + 3] === 0) continue;
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return x1 < 0 ? { x0: 0, y0: 0, w: 8, h: 8 } : { x0: x0 - 2, y0: y0 - 2, w: x1 - x0 + 5, h: y1 - y0 + 5 };
}
function buildSheet(sheet, font) {
  const lh = font.height * T, Z = sheet.zoom, nCol = sheet.columns.length;
  for (const r of sheet.rows) if (r.cells.length !== nCol) throw new Error(`\u884C ${r.label} \u306E\u5347\u304C ${r.cells.length}\uFF08\u5217\u306F ${nCol}\uFF09`);
  const boxes = sheet.rows.map((r) => rowBox(r.cells));
  const labelW = Math.max(textWidth(font, "\u540D\u524D"), ...sheet.rows.flatMap((r) => [textWidth(font, r.label), textWidth(font, r.sub ?? "")])) * T;
  const colW = Math.max(
    ...sheet.columns.map((c) => textWidth(font, c) * T),
    ...boxes.map((b) => b.w * Z),
    ...sheet.rows.flatMap((r) => r.cells.map((c) => textWidth(font, c.note ?? "") * T))
  ) + 8;
  const rowH = sheet.rows.map((r, i) => Math.max(boxes[i].h * Z + 8 + (r.cells.some((c) => c.note) ? lh + 4 : 0), r.sub ? lh * 2 + 4 : lh));
  const lines = sheet.lines ?? [];
  const headY = M + lh + 6 + lines.length * (lh + 2) + 6;
  const W = M * 2 + labelW + G + nCol * colW + (nCol - 1) * G;
  const H = headY + lh + 6 + rowH.reduce((s, h) => s + h + G, 0) + M - G;
  const img = { width: W, height: H, data: new Uint8Array(W * H * 4) };
  const fill = (x0, y0, w, h, v) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) img.data.set([v[0], v[1], v[2], 255], (y * W + x) * 4);
  };
  fill(0, 0, W, H, [kPage, kPage, kPage]);
  drawText(img, font, M, M, sheet.title, kInk, T);
  lines.forEach((s, i) => drawText(img, font, M, M + lh + 6 + i * (lh + 2), s, kSub, T));
  const colX = (k) => M + labelW + G + k * (colW + G);
  drawText(img, font, M, headY, "\u540D\u524D", kSub, T);
  sheet.columns.forEach((c, k) => drawText(img, font, colX(k) + Math.floor((colW - textWidth(font, c) * T) / 2), headY, c, kInk, T));
  let oy = headY + lh + 6;
  fill(M, oy - 3, W - M * 2, 1, [kRule, kRule, kRule]);
  sheet.rows.forEach((r, i) => {
    const b = boxes[i], h = rowH[i];
    drawText(img, font, M, oy + 4, r.label, kInk, T);
    if (r.sub) drawText(img, font, M, oy + 4 + lh + 4, r.sub, kSub, T);
    r.cells.forEach((c, k) => {
      const cx = colX(k), pw = b.w * Z, ph = b.h * Z, px = cx + Math.floor((colW - pw) / 2);
      if (!c.img && c.note === void 0 && !c.bad) return;
      fill(cx, oy, colW, ph + 8, [kCell, kCell, kCell]);
      if (c.bad) for (const [x, y, w, hh] of [[cx, oy, colW, 2], [cx, oy + ph + 6, colW, 2], [cx, oy, 2, ph + 8], [cx + colW - 2, oy, 2, ph + 8]]) fill(x, y, w, hh, kBad);
      const s = c.img;
      if (s) for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
        const sx = b.x0 + Math.floor(x / Z), sy = b.y0 + Math.floor(y / Z);
        if (sx < 0 || sy < 0 || sx >= s.width || sy >= s.height) continue;
        const si = (sy * s.width + sx) * 4;
        const al = s.data[si + 3];
        if (al === 0) continue;
        const mix = (v) => Math.round((v * al + kCell * (255 - al)) / 255);
        img.data.set([mix(s.data[si]), mix(s.data[si + 1]), mix(s.data[si + 2]), 255], ((oy + 4 + y) * W + px + x) * 4);
      }
      if (c.note) drawText(img, font, cx + Math.floor((colW - textWidth(font, c.note) * T) / 2), oy + ph + 12, c.note, c.bad ? kBad : kInk, T);
    });
    oy += h + G;
    if (i < sheet.rows.length - 1) fill(M, oy - Math.ceil(G / 2), W - M * 2, 1, [kRule, kRule, kRule]);
  });
  return img;
}

// packages/mz-ai-kit/common/mz-project.mts
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
var isMzProject = (dir2) => existsSync(join(dir2, "data", "System.json")) && existsSync(join(dir2, "js", "rmmz_core.js"));
function parseArgs(argv, flags = []) {
  const pos2 = [];
  for (let i = 0; i < argv.length; ++i) {
    if (argv[i].startsWith("--")) {
      if (!flags.includes(argv[i])) ++i;
      continue;
    }
    pos2.push(argv[i]);
  }
  return {
    pos: pos2,
    opt: (n) => {
      const i = argv.indexOf(n);
      return i >= 0 ? argv[i + 1] ?? null : null;
    },
    has: (n) => argv.includes(n)
  };
}
function loadFont() {
  const here = dirname(fileURLToPath(import.meta.url));
  const dir2 = [join(here, "fonts", "misaki"), join(here, "..", "..", "pixel", "fonts", "misaki")].find((d) => existsSync(join(d, "misaki_gothic.png")));
  if (!dir2) throw new Error("\u7F8E\u54B2\u30D5\u30A9\u30F3\u30C8\uFF08fonts/misaki/misaki_gothic.png\uFF09\u304C\u898B\u3064\u304B\u3089\u306A\u3044");
  return misakiFont(decodePng(readFileSync(join(dir2, "misaki_gothic.png"))), decodePng(readFileSync(join(dir2, "misaki_4x8.png"))));
}

// packages/mz-ai-kit/common/serve.mjs
import { readFileSync as readFileSync2, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join as join2, normalize, resolve as resolve2, sep } from "node:path";
var kTypes = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".ogg": "audio/ogg", ".m4a": "audio/mp4", ".woff": "font/woff", ".ttf": "font/ttf", ".wasm": "application/wasm" };
async function serveDir(dir2, onMissing = () => {
}) {
  const root = resolve2(dir2);
  const server = createServer((q, r) => {
    const path = decodeURIComponent((q.url ?? "/").split("?")[0]), file = normalize(join2(root, path === "/" ? "index.html" : path));
    try {
      if (!file.startsWith(root + sep) || !statSync(file).isFile()) throw new Error("\u7121\u3044");
      const body = readFileSync2(file);
      r.writeHead(200, { "content-type": kTypes[extname(file).toLowerCase()] ?? "application/octet-stream" });
      r.end(body);
    } catch {
      onMissing(path);
      r.writeHead(404);
      r.end();
    }
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${server.address().port}/index.html`, server };
}

// packages/mz-ai-kit/common/mz-browser.mts
function noBrowser(what, how) {
  console.log(`${what}\u304C\u7121\u3044\u3002${how}`);
  console.log("Result: FAIL");
  process.exit(1);
}
async function openMz(dir2, o = {}) {
  const pw = await import("playwright").catch(() => null);
  if (!pw) noBrowser("\u81EA\u52D5\u3067\u904A\u3076\u90E8\u54C1\uFF08Playwright\uFF09", "\u30AD\u30C3\u30C8\u306E\u30D5\u30A9\u30EB\u30C0\u3067 npm install \u3092\u56DE\u3059");
  const { chromium } = pw;
  const { url, server } = await serveDir(dir2);
  const browser = await chromium.launch({ headless: !o.headed, args: ["--autoplay-policy=no-user-gesture-required"] }).catch((e) => {
    server.close();
    if (/Executable doesn't exist/.test(e.message)) noBrowser("\u81EA\u52D5\u3067\u904A\u3076\u30D6\u30E9\u30A6\u30B6\uFF08Chromium\uFF09", "\u30AD\u30C3\u30C8\u306E\u30D5\u30A9\u30EB\u30C0\u3067 npx playwright install chromium \u3092\u56DE\u3059");
    throw e;
  });
  const ctx = await browser.newContext({ viewport: { width: 816, height: 624 }, ...o.video ? { recordVideo: { dir: o.video, size: { width: 816, height: 624 } } } : {} });
  const page2 = await ctx.newPage();
  const errors2 = [];
  page2.on("pageerror", (e) => errors2.push(String(e)));
  o.onPage?.(page2);
  await page2.addInitScript("window.__name = (f) => f;");
  const speed2 = Math.max(1, Math.floor(o.speed ?? 1));
  await page2.addInitScript(`(() => {
    const speed = ${speed2}, mute = ${o.mute ? "true" : "false"};
    const t = setInterval(() => {
      const w = window;
      if (!w.SceneManager || !w.AudioManager) return;
      clearInterval(t);
      if (speed > 1) { const f = w.SceneManager.determineRepeatNumber; w.SceneManager.determineRepeatNumber = function (dt) { return f.call(this, dt) * speed; }; }
      if (mute) for (const k of ['playBgm', 'playBgs', 'playMe', 'playSe', 'playStaticSe']) w.AudioManager[k] = () => {};
    }, 5);
  })();`);
  await page2.goto(url);
  return { page: page2, ctx, browser, server, errors: errors2, close: async () => {
    await ctx.close();
    await browser.close();
    server.close();
  } };
}

// packages/mz-ai-kit/check/mz-playtest.mts
var { pos, opt, has } = parseArgs(process.argv.slice(2), ["--headed", "--sheet-only", "--save-test", "--checkpoints", "--explore"]);
var [dir, storyPath] = pos;
if (!dir || !storyPath || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-playtest.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> <story.json> [--out <\u6240>] [--speed N] [--battle-screen] [--battle auto|attack|win] [--save-test] [--explore] [--checkpoints] [--resume <NN.json> --from <n>] [--headed] [--sheet-only]");
  console.log("Result: FAIL 0/0");
  process.exit(1);
}
var steps;
try {
  steps = JSON.parse(readFileSync3(storyPath, "utf8")).playtest ?? [];
} catch (e) {
  console.log(e.code === "ENOENT" ? `\u7269\u8A9E\u306E\u8A2D\u8A08\u56F3\u304C\u7121\u3044: ${storyPath}\uFF08\u5148\u306B\u8A2D\u8A08\u56F3\u3092\u4F5C\u308B\u3002\u66F8\u304D\u65B9\u306F manual/story-format.md\uFF09` : `\u7269\u8A9E\u306E\u8A2D\u8A08\u56F3\u3092\u8AAD\u3081\u306A\u3044: ${storyPath}\uFF08${e.message}\uFF09`);
  console.log("Result: FAIL 0/0");
  process.exit(1);
}
var ran = steps.length - (Math.max(1, Number(opt("--from") ?? 1)) - 1) + (has("--save-test") ? 1 : 0);
var out = opt("--out");
if (out) mkdirSync2(out, { recursive: true });
if (out && has("--sheet-only")) {
  const r = JSON.parse(readFileSync3(join3(out, "result.json"), "utf8"));
  writeSheet(out, r.shots, r.steps.filter((x) => x.ok).length, steps.length, r.battles);
  console.log(`\u4E00\u89A7: ${join3(out, "sheet.png")}`);
  process.exit(0);
}
var speed = Number(opt("--speed") ?? 1);
var battleMode = opt("--battle") ?? "auto";
if (battleMode !== "auto" && battleMode !== "attack" && battleMode !== "win") {
  console.log("--battle \u306F auto\u30FBattack\u30FBwin");
  console.log("Result: FAIL");
  process.exit(1);
}
var battleScreen = has("--battle-screen");
var quickBattle = (win) => {
  const w = window;
  const B = w.BattleManager;
  const noop = new Proxy({}, { get: (_t, k) => k === "isBusy" ? () => false : () => void 0 });
  const log = B._logWindow, sprites = B._spriteset;
  B._logWindow = noop;
  B._spriteset = noop;
  if (win) for (const e of w.$gameTroop.members()) {
    e.setHp(0);
    e.die();
    e.refresh();
  }
  try {
    for (let k = 0; k < 2e5 && B._phase !== "battleEnd"; ++k) {
      w.$gameMessage.clear();
      B.update(true);
    }
    w.$gameMessage.clear();
  } finally {
    B._logWindow = log;
    B._spriteset = sprites;
  }
};
var mz = await openMz(dir, { headed: has("--headed"), video: out, speed });
var { page, errors } = mz;
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
var press = async (key) => {
  await page.keyboard.down(key);
  await sleep(70);
  await page.keyboard.up(key);
  await sleep(50);
};
var snapshot = (p) => p.evaluate(() => {
  const w = window;
  return JSON.stringify({ map: w.$gameMap.mapId(), x: w.$gamePlayer.x, y: w.$gamePlayer.y, gold: w.$gameParty.gold(), sw: w.$gameSwitches._data, self: w.$gameSelfSwitches._data, items: w.$gameParty._items, party: w.$gameParty._actors, lv: w.$gameParty.members().map((a) => a.level) });
});
var saveContents = (p) => p.evaluate(() => window.JsonEx.stringify(window.DataManager.makeSaveContents()));
var loadContents = (p, json) => p.evaluate((json2) => {
  const w = window;
  w.DataManager.createGameObjects();
  w.DataManager.extractSaveContents(w.JsonEx.parse(json2));
  w.$gameSystem.onAfterLoad();
  w.$gamePlayer.reserveTransfer(w.$gameMap.mapId(), w.$gamePlayer.x, w.$gamePlayer.y, w.$gamePlayer.direction(), 0);
  w.$gamePlayer.requestMapReload();
  w.SceneManager.goto(w.Scene_Map);
}, json);
var state = (p) => p.evaluate(() => {
  const w = window;
  const s = w.SceneManager?._scene;
  const onMap = s && s.constructor.name === "Scene_Map" && w.$gamePlayer;
  return {
    scene: s ? s.constructor.name : "",
    mapId: onMap ? w.$gameMap.mapId() : 0,
    x: onMap ? w.$gamePlayer.x : 0,
    y: onMap ? w.$gamePlayer.y : 0,
    busy: !onMap || !s.isReady?.() || w.$gameMessage.isBusy() || w.$gameMap.isEventRunning() || w.$gamePlayer.isTransferring() || w.$gamePlayer.isMoving() || s._fadeDuration > 0 || !s.isActive?.()
  };
});
var stepToward = (p, name, mode) => p.evaluate(([name2, mode2]) => {
  const w = window;
  const ev = w.$gameMap.events().find((e) => e.event().name === name2);
  if (!ev) return "missing";
  const pl = w.$gamePlayer, W = w.$gameMap.width(), H = w.$gameMap.height();
  const dirs = [[2, 0, 1], [4, -1, 0], [6, 1, 0], [8, 0, -1]];
  const goal = (x, y) => mode2 === "touch" ? x === ev.x && y === ev.y : Math.abs(x - ev.x) + Math.abs(y - ev.y) === 1;
  if (goal(pl.x, pl.y)) {
    if (mode2 === "talk") {
      const d = dirs.find(([, dx, dy]) => pl.x + dx === ev.x && pl.y + dy === ev.y)[0];
      pl.setDirection(d);
      return "face";
    }
    return "there";
  }
  const prev = /* @__PURE__ */ new Map(), start = pl.y * W + pl.x, q = [start];
  prev.set(start, [-1, 0]);
  let hit = -1;
  while (q.length && hit < 0) {
    const i2 = q.shift(), x = i2 % W, y = Math.floor(i2 / W);
    for (const [d, dx, dy] of dirs) {
      const nx = x + dx, ny = y + dy, ni = ny * W + nx;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(ni)) continue;
      if (!pl.canPass(x, y, d)) continue;
      prev.set(ni, [i2, d]);
      if (goal(nx, ny)) {
        hit = ni;
        break;
      }
      q.push(ni);
    }
  }
  if (hit < 0) return "none";
  let i = hit;
  while (prev.get(i)[0] !== start) i = prev.get(i)[0];
  pl.moveStraight(prev.get(i)[1]);
  return "step";
}, [name, mode]);
var shots = [];
async function shot(label) {
  if (!out) return;
  const file = `${String(shots.length + 1).padStart(2, "0")}-${label.replace(/[\\/:*?"<>|\s]/g, "_")}.png`;
  await page.screenshot({ path: join3(out, file) });
  shots.push({ step: label, file });
}
var battles = [];
async function settle(limitMs = 12e4) {
  let t0 = Date.now(), inBattle = 0;
  for (; ; ) {
    const s = await state(page);
    if (inBattle && s.scene !== "Scene_Battle") {
      const r = await page.evaluate(() => {
        const w = window;
        return { troop: w.$gameTroop.troop()?.name ?? "", won: !w.$gameParty.isAllDead(), hp: w.$gameParty.members().map((a) => `${a.name()} ${a.hp}/${a.mhp} Lv${a.level}`).join("\u30FB") };
      });
      battles.push({ ...r, ms: Date.now() - inBattle });
      console.log(`     \u6226\u3044 ${r.troop}: ${r.won ? "\u52DD\u3061" : "\u8CA0\u3051"}\uFF08${r.hp}\uFF09${((Date.now() - inBattle) / 1e3).toFixed(0)} \u79D2`);
      inBattle = 0;
      t0 = Date.now();
    }
    if (s.scene === "Scene_Gameover" || s.scene === "Scene_Title") return s;
    if (s.scene === "Scene_Map" && !s.busy) return s;
    if (s.scene === "Scene_Battle" && !inBattle) {
      inBattle = Date.now();
      t0 = Date.now();
      if (battles.length === 0) await shot("first-battle");
      if (!battleScreen) await page.evaluate(quickBattle, battleMode === "win");
    }
    if (s.scene === "Scene_Shop" || s.scene === "Scene_Menu") await press("Escape");
    else if (s.scene !== "Scene_Map" || await page.evaluate(() => window.$gameMessage.isBusy())) await press("Enter");
    else await sleep(80);
    if (Date.now() - t0 > (inBattle ? limitMs * 5 : limitMs)) {
      await shot("stuck");
      throw new Error(`\u5834\u9762\u304C\u9032\u307E\u306A\u3044\uFF08${s.scene}\uFF09`);
    }
  }
}
var results = [];
var saved = false;
var explored = { talked: /* @__PURE__ */ new Set(), safe: /* @__PURE__ */ new Set(), failed: [] };
async function explore() {
  let s = await state(page);
  const kSafe = [0, 101, 401, 102, 402, 403, 404, 108, 408, 230, 249, 250, 213, 212, 223, 224, 225, 241, 242];
  const list = await page.evaluate((safe) => {
    const w = window;
    return w.$gameMap.events().filter((e) => e.page() && e._trigger === 0 && e.list().length > 1 && e.list().every((c) => safe.includes(c.code))).map((e) => ({ id: e.eventId(), name: e.event().name }));
  }, kSafe);
  for (const ev of list) {
    const key = `${s.mapId}:${ev.id}`;
    explored.safe.add(key);
    if (explored.talked.has(key)) continue;
    for (let n = 0; n < 400; ++n) {
      s = await settle();
      const r = await stepToward(page, ev.name, "talk");
      if (r === "missing" || r === "none") {
        explored.failed.push(`${key} ${ev.name}: ${r === "none" ? "\u6B69\u3051\u308B\u9053\u304C\u7121\u3044" : "\u5C45\u306A\u3044"}`);
        break;
      }
      if (r === "face") {
        const before = await page.evaluate(() => window.__kaedeStarts);
        await sleep(60);
        await press("Enter");
        await sleep(200);
        s = await settle();
        if (await page.evaluate(() => window.__kaedeStarts) > before) explored.talked.add(key);
        else explored.failed.push(`${key} ${ev.name}: \u8A71\u3057\u304B\u3051\u3066\u3082\u4F55\u3082\u59CB\u307E\u3089\u306A\u3044`);
        break;
      }
      await sleep(30);
    }
  }
  return s;
}
async function saveTest() {
  const t0 = Date.now(), before = await snapshot(page);
  let ok = false, note = "";
  try {
    await page.evaluate(async () => {
      const w = window;
      w.$gameSystem.onBeforeSave();
      await w.DataManager.saveGame(1);
    });
    await page.evaluate(async () => {
      const w = window;
      await w.DataManager.loadGame(1);
      w.$gameSystem.onAfterLoad();
      w.$gamePlayer.reserveTransfer(w.$gameMap.mapId(), w.$gamePlayer.x, w.$gamePlayer.y, w.$gamePlayer.direction(), 0);
      w.$gamePlayer.requestMapReload();
      w.SceneManager.goto(w.Scene_Map);
    });
    await sleep(500);
    await settle();
    const after = await snapshot(page);
    ok = after === before;
    note = ok ? "\u540C\u3058" : `\u9055\u3046: \u524D ${before.slice(0, 120)} / \u5F8C ${after.slice(0, 120)}`;
  } catch (e) {
    note = String(e);
  }
  await shot("save-load");
  results.push({ step: "save-load", ok, note, ms: Date.now() - t0 });
  console.log(`${ok ? "OK  " : "NG  "} save-load\uFF08${note}\uFF09`);
}
try {
  for (let i = 0; i < 300 && (await state(page)).scene !== "Scene_Title"; ++i) await sleep(100);
  await sleep(800);
  await page.evaluate(() => {
    const w = window;
    w.__kaedeStarts = 0;
    const start = w.Game_Event.prototype.start;
    w.Game_Event.prototype.start = function() {
      w.__kaedeStarts++;
      return start.call(this);
    };
  });
  if (battleMode !== "attack") await page.evaluate(() => {
    window.Game_Actor.prototype.isAutoBattle = () => true;
  });
  const starts = () => page.evaluate(() => window.__kaedeStarts);
  await shot("title");
  const resume = opt("--resume"), from = Math.max(1, Number(opt("--from") ?? 1));
  if (resume) await loadContents(page, readFileSync3(resume, "utf8"));
  else await press("Enter");
  for (let i = 0; i < 300 && (await state(page)).scene !== "Scene_Map"; ++i) await sleep(100);
  let s = await settle();
  await shot("start");
  if (out && has("--checkpoints")) mkdirSync2(join3(out, "checkpoints"), { recursive: true });
  for (const [idx, st] of steps.entries()) {
    if (idx + 1 < from) continue;
    const label = "talk" in st ? `talk:${st.talk}` : "touch" in st ? `touch:${st.touch}` : `expect:${st.expect}`;
    const t0 = Date.now();
    let ok = false, note = "";
    if ("expect" in st) {
      s = await settle();
      ok = st.expect === "title" ? s.scene === "Scene_Title" : st.expect === "gameover" ? s.scene === "Scene_Gameover" : s.scene === st.expect;
      note = s.scene;
    } else {
      const name = "talk" in st ? st.talk : st.touch, mode = "talk" in st ? "talk" : "touch";
      const startMap = s.mapId, seen = /* @__PURE__ */ new Map();
      for (let n = 0; n < 2e3; ++n) {
        s = await settle();
        if (s.scene !== "Scene_Map") {
          note = `${s.scene} \u306B\u306A\u3063\u305F`;
          break;
        }
        if (mode === "touch" && s.mapId !== startMap) {
          ok = true;
          break;
        }
        const at = `${s.x},${s.y}`, times = (seen.get(at) ?? 0) + 1;
        seen.set(at, times);
        if (times > 20) {
          note = `(${s.x}, ${s.y}) \u306E\u8FD1\u304F\u3092\u884C\u304D\u6765\u3057\u3066\u3044\u3066\u300C${name}\u300D\u3078\u9032\u3081\u306A\u3044\u3002\u5148\u306B\u6E08\u307E\u305B\u308B\u624B\u9806\uFF08\u8A71\u3059\u30FB\u53D6\u308B\u306A\u3069\uFF09\u304C\u629C\u3051\u3066\u3044\u306A\u3044\u304B\u3092\u898B\u308B`;
          break;
        }
        const r = await stepToward(page, name, mode);
        if (r === "missing") {
          note = `\u30DE\u30C3\u30D7 ${s.mapId} \u306B\u300C${name}\u300D\u304C\u7121\u3044`;
          break;
        }
        if (r === "none") {
          note = `(${s.x}, ${s.y}) \u304B\u3089\u300C${name}\u300D\u3078\u6B69\u3051\u308B\u9053\u304C\u7121\u3044`;
          break;
        }
        if (r === "face") {
          const before = await starts();
          await sleep(60);
          await press("Enter");
          await sleep(200);
          s = await settle();
          const started = await starts() > before;
          ok = started && (s.scene === "Scene_Map" || s.scene === "Scene_Title");
          note = started ? s.scene : "\u8A71\u3057\u304B\u3051\u3066\u3082\u4F55\u3082\u59CB\u307E\u3089\u306A\u3044";
          break;
        }
        if (r === "there") {
          s = await settle();
          if (s.mapId !== startMap) {
            ok = true;
            break;
          }
        }
        await sleep(30);
      }
    }
    await shot(label);
    results.push({ step: label, ok, note, ms: Date.now() - t0 });
    console.log(`${ok ? "OK  " : "NG  "} ${label}${note ? `\uFF08${note}\uFF09` : ""}  ${((Date.now() - t0) / 1e3).toFixed(1)} \u79D2`);
    if (!ok) break;
    if (out && has("--checkpoints") && s.scene === "Scene_Map") writeFileSync2(join3(out, "checkpoints", `${String(idx + 1).padStart(2, "0")}.json`), await saveContents(page));
    if (has("--explore") && s.scene === "Scene_Map") s = await explore();
    if (has("--save-test") && !saved && idx + 1 >= Math.ceil(steps.length / 2) && s.scene === "Scene_Map") {
      saved = true;
      await saveTest();
    }
  }
  if (has("--save-test") && !saved) results.push({ step: "save-load", ok: false, note: "\u5730\u56F3\u306E\u4E0A\u3067\u6B62\u307E\u308B\u6642\u304C\u7121\u304F\u3001\u8A66\u305B\u306A\u304B\u3063\u305F", ms: 0 });
} catch (e) {
  results.push({ step: "error", ok: false, note: String(e), ms: 0 });
  await shot("error").catch(() => void 0);
  console.log(`NG   ${String(e)}`);
}
var video = page.video();
await mz.close();
if (out && video) {
  const v = await video.path();
  if (existsSync2(v)) renameSync(v, join3(out, "play.webm"));
  try {
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join3(out, "play.webm"), "-c:v", "libx264", "-maxrate", "1000k", "-bufsize", "2000k", "-crf", "32", "-preset", "slow", "-pix_fmt", "yuv420p", "-an", join3(out, "play.mp4")]);
    rmSync(join3(out, "play.webm"));
  } catch {
  }
}
for (const e of errors) console.log(`\u30DA\u30FC\u30B8\u306E\u8AA4\u308A: ${e}`);
if (has("--explore")) {
  for (const f of explored.failed) console.log(`NG   explore ${f}`);
  console.log(`\u8A71\u3057\u304B\u3051\u305F\u4EBA: ${explored.talked.size}/${explored.safe.size}\uFF08\u65D7\u3092\u5909\u3048\u306A\u3044\u4EBA\u3060\u3051\uFF09`);
}
var okN = results.filter((r) => r.ok).length;
if (out && shots.length) writeSheet(out, shots, okN, ran, battles);
if (out) writeFileSync2(join3(out, "result.json"), JSON.stringify({ speed, steps: results, battles, shots, pageErrors: errors, explore: { talked: [...explored.talked], safe: [...explored.safe], failed: explored.failed } }, null, 2));
if (out) {
  for (const f of readdirSync2(out)) if (f.endsWith(".webm") && f !== "play.webm") console.log(`\u52D5\u753B\u306E\u6B8B\u308A: ${f}`);
}
var pass = okN === ran && errors.length === 0 && explored.failed.length === 0;
console.log(`Result: ${pass ? "PASS" : "FAIL"} ${okN}/${ran}`);
process.exit(pass ? 0 : 1);
function writeSheet(out2, shots2, okN2, total, battles2) {
  const half = (s) => {
    const o = { width: s.width >> 1, height: s.height >> 1, data: new Uint8Array((s.width >> 1) * (s.height >> 1) * 4) };
    for (let y = 0; y < o.height; ++y) for (let x = 0; x < o.width; ++x) for (let c = 0; c < 4; ++c) {
      let v = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) v += s.data[((y * 2 + dy) * s.width + x * 2 + dx) * 4 + c];
      o.data[(y * o.width + x) * 4 + c] = Math.round(v / 4);
    }
    return o;
  };
  const rows = [];
  for (let i = 0; i < shots2.length; i += 3) {
    const g = shots2.slice(i, i + 3);
    rows.push({ label: `${i + 1}-${i + g.length}`, cells: [0, 1, 2].map((k) => g[k] ? { img: half(decodePng(readFileSync3(join3(out2, g[k].file)))), note: g[k].step } : { img: null }) });
  }
  writeFileSync2(join3(out2, "sheet.png"), encodePng(buildSheet({
    title: `MZ \u3067\u81EA\u52D5\u3067\u904A\u3093\u3060\u753B\u9762\uFF08${okN2}/${total}\u30FB1/2 \u306B\u7E2E\u5C0F\uFF09`,
    lines: [`\u624B\u9806\u306F story.json \u306E playtest\u3002\u6226\u3044 ${battles2.length} \u56DE\uFF08${battles2.filter((b) => b.won).length} \u52DD\uFF09\u3002\u5B57\u306E\u4E0B\u306F\u624B\u9806\uFF08talk: \u8A71\u3059\u30FBtouch: \u8E0F\u3080\uFF09`],
    columns: ["1", "2", "3"],
    rows,
    zoom: 1
  }, loadFont())));
}
