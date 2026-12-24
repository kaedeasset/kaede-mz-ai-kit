import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/make/mz-view.mts
import { existsSync as existsSync2, readFileSync as readFileSync2 } from "node:fs";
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

// packages/mz-ai-kit/common/core/MzStory.ts
var kStoryNote = "kaede:story";
var kLineChars = 26;
var kLineCharsFace = 20;

// packages/mz-ai-kit/common/core/MzLint.ts
var kDirs = [2, 4, 6, 8];
var dx = (d) => d === 6 ? 1 : d === 4 ? -1 : 0;
var dy = (d) => d === 2 ? 1 : d === 8 ? -1 : 0;
var rev = (d) => 10 - d;
function mzPassable(m2, flags2, x, y, d) {
  if (x < 0 || y < 0 || x >= m2.width || y >= m2.height) return false;
  const bit = 1 << d / 2 - 1 & 15, N = m2.width * m2.height, i = y * m2.width + x;
  for (let z = 3; z >= 0; --z) {
    const f = flags2[m2.data[z * N + i] ?? 0] ?? 0;
    if (f & 16) continue;
    if ((f & bit) === 0) return true;
    if ((f & bit) === bit) return false;
  }
  return false;
}
function mzCanMove(m2, flags2, x, y, d, blocked) {
  const x2 = x + dx(d), y2 = y + dy(d);
  if (x2 < 0 || y2 < 0 || x2 >= m2.width || y2 >= m2.height) return false;
  if (blocked?.has(y2 * m2.width + x2)) return false;
  return mzPassable(m2, flags2, x, y, d) && mzPassable(m2, flags2, x2, y2, rev(d));
}
function mzStandable(m2, flags2, x, y) {
  return kDirs.some((d) => mzPassable(m2, flags2, x, y, d));
}
var isBlocking = (p) => !p.through && p.priorityType === 1;
var startsBy = (p) => p.trigger;
function blockedCells(m2) {
  const s = /* @__PURE__ */ new Set();
  for (const e of m2.events) if (e && e.pages.some(isBlocking)) s.add(e.y * m2.width + e.x);
  return s;
}
function lintMzProject(p) {
  const errors = [], warnings = [];
  const mapName = (id2) => `Map${String(id2).padStart(3, "0")}\uFF08${p.maps.get(id2)?.name ?? "?"}\uFF09`;
  const flagsOf = (m2) => p.flags.get(m2.tilesetId) ?? [];
  const switchOn = /* @__PURE__ */ new Set(), switchUsed = /* @__PURE__ */ new Map();
  const transfers = [];
  const needFile = (kind, name, where) => {
    if (name && !p.files.has(`${kind}/${name}`)) errors.push({ rule: "L-FILE", message: `${kind}/${name} \u304C\u7121\u3044`, where });
  };
  let storyEvents = 0;
  for (const m2 of p.maps.values()) {
    const seen = /* @__PURE__ */ new Map();
    for (const e of m2.events) {
      if (!e) continue;
      const where = `${mapName(m2.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09`;
      if (e.note === kStoryNote) storyEvents++;
      if (e.x < 0 || e.y < 0 || e.x >= m2.width || e.y >= m2.height) errors.push({ rule: "L-POS", message: "\u30DE\u30C3\u30D7\u306E\u5916\u306B\u3042\u308B", where });
      const k = e.y * m2.width + e.x;
      if (seen.has(k)) errors.push({ rule: "L-POS", message: `${seen.get(k)} \u3068\u540C\u3058\u30DE\u30B9\u306B\u3042\u308B`, where });
      seen.set(k, e.name);
      for (const pg of e.pages) {
        needFile("img/characters", pg.image.characterName, where);
        if (pg.conditions.switch1Valid) switchUsed.set(pg.conditions.switch1Id, where);
        if (pg.conditions.switch2Valid) switchUsed.set(pg.conditions.switch2Id, where);
        for (let i = 0; i < pg.list.length; ++i) {
          const c = pg.list[i], a = c.parameters;
          if (c.code === 101) {
            needFile("img/faces", String(a[0] ?? ""), where);
            const limit = a[0] ? kLineCharsFace : kLineChars;
            for (let j = i + 1; pg.list[j]?.code === 401; ++j) {
              const t = String(pg.list[j].parameters[0]).replace(/\\[A-Za-z]+\[[^\]]*\]/g, "");
              if ([...t].length > limit) warnings.push({ rule: "L-TEXT", message: `1 \u884C\u304C ${limit} \u5B57\u3092\u8D85\u3048\u3066\u7A93\u304B\u3089\u306F\u307F\u51FA\u3059: ${t}`, where });
            }
          }
          if (c.code === 121 && a[2] === 0) for (let s = Number(a[0]); s <= Number(a[1]); ++s) switchOn.add(s);
          if (c.code === 111 && a[0] === 0) switchUsed.set(Number(a[1]), where);
          if (c.code === 201 && a[0] === 0) transfers.push({ from: where, map: Number(a[1]), x: Number(a[2]), y: Number(a[3]) });
          if (c.code === 301 && a[0] === 0 && !p.troops.has(Number(a[1]))) errors.push({ rule: "L-DB", message: `\u6575\u306E\u7FA4\u308C ${a[1]} \u304C\u7121\u3044`, where });
          if (c.code === 241 || c.code === 245 || c.code === 249 || c.code === 250) {
            const dir2 = { 241: "audio/bgm", 245: "audio/bgs", 249: "audio/me", 250: "audio/se" }[c.code];
            needFile(dir2, String(a[0]?.name ?? ""), where);
          }
        }
      }
    }
  }
  for (const [s, where] of switchUsed) if (!switchOn.has(s)) warnings.push({ rule: "L-SWITCH", message: `\u30B9\u30A4\u30C3\u30C1 ${s} \u3092\u898B\u3066\u3044\u308B\u304C\u3001\u3069\u3053\u3067\u3082 ON \u306B\u3057\u3066\u3044\u306A\u3044`, where });
  for (const t of transfers) {
    const m2 = p.maps.get(t.map);
    if (!m2) {
      errors.push({ rule: "L-TRANSFER", message: `\u884C\u304D\u5148\u306E\u30DE\u30C3\u30D7 ${t.map} \u304C\u7121\u3044`, where: t.from });
      continue;
    }
    if (t.x < 0 || t.y < 0 || t.x >= m2.width || t.y >= m2.height) errors.push({ rule: "L-TRANSFER", message: `\u884C\u304D\u5148 (${t.x}, ${t.y}) \u304C ${mapName(m2.id)} \u306E\u5916`, where: t.from });
    else if (!mzStandable(m2, flagsOf(m2), t.x, t.y)) errors.push({ rule: "L-TRANSFER", message: `\u884C\u304D\u5148 (${t.x}, ${t.y}) \u306F\u901A\u308C\u306A\u3044\u30DE\u30B9\uFF08\u58C1\u30FB\u6C34\u306A\u3069\uFF09`, where: t.from });
  }
  for (const m2 of p.maps.values()) {
    const N = m2.width * m2.height, regions = /* @__PURE__ */ new Set();
    for (let i = 0; i < N; ++i) regions.add(m2.data[5 * N + i] ?? 0);
    for (const enc of m2.encounterList ?? []) {
      if (!p.troops.has(enc.troopId)) errors.push({ rule: "L-DB", message: `\u30A8\u30F3\u30AB\u30A6\u30F3\u30C8\u306E\u6575\u306E\u7FA4\u308C ${enc.troopId} \u304C\u7121\u3044`, where: mapName(m2.id) });
      const missing = enc.regionSet.filter((r) => !regions.has(r));
      if (enc.regionSet.length && missing.length === enc.regionSet.length) warnings.push({ rule: "L-ENC", message: `\u7FA4\u308C ${enc.troopId} \u306F\u30EA\u30FC\u30B8\u30E7\u30F3 ${missing.join("\u30FB")} \u306B\u51FA\u308B\u304C\u3001\u30DE\u30C3\u30D7\u306B\u305D\u306E\u30EA\u30FC\u30B8\u30E7\u30F3\u304C\u5857\u3089\u308C\u3066\u3044\u306A\u3044\uFF08\u51FA\u306A\u3044\uFF09`, where: mapName(m2.id) });
    }
  }
  const links = /* @__PURE__ */ new Set();
  for (const m2 of p.maps.values()) for (const e of m2.events) if (e) {
    for (const pg of e.pages) for (const c of pg.list)
      if (c.code === 201 && c.parameters[0] === 0) links.add(`${m2.id}>${c.parameters[1]}`);
  }
  for (const l of links) {
    const [a, b] = l.split(">");
    if (a !== b && !links.has(`${b}>${a}`) && p.maps.has(Number(b))) warnings.push({ rule: "L-PAIR", message: `${mapName(Number(b))} \u3078\u884C\u3051\u308B\u304C\u3001\u305D\u3053\u304B\u3089\u623B\u308B\u5834\u6240\u79FB\u52D5\u304C\u7121\u3044\uFF08\u4E00\u65B9\u901A\u884C\u306A\u3089\u3001\u305D\u308C\u3067\u3088\u3044\u304B\u4EBA\u304C\u898B\u308B\uFF09`, where: mapName(Number(a)) });
  }
  const reached2 = /* @__PURE__ */ new Map();
  const reachedEv = /* @__PURE__ */ new Set();
  const sm = p.maps.get(p.start.mapId);
  if (!sm) errors.push({ rule: "L-START", message: `\u59CB\u307E\u308A\u306E\u30DE\u30C3\u30D7 ${p.start.mapId} \u304C\u7121\u3044`, where: "System.json" });
  else if (!mzStandable(sm, flagsOf(sm), p.start.x, p.start.y)) errors.push({ rule: "L-START", message: `\u59CB\u307E\u308A\u306E\u5834\u6240 (${p.start.x}, ${p.start.y}) \u306F\u901A\u308C\u306A\u3044\u30DE\u30B9`, where: "System.json" });
  const queue = sm ? [[sm.id, p.start.x, p.start.y]] : [];
  const blockedOf = /* @__PURE__ */ new Map();
  while (queue.length) {
    const [mid, x, y] = queue.shift();
    const m2 = p.maps.get(mid);
    if (!m2) continue;
    const seen = reached2.get(mid) ?? /* @__PURE__ */ new Set();
    reached2.set(mid, seen);
    if (seen.has(y * m2.width + x)) continue;
    seen.add(y * m2.width + x);
    const blocked = blockedOf.get(mid) ?? blockedCells(m2);
    blockedOf.set(mid, blocked);
    const flags2 = flagsOf(m2);
    for (const e of m2.events) {
      if (!e) continue;
      const here = e.x === x && e.y === y;
      const front = kDirs.some((d) => e.x === x + dx(d) && e.y === y + dy(d));
      if (!here && !front) continue;
      const ok = e.pages.some((pg) => startsBy(pg) <= 2 && (here ? pg.priorityType !== 1 : pg.priorityType === 1));
      if (!ok && !e.pages.some((pg) => startsBy(pg) >= 3)) continue;
      reachedEv.add(`${mid}:${e.id}`);
      for (const pg of e.pages) for (const c of pg.list) if (c.code === 201 && c.parameters[0] === 0) queue.push([Number(c.parameters[1]), Number(c.parameters[2]), Number(c.parameters[3])]);
    }
    for (const e of m2.events) if (e && e.pages.some((pg) => startsBy(pg) >= 3) && !reachedEv.has(`${mid}:${e.id}`)) {
      reachedEv.add(`${mid}:${e.id}`);
      for (const pg of e.pages) for (const c of pg.list) if (c.code === 201 && c.parameters[0] === 0) queue.push([Number(c.parameters[1]), Number(c.parameters[2]), Number(c.parameters[3])]);
    }
    for (const d of kDirs) if (mzCanMove(m2, flags2, x, y, d, blocked)) queue.push([mid, x + dx(d), y + dy(d)]);
  }
  let reachedEvents = 0;
  for (const m2 of p.maps.values())
    for (const e of m2.events) {
      if (!e) continue;
      if (e.note !== kStoryNote) {
        const has = e.pages.some((pg) => pg.list.some((c) => c.code !== 0) || pg.image.characterName);
        if (has && !reachedEv.has(`${m2.id}:${e.id}`) && reached2.has(m2.id)) warnings.push({ rule: "L-REACH", message: "\u59CB\u307E\u308A\u306E\u5834\u6240\u304B\u3089\u6B69\u3044\u3066\u5C4A\u304B\u306A\u3044\uFF08\u4EBA\u304C\u7F6E\u3044\u305F\u30A4\u30D9\u30F3\u30C8\uFF09", where: `${mapName(m2.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09` });
        continue;
      }
      if (reachedEv.has(`${m2.id}:${e.id}`)) reachedEvents++;
      else errors.push({ rule: "L-REACH", message: "\u59CB\u307E\u308A\u306E\u5834\u6240\u304B\u3089\u6B69\u3044\u3066\u5C4A\u304B\u306A\u3044\uFF08\u58C1\u306B\u56F2\u307E\u308C\u3066\u3044\u308B\u30FB\u5834\u6240\u79FB\u52D5\u304C\u3064\u306A\u304C\u3063\u3066\u3044\u306A\u3044\uFF09", where: `${mapName(m2.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09` });
    }
  return { errors, warnings, reached: reached2, storyEvents, reachedEvents, reachedEventIds: reachedEv };
}

