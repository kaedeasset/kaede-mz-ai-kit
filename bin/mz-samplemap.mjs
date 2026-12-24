import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/make/mz-samplemap.mts
import { existsSync as existsSync2, readdirSync as readdirSync2, readFileSync as readFileSync2 } from "node:fs";
import { join as join2 } from "node:path";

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
  const out = new Uint8Array(12 + body.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  view.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
  return out;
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
  for (const r2 of sheet.rows) if (r2.cells.length !== nCol) throw new Error(`\u884C ${r2.label} \u306E\u5347\u304C ${r2.cells.length}\uFF08\u5217\u306F ${nCol}\uFF09`);
  const boxes = sheet.rows.map((r2) => rowBox(r2.cells));
  const labelW = Math.max(textWidth(font, "\u540D\u524D"), ...sheet.rows.flatMap((r2) => [textWidth(font, r2.label), textWidth(font, r2.sub ?? "")])) * T;
  const colW = Math.max(
    ...sheet.columns.map((c) => textWidth(font, c) * T),
    ...boxes.map((b) => b.w * Z),
    ...sheet.rows.flatMap((r2) => r2.cells.map((c) => textWidth(font, c.note ?? "") * T))
  ) + 8;
  const rowH = sheet.rows.map((r2, i) => Math.max(boxes[i].h * Z + 8 + (r2.cells.some((c) => c.note) ? lh + 4 : 0), r2.sub ? lh * 2 + 4 : lh));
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
  sheet.rows.forEach((r2, i) => {
    const b = boxes[i], h = rowH[i];
    drawText(img, font, M, oy + 4, r2.label, kInk, T);
    if (r2.sub) drawText(img, font, M, oy + 4 + lh + 4, r2.sub, kSub, T);
    r2.cells.forEach((c, k) => {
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

// packages/mz-ai-kit/common/core/MzSampleMap.ts
var sampleNote = (sample) => `kaede:sample ${String(sample).padStart(3, "0")}`;
var kSampleNoteRe = /kaede:sample (\d{3})/;
function addSampleMap(p) {
  const name2 = p.name.trim();
  if (!name2) throw new Error("\u540D\u524D\u304C\u7A7A");
  const infos2 = p.infos.map((x) => x ? { ...x } : null);
  const same = infos2.find((x) => x && x.name === name2) ?? null;
  if (same && !kSampleNoteRe.test(p.notes.get(same.id) ?? "")) throw new Error(`\u300C${name2}\u300D\u306F\u4EBA\u304C\u4F5C\u3063\u305F\u30DE\u30C3\u30D7\uFF08${same.id} \u756A\uFF09\u3068\u540C\u3058\u540D\u524D\u3002\u5225\u306E\u540D\u524D\u306B\u3059\u308B`);
  let parentId = 0;
  if (p.parent) {
    const par = infos2.find((x) => x && x.name === p.parent);
    if (!par) throw new Error(`\u89AA\u306E\u30DE\u30C3\u30D7\u300C${p.parent}\u300D\u304C\u7121\u3044`);
    parentId = par.id;
  }
  const id = same ? same.id : Math.max(0, ...infos2.map((x) => x?.id ?? 0)) + 1;
  const order = same ? same.order : Math.max(0, ...infos2.map((x) => x?.order ?? 0)) + 1;
  const info = { id, name: name2, parentId: same && !p.parent ? same.parentId : parentId, order, expanded: false, scrollX: same?.scrollX ?? 0, scrollY: same?.scrollY ?? 0 };
  while (infos2.length <= id) infos2.push(null);
  infos2[id] = info;
  const events = p.sample.events ?? [];
  const dropped = p.keepEvents ? 0 : events.filter(Boolean).length;
  const note = String(p.sample.note ?? "");
  const map = { ...p.sample, note: `${sampleNote(p.sampleNo)}${note ? "\n" + note : ""}`, events: p.keepEvents ? events : [null] };
  return { id, replaced: !!same, infos: infos2, map, droppedEvents: dropped };
}
function sampleRow(no2, m) {
  const bgm = m.bgm?.name ?? "";
  return {
    no: no2,
    width: Number(m.width),
    height: Number(m.height),
    tilesetId: Number(m.tilesetId),
    events: (m.events ?? []).filter(Boolean).length,
    encounters: (m.encounterList ?? []).length,
    bgm,
    battleback: [m.battleback1Name, m.battleback2Name].filter(Boolean).join("/")
  };
}

// packages/mz-ai-kit/common/mz-project.mts
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
var isMzProject = (dir2) => existsSync(join(dir2, "data", "System.json")) && existsSync(join(dir2, "js", "rmmz_core.js"));
var readData = (dir2, name2) => JSON.parse(readFileSync(join(dir2, "data", `${name2}.json`), "utf8"));
function noteWritten(dir2, rel) {
  const f = process.env.KAEDE_MZ_WRITTEN;
  if (!f) return;
  try {
    appendFileSync(f, JSON.stringify({ mz: resolve(dir2), file: rel.replace(/\\/g, "/") }) + "\n");
  } catch {
  }
}
var writeData = (dir2, name2, v) => {
  writeFileSync(join(dir2, "data", `${name2}.json`), JSON.stringify(v));
  noteWritten(dir2, `data/${name2}.json`);
};
var mapFile = (id) => `Map${String(id).padStart(3, "0")}`;
var writeOut = (file, data) => {
  mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(file, data);
};
function mzEditorRunning() {
  if (process.platform !== "win32") return false;
  try {
    return /RPGMZ\.exe/i.test(execFileSync("tasklist", ["/FI", "IMAGENAME eq RPGMZ.exe"], { encoding: "utf8" }));
  } catch {
    return false;
  }
}
function guardWrite(dir2, force) {
  if (!isMzProject(dir2)) return `${dir2} \u306F MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u3067\u306A\u3044\uFF08data/System.json \u3068 js/rmmz_core.js \u304C\u8981\u308B\uFF09`;
  if (!force && mzEditorRunning()) return "MZ \u306E\u30A8\u30C7\u30A3\u30BF\u304C\u958B\u3044\u3066\u3044\u308B\u3002\u958B\u3044\u305F\u307E\u307E\u66F8\u304F\u3068 MZ \u306E\u4FDD\u5B58\u3067\u6D88\u3048\u308B\u306E\u3067\u3001MZ \u3092\u9589\u3058\u3066\u304B\u3089\u3082\u3046\u4E00\u5EA6\uFF08--force \u3067\u898B\u5F35\u308A\u3092\u5916\u3059\uFF09";
  return null;
}
function backupData(dir2, root) {
  const d = /* @__PURE__ */ new Date(), p = (n) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const proj = resolve(dir2);
  let base = resolve(root ?? join(process.cwd(), "backup"));
  const rel = relative(proj, base);
  if (rel === "" || !rel.startsWith("..") && !isAbsolute(rel)) base = join(dirname(proj), `${basename(proj)}-kaede-backup`);
  let to = join(base, `${stamp}-${basename(proj)}`);
  for (let n = 2; existsSync(to); ++n) to = join(base, `${stamp}-${basename(proj)}-${n}`);
  mkdirSync(to, { recursive: true });
  cpSync(join(dir2, "data"), join(to, "data"), { recursive: true });
  return to;
}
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

// packages/mz-ai-kit/make/mz-samplemap.mts
var { pos, opt, has } = parseArgs(process.argv.slice(2), ["--list", "--keep-events", "--force"]);
var [dir] = pos;
var fail = (why2) => {
  console.log(why2);
  console.log("Result: FAIL");
  process.exit(1);
};
if (!dir || !isMzProject(dir) || !has("--list") && !opt("--add")) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-samplemap.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> --list [--sheet <\u7D75\u3092\u66F8\u304F\u6240>] [--app <MZ \u306E\u5165\u308C\u7269>]");
  console.log("        node bin/mz-samplemap.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> --add <\u898B\u672C\u306E\u756A\u53F7> --name <\u30DE\u30C3\u30D7\u306E\u540D\u524D> [--parent <\u89AA\u306E\u30DE\u30C3\u30D7\u306E\u540D\u524D>] [--keep-events] [--force] [--backup <\u63A7\u3048\u306E\u6240>] [--app <MZ \u306E\u5165\u308C\u7269>]");
  fail("");
}
function findApp() {
  const ok = (d) => existsSync2(join2(d, "samplemaps", "Map001.json"));
  const given = opt("--app");
  if (given) return ok(given) ? given : null;
  const steams = ["C:/Program Files (x86)/Steam", "C:/Program Files/Steam"];
  const libs = new Set(steams);
  for (const s of steams) {
    const vdf = join2(s, "steamapps", "libraryfolders.vdf");
    if (existsSync2(vdf)) for (const m of readFileSync2(vdf, "utf8").matchAll(/"path"\s+"([^"]+)"/g)) libs.add(m[1].replace(/\\\\/g, "/"));
  }
  for (const l of libs) {
    const d = join2(l, "steamapps", "common", "RPG Maker MZ");
    if (ok(d)) return d;
  }
  for (const d of ["D:/SteamLibrary/steamapps/common/RPG Maker MZ", "E:/SteamLibrary/steamapps/common/RPG Maker MZ"]) if (ok(d)) return d;
  return null;
}
var app = findApp() ?? fail("MZ \u306E\u5165\u308C\u7269\uFF08samplemaps/ \u306E\u3042\u308B\u6240\uFF09\u304C\u898B\u3064\u304B\u3089\u306A\u3044\u3002--app \u3067\u6E21\u3059");
var sdir = join2(app, "samplemaps");
var nos = readdirSync2(sdir).map((n) => /^Map(\d{3})\.json$/.exec(n)?.[1]).filter((x) => !!x).map(Number).sort((a, b) => a - b);
var readSample = (no2) => JSON.parse(readFileSync2(join2(sdir, `${mapFile(no2)}.json`), "utf8"));
var tilesets = readData(dir, "Tilesets");
var tsName = (id) => tilesets[id]?.name ?? `\u30BF\u30A4\u30EB\u30BB\u30C3\u30C8 ${id}`;
if (has("--list")) {
  const rows = nos.map((no2) => sampleRow(no2, readSample(no2)));
  console.log("\u756A\u53F7  \u5E45\xD7\u9AD8    \u30BF\u30A4\u30EB\u30BB\u30C3\u30C8          \u30A4\u30D9\u30F3\u30C8 \u6226\u95D8\u80CC\u666F");
  for (const r2 of rows) console.log(`${String(r2.no).padStart(3, "0")}  ${`${r2.width}\xD7${r2.height}`.padEnd(8)} ${`${r2.tilesetId} ${tsName(r2.tilesetId)}`.padEnd(20)} ${String(r2.events).padStart(4)}   ${r2.battleback}`);
  const sheetDir = opt("--sheet");
  if (sheetDir) {
    const font = loadFont();
    const shrink = (s, w) => {
      const k = Math.max(1, s.width / w), ow = Math.round(s.width / k), oh = Math.round(s.height / k);
      const o = { width: ow, height: oh, data: new Uint8Array(ow * oh * 4) };
      for (let y = 0; y < oh; ++y) for (let x = 0; x < ow; ++x) {
        const si = (Math.min(s.height - 1, Math.floor(y * k)) * s.width + Math.min(s.width - 1, Math.floor(x * k))) * 4;
        o.data.set(s.data.subarray(si, si + 4), (y * ow + x) * 4);
      }
      return o;
    };
    let n = 0;
    for (let i = 0; i < rows.length; i += 30) {
      const page = rows.slice(i, i + 30), lines = [];
      for (let j = 0; j < page.length; j += 6) lines.push(page.slice(j, j + 6));
      const sheet = buildSheet({
        title: `MZ \u306E\u898B\u672C\u306E\u30DE\u30C3\u30D7 ${String(page[0].no).padStart(3, "0")}-${String(page.at(-1).no).padStart(3, "0")}`,
        lines: ["\u756A\u53F7\u30FB\u5E45\xD7\u9AD8\u30FB\u30BF\u30A4\u30EB\u30BB\u30C3\u30C8\u3002\u8DB3\u3059\u3068\u304D\u306F --add <\u756A\u53F7> --name <\u540D\u524D>"],
        columns: ["1", "2", "3", "4", "5", "6"],
        rows: lines.map((g) => ({ label: String(g[0].no).padStart(3, "0"), cells: [0, 1, 2, 3, 4, 5].map((k) => {
          const r2 = g[k];
          if (!r2) return { img: null };
          const png = join2(sdir, `${mapFile(r2.no)}.png`);
          return { img: existsSync2(png) ? shrink(decodePng(readFileSync2(png)), 200) : null, note: `${String(r2.no).padStart(3, "0")} ${r2.width}\xD7${r2.height} ${tsName(r2.tilesetId)}` };
        }) })),
        zoom: 1
      }, font);
      writeOut(join2(sheetDir, `samplemaps-${String(++n).padStart(2, "0")}.png`), encodePng(sheet));
    }
    console.log(`\u4E00\u89A7\u306E\u7D75: ${sheetDir}/samplemaps-01.png \u301C ${String(n).padStart(2, "0")}.png\uFF08${n} \u679A\uFF09`);
  }
  console.log(`\u898B\u672C\u306E\u30DE\u30C3\u30D7: ${rows.length}\uFF08${app}\uFF09`);
  console.log("Result: PASS");
  process.exit(0);
}
var no = Number(opt("--add"));
if (!nos.includes(no)) fail(`\u898B\u672C\u306E\u30DE\u30C3\u30D7 ${opt("--add")} \u304C\u7121\u3044\uFF08--list \u3067\u756A\u53F7\u3092\u898B\u308B\uFF09`);
var name = opt("--name") ?? fail('--name \u3067\u30DE\u30C3\u30D7\u306E\u540D\u524D\u3092\u4ED8\u3051\u308B\uFF08story.json \u306E "map" \u3067\u6307\u3059\u540D\u524D\uFF09');
var why = guardWrite(dir, has("--force"));
if (why) fail(why);
var infos = readData(dir, "MapInfos");
var notes = /* @__PURE__ */ new Map();
for (const x of infos) if (x && existsSync2(join2(dir, "data", `${mapFile(x.id)}.json`))) notes.set(x.id, String(readData(dir, mapFile(x.id)).note ?? ""));
var r;
try {
  r = addSampleMap({ infos, notes, sample: readSample(no), sampleNo: no, name, parent: opt("--parent") ?? void 0, keepEvents: has("--keep-events") });
} catch (e) {
  fail(String(e.message));
}
console.log(`\u63A7\u3048: ${backupData(dir, opt("--backup"))}`);
writeData(dir, mapFile(r.id), r.map);
writeData(dir, "MapInfos", r.infos);
var tid = Number(r.map.tilesetId);
console.log(`${r.replaced ? "\u5165\u308C\u76F4\u3057\u305F" : "\u8DB3\u3057\u305F"}: \u898B\u672C ${String(no).padStart(3, "0")} \u2192 ${r.id} \u756A\u300C${name}\u300D\uFF08${r.map.width}\xD7${r.map.height}\u30FB${tsName(tid)}\uFF09${r.droppedEvents ? `\u30FB\u898B\u672C\u306E\u30A4\u30D9\u30F3\u30C8 ${r.droppedEvents} \u3092\u5916\u3057\u305F` : ""}`);
if (!tilesets[tid]) console.log(`\u6CE8\u610F \u30BF\u30A4\u30EB\u30BB\u30C3\u30C8 ${tid} \u304C\u3053\u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306B\u7121\u3044\u3002MZ \u306E\u30C7\u30FC\u30BF\u30D9\u30FC\u30B9\u3067\u8DB3\u3059`);
console.log(`\u5370: ${sampleNote(no)}\uFF08\u30DE\u30C3\u30D7\u306E\u30E1\u30E2\u6B04\u3002story.json \u3067\u306F "map": "${name}" \u3067\u6307\u3059\uFF09`);
console.log("Result: PASS");