// packages/rpg/src/export/MzFormat.ts
var kMzTile = 48;
var kHalf = kMzTile / 2;
var kMzId = { B: 0, C: 256, D: 512, E: 768, A5: 1536, A1: 2048, A2: 2816, A3: 4352, A4: 5888, max: 8192 };
var kMzSlots = ["A1", "A2", "A3", "A4", "A5", "B", "C", "D", "E"];
var kMzFlag = { down: 1, left: 2, right: 4, up: 8, star: 16, all4: 15 };
var kMzFloorShapes = (() => {
  const s = [];
  for (let b = 0; b < 16; ++b) s.push([b & 1 ? 3 : 4, b & 2 ? 3 : 4, b & 8 ? 3 : 4, b & 4 ? 3 : 4]);
  const pair = [[4, 4], [3, 4], [4, 3], [3, 3]];
  for (const [tr, br] of pair) s.push([2, tr, 2, br]);
  for (const [bl, br] of [[4, 4], [4, 3], [3, 4], [3, 3]]) s.push([1, 1, bl, br]);
  for (const [tl, bl] of [[4, 4], [4, 3], [3, 4], [3, 3]]) s.push([tl, 2, bl, 2]);
  for (const [tl, tr] of [[4, 4], [3, 4], [4, 3], [3, 3]]) s.push([tl, tr, 1, 1]);
  s.push([2, 2, 2, 2], [1, 1, 1, 1]);
  s.push([0, 1, 2, 4], [0, 1, 2, 3]);
  s.push([1, 0, 4, 2], [1, 0, 3, 2]);
  s.push([4, 2, 1, 0], [3, 2, 1, 0]);
  s.push([2, 4, 0, 1], [2, 3, 0, 1]);
  s.push([0, 0, 2, 2], [0, 1, 0, 1], [2, 2, 0, 0], [1, 0, 1, 0], [0, 0, 0, 0]);
  return s;
})();
var kMzWallShapes = (() => {
  const s = [];
  const st = (hOpen, vOpen) => hOpen && vOpen ? 0 : hOpen ? 2 : vOpen ? 1 : 4;
  for (let b = 0; b < 16; ++b) {
    const l = !!(b & 1), t = !!(b & 2), r = !!(b & 4), d = !!(b & 8);
    s.push([st(l, t), st(r, t), st(l, d), st(r, d)]);
  }
  return s;
})();
var key = (q) => q.join("");
var floorIndex = new Map(kMzFloorShapes.map((q, i) => [key(q), i]));
var wallIndex = new Map(kMzWallShapes.map((q, i) => [key(q), i]));
function mzFloorHalf(q, state) {
  const right = q % 2 === 1, bottom = q >= 2;
  switch (state) {
    case 0:
      return [right ? 3 : 0, bottom ? 5 : 2];
    case 1:
      return [right ? 1 : 2, bottom ? 5 : 2];
    case 2:
      return [right ? 3 : 0, bottom ? 3 : 4];
    case 3:
      return [right ? 3 : 2, bottom ? 1 : 0];
    default:
      return [right ? 1 : 2, bottom ? 3 : 4];
  }
}
function mzWallHalf(q, state) {
  const right = q % 2 === 1, bottom = q >= 2;
  const hOpen = state === 0 || state === 2, vOpen = state === 0 || state === 1;
  return [hOpen ? right ? 3 : 0 : right ? 1 : 2, vOpen ? bottom ? 3 : 0 : bottom ? 1 : 2];
}
function mzTileOrigin(id2) {
  if (id2 < 0 || id2 >= kMzId.max) return null;
  if (id2 < kMzId.A5) {
    const slot = ["B", "C", "D", "E"][Math.floor(id2 / 256)];
    const n = id2 % 256;
    return { slot, x: (Math.floor(n / 128) * 8 + n % 8) * kMzTile, y: Math.floor(n % 128 / 8) * kMzTile };
  }
  if (id2 < kMzId.A1) {
    const n = id2 - kMzId.A5;
    return n < 128 ? { slot: "A5", x: n % 8 * kMzTile, y: Math.floor(n / 8) * kMzTile } : null;
  }
  if (id2 >= kMzId.A2 && id2 < kMzId.A3) {
    const kind = Math.floor((id2 - kMzId.A2) / 48), shape = (id2 - kMzId.A2) % 48;
    return { slot: "A2", x: kind % 8 * 2 * kMzTile, y: Math.floor(kind / 8) * 3 * kMzTile, kind, shape };
  }
  if (id2 >= kMzId.A3 && id2 < kMzId.A4) {
    const kind = Math.floor((id2 - kMzId.A3) / 48), shape = (id2 - kMzId.A3) % 48;
    return { slot: "A3", x: kind % 8 * 2 * kMzTile, y: Math.floor(kind / 8) * 2 * kMzTile, kind, shape };
  }
  return null;
}
function mzNormalHalfPx(id2, q) {
  const o = mzTileOrigin(id2);
  if (!o || o.kind !== void 0) return null;
  return { slot: o.slot, x: o.x + q % 2 * kHalf, y: o.y + Math.floor(q / 2) * kHalf };
}
function mzAutoHalfPx(id2, q) {
  const o = mzTileOrigin(id2);
  if (!o || o.kind === void 0 || o.shape === void 0) return null;
  const table = o.slot === "A3" ? kMzWallShapes : kMzFloorShapes;
  if (o.slot === "A2" && o.shape === 47) return { slot: "A2", x: o.x + q % 2 * kHalf, y: o.y + Math.floor(q / 2) * kHalf };
  const shape = table[o.shape];
  if (!shape) return null;
  const [hx, hy] = o.slot === "A3" ? mzWallHalf(q, shape[q]) : mzFloorHalf(q, shape[q]);
  return { slot: o.slot, x: o.x + hx * kHalf, y: o.y + hy * kHalf };
}
var isMzAuto = (id2) => id2 >= kMzId.A1 && id2 < kMzId.max;

// packages/rpg/src/export/MzMapRead.ts
function mzCellDraws(map, flags2, x, y) {
  const out = [0, 1, 2, 3].map(() => ({ below: [], above: [] }));
  const N = map.width * map.height, i = y * map.width + x;
  for (let z = 0; z < 4; ++z) {
    const id2 = map.data[z * N + i] ?? 0;
    if (id2 <= 0) continue;
    const above = ((flags2[id2] ?? 0) & kMzFlag.star) !== 0;
    for (let q = 0; q < 4; ++q) {
      const p = isMzAuto(id2) ? mzAutoHalfPx(id2, q) : mzNormalHalfPx(id2, q);
      if (p) (above ? out[q].above : out[q].below).push({ ...p, z });
    }
  }
  return out;
}
var kEnterEdge = { down: kMzFlag.up, up: kMzFlag.down, left: kMzFlag.right, right: kMzFlag.left };

// packages/mz-ai-kit/common/mz-project.mts
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
var isMzProject = (dir2) => existsSync(join(dir2, "data", "System.json")) && existsSync(join(dir2, "js", "rmmz_core.js"));
var readData = (dir2, name) => JSON.parse(readFileSync(join(dir2, "data", `${name}.json`), "utf8"));
var mapFile = (id2) => `Map${String(id2).padStart(3, "0")}`;
var writeOut = (file, data) => {
  mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(file, data);
};
function mapResolver(dir2) {
  const infos = readData(dir2, "MapInfos");
  return (ref2) => {
    if (typeof ref2 === "number") return infos[ref2] ? ref2 : null;
    if (/^\d+$/.test(ref2)) return infos[Number(ref2)] ? Number(ref2) : null;
    if (ref2.startsWith("kaede:")) {
      const want = ref2.slice(6);
      for (const i of infos) if (i && existsSync(join(dir2, "data", `${mapFile(i.id)}.json`))) {
        const note = String(readData(dir2, mapFile(i.id)).note ?? "");
        if (new RegExp(`\u30DE\u30C3\u30D7 ${want} \u304B\u3089\u66F8\u304D\u51FA\u3057\u305F`).test(note)) return i.id;
      }
      return null;
    }
    return infos.find((i) => i && i.name === ref2)?.id ?? null;
  };
}
function fileSet(dir2) {
  const s = /* @__PURE__ */ new Set();
  for (const sub of ["img/characters", "img/faces", "audio/bgm", "audio/bgs", "audio/me", "audio/se"]) {
    const d = join(dir2, sub);
    if (existsSync(d)) for (const f of readdirSync(d)) s.add(`${sub}/${f.replace(/\.[^.]+$/, "")}`);
  }
  return s;
}
function readLintProject(dir2) {
  const infos = readData(dir2, "MapInfos");
  const maps = /* @__PURE__ */ new Map();
  for (const i of infos) {
    if (!i || !existsSync(join(dir2, "data", `${mapFile(i.id)}.json`))) continue;
    const m2 = readData(dir2, mapFile(i.id));
    maps.set(i.id, { id: i.id, name: i.name, width: m2.width, height: m2.height, data: m2.data, tilesetId: m2.tilesetId, events: m2.events ?? [], encounterList: m2.encounterList ?? [] });
  }
  const flags2 = /* @__PURE__ */ new Map();
  readData(dir2, "Tilesets").forEach((t) => {
    if (t) flags2.set(t.id, t.flags);
  });
  const sys = readData(dir2, "System");
  const troops = new Set(readData(dir2, "Troops").filter((t) => t && t.members?.length).map((t) => t.id));
  return { maps, flags: flags2, start: { mapId: sys.startMapId, x: sys.startX, y: sys.startY }, troops, files: fileSet(dir2) };
}
function parseArgs(argv, flags2 = []) {
  const pos2 = [];
  for (let i = 0; i < argv.length; ++i) {
    if (argv[i].startsWith("--")) {
      if (!flags2.includes(argv[i])) ++i;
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

// packages/mz-ai-kit/make/mz-view.mts
var { pos, opt } = parseArgs(process.argv.slice(2));
var [dir, ref] = pos;
if (!dir || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-view.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> [\u30DE\u30C3\u30D7] [--png <\u7D75>]");
  console.log("Result: FAIL");
  process.exit(1);
}
var proj = readLintProject(dir);
if (!ref) {
  for (const m2 of proj.maps.values()) console.log(`${String(m2.id).padStart(3)}  ${m2.name}  ${m2.width}\xD7${m2.height}  \u30A4\u30D9\u30F3\u30C8 ${m2.events.filter(Boolean).length}`);
  console.log(`\u59CB\u307E\u308A: \u30DE\u30C3\u30D7 ${proj.start.mapId} (${proj.start.x}, ${proj.start.y})`);
  console.log("Result: PASS");
  process.exit(0);
}
var id = mapResolver(dir)(ref);
var m = id === null ? void 0 : proj.maps.get(id);
if (!m) {
  console.log(`\u30DE\u30C3\u30D7 ${ref} \u304C\u7121\u3044`);
  console.log("Result: FAIL");
  process.exit(1);
}
var flags = proj.flags.get(m.tilesetId) ?? [];
var reached = lintMzProject(proj).reached.get(m.id) ?? /* @__PURE__ */ new Set();
var marks = /* @__PURE__ */ new Map();
var legend = [];
var kLetters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
m.events.filter(Boolean).forEach((e, i) => {
  const ch = kLetters[i] ?? "?";
  marks.set(e.y * m.width + e.x, ch);
  legend.push(`${ch} ${e.name}\uFF08${e.x}, ${e.y}\uFF09`);
});
if (proj.start.mapId === m.id) marks.set(proj.start.y * m.width + proj.start.x, "@");
console.log(`\u30DE\u30C3\u30D7 ${m.id}\uFF08${m.name}\uFF09${m.width}\xD7${m.height}`);
var pad = "    ";
console.log(pad + Array.from({ length: m.width }, (_, x) => x % 10 === 0 ? String(Math.floor(x / 10) % 10) : " ").join(""));
console.log(pad + Array.from({ length: m.width }, (_, x) => String(x % 10)).join(""));
for (let y = 0; y < m.height; ++y) {
  let row = "";
  for (let x = 0; x < m.width; ++x) {
    const i = y * m.width + x;
    row += marks.get(i) ?? (!mzStandable(m, flags, x, y) ? "#" : reached.has(i) ? "." : ",");
  }
  console.log(String(y).padStart(3) + " " + row);
}
if (legend.length) console.log("\u30A4\u30D9\u30F3\u30C8: " + legend.join(" / "));
var pngOut = opt("--png");
if (pngOut) {
  const C = 24, M = 28;
  const ts = readData(dir, "Tilesets")[m.tilesetId];
  const sheets = /* @__PURE__ */ new Map();
  kMzSlots.forEach((slot, i) => {
    const f = join2(dir, "img", "tilesets", `${ts.tilesetNames[i] ?? ""}.png`);
    sheets.set(slot, ts.tilesetNames[i] && existsSync2(f) ? decodePng(readFileSync2(f)) : null);
  });
  const W = m.width * C + M, H = m.height * C + M;
  const img = { width: W, height: H, data: new Uint8Array(W * H * 4) };
  const put = (x, y, rgb, a) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    for (let c = 0; c < 3; ++c) img.data[i + c] = Math.round(rgb[c] * a + img.data[i + c] * (1 - a));
    img.data[i + 3] = 255;
  };
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
  for (let i = 0; i < W * H * 4; i += 4) {
    img.data[i] = 40;
    img.data[i + 1] = 40;
    img.data[i + 2] = 48;
  }
  for (let y = 0; y < m.height; ++y)
    for (let x = 0; x < m.width; ++x) {
      const q4 = mzCellDraws(m, flags, x, y);
      for (let q = 0; q < 4; ++q)
        for (const d of [...q4[q].below, ...q4[q].above]) {
          const s = sheets.get(d.slot);
          if (!s) continue;
          for (let py = 0; py < 12; ++py)
            for (let px = 0; px < 12; ++px) {
              const sx = d.x + px * 2, sy = d.y + py * 2, si = (sy * s.width + sx) * 4;
              if (sx >= s.width || sy >= s.height || s.data[si + 3] === 0) continue;
              put(M + x * C + q % 2 * 12 + px, M + y * C + (q >> 1) * 12 + py, [s.data[si], s.data[si + 1], s.data[si + 2]], s.data[si + 3] / 255);
            }
        }
      if (!mzStandable(m, flags, x, y)) for (let py = 0; py < C; ++py) for (let px = 0; px < C; ++px) put(M + x * C + px, M + y * C + py, [220, 0, 0], 0.28);
    }
  for (let x = 0; x <= m.width; ++x) for (let y = M; y < H; ++y) put(M + x * C, y, [255, 255, 255], x % 5 === 0 ? 0.55 : 0.12);
  for (let y = 0; y <= m.height; ++y) for (let x = M; x < W; ++x) put(x, M + y * C, [255, 255, 255], y % 5 === 0 ? 0.55 : 0.12);
  const font = loadFont();
  for (let x = 0; x < m.width; x += 5) drawText(img, font, M + x * C + 2, 6, String(x), [255, 255, 160], 2);
  for (let y = 0; y < m.height; y += 5) drawText(img, font, 2, M + y * C + 4, String(y), [255, 255, 160], 2);
  for (const [i, ch] of marks) {
    const x = i % m.width, y = Math.floor(i / m.width);
    for (let py = 2; py < C - 2; ++py) for (let px = 2; px < C - 2; ++px) put(M + x * C + px, M + y * C + py, ch === "@" ? [0, 120, 255] : [255, 200, 0], 0.85);
    drawText(img, font, M + x * C + 8, M + y * C + 4, ch, [0, 0, 0], 2);
  }
  writeOut(pngOut, encodePng(img));
  console.log(`\u7D75: ${pngOut}\uFF08${W}\xD7${H}\uFF09`);
}
console.log("Result: PASS");
