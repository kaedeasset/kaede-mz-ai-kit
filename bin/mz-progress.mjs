import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/make/mz-progress.mts
import { existsSync as existsSync2, mkdirSync as mkdirSync2, readdirSync as readdirSync2, readFileSync as readFileSync2, statSync, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join2, relative as relative2 } from "node:path";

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
      const s2 = x * channels;
      const gray = colorType === 0 || colorType === 4;
      data[o] = row[s2];
      data[o + 1] = gray ? row[s2] : row[s2 + 1];
      data[o + 2] = gray ? row[s2] : row[s2 + 2];
      data[o + 3] = colorType === 4 ? row[s2 + 1] : colorType === 6 ? row[s2 + 3] : 255;
      if (trns && colorType === 0 && trns.length >= 2 && row[s2] === trns[1]) data[o + 3] = 0;
      if (trns && colorType === 2 && trns.length >= 6 && row[s2] === trns[1] && row[s2 + 1] === trns[3] && row[s2 + 2] === trns[5]) data[o + 3] = 0;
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
function encodePng(img2) {
  const { width, height, data } = img2;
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
var glyphOf = (font2, ch) => font2.glyphs.get(ch) ?? font2.glyphs.get(kMissing);
function drawText(img2, font2, x0, y0, s2, rgb, scale = 1) {
  let x = x0;
  for (const ch of s2) {
    const g = glyphOf(font2, ch);
    for (let gy = 0; gy < font2.height; gy++) for (let gx = 0; gx < g.w; gx++) {
      if (g.src.data[((g.y + gy) * g.src.width + g.x + gx) * 4] >= 128) continue;
      for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) {
        const px = x + gx * scale + sx, py = y0 + gy * scale + sy;
        if (px < 0 || py < 0 || px >= img2.width || py >= img2.height) continue;
        img2.data.set([rgb[0], rgb[1], rgb[2], 255], (py * img2.width + px) * 4);
      }
    }
    x += g.w * scale;
  }
}

// packages/mz-ai-kit/common/core/MzWorkLayout.ts
var kProcesses = [
  "00-progress",
  "01-plan",
  "02-story",
  "03-maps",
  "04-db",
  "05-events",
  "06-balance",
  "07-staging",
  "08-assets",
  "09-text",
  "10-translation",
  "11-test",
  "12-plugins",
  "13-release"
];
var kWorkDirs = [
  ...kProcesses.map((p) => `docs/${p}`),
  ...kProcesses.map((p) => `images/${p}`),
  "design",
  "out",
  "backup"
];
var s = (heading, body) => ({ heading, body });
var table = (...cols) => `| ${cols.join(" | ")} |
|${cols.map(() => "---").join("|")}|`;
var kDocTemplates = [
  { path: "docs/00-progress/progress.md", process: "00-progress", title: "\u9032\u307F\u5177\u5408", summary: "<\u5DE5\u7A0B\u3054\u3068\u306E\u72B6\u614B\u3068\u3001\u6B8B\u308A\u306E\u4ED5\u4E8B\u306E\u4E0A\u4F4D 10\u3002mz-docs \u306E\u51FA\u529B\u304B\u3089\u66F8\u304F>", sections: [
    s("\u5DE5\u7A0B\u3054\u3068\u306E\u72B6\u614B", table("\u5DE5\u7A0B", "\u72B6\u614B", "\u7248", "\u6700\u5F8C\u306B\u898B\u305F\u65E5")),
    s("\u6570", table("\u7269", "\u6570", "\u3081\u3084\u3059")),
    s("\u6700\u5F8C\u306E\u70B9\u691C\u3068\u901A\u3057", table("\u53F0\u672C", "Result", "\u65E5\u4ED8", "out \u306E\u9053")),
    s("\u6B8B\u308A\u306E\u4ED5\u4E8B", "1. <\u4ED5\u4E8B>\uFF08\u5DE5\u7A0B\u30FB\u8AB0\uFF09")
  ] },
  { path: "docs/01-plan/plan.md", process: "01-plan", title: "\u4F01\u753B", summary: "<\u58F2\u308A\u3092 1 \u884C\u3067>", sections: [
    s("\u58F2\u308A", "<1 \u884C>\n\n<3 \u884C>"),
    s("\u904A\u3073\u306E\u82AF", "<\u4F55\u3092\u7E70\u308A\u8FD4\u3059\u3068\u697D\u3057\u3044\u304B>"),
    s("\u9577\u3055", table("\u9805\u76EE", "\u3081\u3084\u3059") + "\n| \u904A\u3076\u6642\u9593 | |\n| \u7AE0 | |\n| \u30DE\u30C3\u30D7 | |"),
    s("\u5BFE\u8C61", "<\u8AB0\u304C\u8CB7\u3046\u304B\u30FB\u4F3C\u305F\u4F5C\u54C1\u306E\u5024\u6BB5>"),
    s("\u3084\u3089\u306A\u3044\u3053\u3068", "- <\u5165\u308C\u306A\u3044\u4ED5\u7D44\u307F>"),
    s("\u5024\u6BB5\u306E\u6848", "<\u5024\u6BB5\u3068\u7406\u7531>")
  ] },
  { path: "docs/01-plan/comparables.md", process: "01-plan", title: "\u4F3C\u305F\u4F5C\u54C1", summary: "<\u4F3C\u305F\u4F5C\u54C1\u304B\u3089\u5B66\u3076\u3053\u3068>", sections: [
    s("\u4F5C\u54C1\u306E\u8868", table("\u984C", "\u9577\u3055", "\u5024\u6BB5", "\u58F2\u308A", "\u4F5C\u308A\u306E\u7279\u5FB4", "\u8912\u3081\u3089\u308C\u305F\u6240", "\u8A00\u308F\u308C\u305F\u6240")),
    s("\u5B66\u3076\u3053\u3068", "- <\u53D6\u308A\u5165\u308C\u308B\u30FB\u907F\u3051\u308B>")
  ] },
  { path: "docs/01-plan/schedule.md", process: "01-plan", title: "\u5DE5\u7A0B\u8868", summary: "<\u3044\u3064\u4F55\u3092\u7D42\u3048\u308B\u304B>", sections: [
    s("\u5DE5\u7A0B", table("\u5DE5\u7A0B", "\u59CB\u3081", "\u7D42\u308F\u308A", "\u4EBA", "Claude Code", "\u3067\u304D\u305F\u306E\u6C7A\u307E\u308A"))
  ] },
  { path: "docs/02-story/world.md", process: "02-story", title: "\u4E16\u754C", summary: "<\u4E16\u754C\u3092 1\u301C3 \u884C\u3067>", sections: [
    s("\u5730\u7406", ""),
    s("\u6B74\u53F2", ""),
    s("\u9B54\u6CD5\u3068\u6280\u8853", ""),
    s("\u56FD\u3068\u52E2\u529B", ""),
    s("\u7528\u8A9E", "\u7528\u8A9E\u306F 09-text \u306E glossary \u3078\u5199\u3059\u3002\n\n" + table("\u7528\u8A9E", "\u8AAD\u307F", "\u610F\u5473"))
  ] },
  { path: "docs/02-story/characters.md", process: "02-story", title: "\u4EBA\u7269", summary: "<\u4E3B\u306A\u4EBA\u7269\u306E\u6570\u3068\u95A2\u4FC2>", sections: [
    s("\u4EBA\u7269\u306E\u8868", table("\u540D\u524D", "\u5F79", "\u5E74", "\u30AD\u30E3\u30E9\u306E\u7D75\uFF08sheet \u3068 index\uFF09", "\u4EF2\u9593\u306B\u306A\u308B\u6240")),
    s("\u53E3\u8ABF\u306E\u898B\u672C", "### <\u540D\u524D>\n\n- <\u53F0\u8A5E 1>\n- <\u53F0\u8A5E 2>\n- <\u53F0\u8A5E 3>"),
    s("\u7269\u8A9E\u3067\u306E\u5909\u5316", "")
  ] },
  { path: "docs/02-story/outline.md", process: "02-story", title: "\u7269\u8A9E\u306E\u9AA8", summary: "<\u8A71\u3092 3 \u884C\u3067>", sections: [
    s("\u7AE0", table("\u7AE0", "\u5834\u6240", "\u76EE\u7684", "\u5C71\u5834", "\u7D42\u308F\u308A\u65B9")),
    s("\u7D50\u672B", "")
  ] },
  { path: "docs/02-story/scenes.md", process: "02-story", title: "\u5834\u9762\u306E\u8868", summary: "<\u5834\u9762\u306E\u6570\u30FB\u7AE0\u3054\u3068\u306E\u6570>", sections: [
    s("\u5834\u9762", table("\u756A\u53F7", "\u7AE0", "\u30DE\u30C3\u30D7", "\u304D\u3063\u304B\u3051", "\u51FA\u308B\u4EBA", "\u4F55\u304C\u8D77\u304D\u308B", "\u7ACB\u3064\u65D7"))
  ] },
  { path: "docs/02-story/flags.md", process: "02-story", title: "\u65D7\u306E\u8868", summary: "<\u65D7\u306E\u6570\u3068\u3001\u672C\u7B4B\u306E\u65D7\u306E\u4E26\u3073>", sections: [
    s("\u65D7", table("\u540D\u524D", "\u7A2E\u985E", "\u7ACB\u3064\u5834\u9762", "\u898B\u308B\u5834\u9762", "\u672C\u7B4B\u304B\u5BC4\u308A\u9053\u304B"))
  ] },
  { path: "docs/02-story/lines/README.md", process: "02-story", title: "\u53F0\u8A5E\u306E\u4E0B\u66F8\u304D", summary: "\u7AE0\u3054\u3068\u306B <\u7AE0>.md \u3092\u4F5C\u308B\u3002\u5834\u9762\u756A\u53F7\u3054\u3068\u306B\u3001\u8A71\u3059\u4EBA\u3068\u6587\u3092\u66F8\u304F\u3002\u4EBA\u304C\u58F0\u3092\u76F4\u3057\u3066\u304B\u3089 story.json \u3078\u5165\u308C\u308B", sections: [
    s("\u66F8\u304D\u65B9", "## \u5834\u9762 <\u756A\u53F7>\n\n- <\u8A71\u3059\u4EBA>: <\u6587>")
  ] },
  { path: "docs/03-maps/map-list.md", process: "03-maps", title: "\u30DE\u30C3\u30D7\u306E\u4E00\u89A7", summary: "<\u30DE\u30C3\u30D7\u306E\u6570\u3068\u3001\u3064\u306A\u304C\u308A\u306E\u8981\u7D04>", sections: [
    s("\u4E00\u89A7", table("ID", "MZ \u306E\u756A\u53F7", "\u540D\u524D", "\u7A2E\u985E", "\u7AE0", "\u5927\u304D\u3055", "\u72B6\u614B")),
    s("\u3064\u306A\u304C\u308A", '```mermaid\nflowchart LR\n    A["<\u30DE\u30C3\u30D7>"] -- "<\u5165\u53E3>" --> B["<\u30DE\u30C3\u30D7>"]\n```')
  ] },
  { path: "docs/03-maps/_map-template.md", process: "03-maps", title: "<\u30DE\u30C3\u30D7\u306E\u540D\u524D>", summary: "<\u3053\u306E\u30DE\u30C3\u30D7\u306E\u5F79\u76EE\u3092 1 \u884C\u3067>", sections: mapSections() },
  { path: "docs/04-db/db-plan.md", process: "04-db", title: "\u30C7\u30FC\u30BF\u30D9\u30FC\u30B9\u306E\u65B9\u91DD", summary: "<\u65B9\u91DD\u3092 1\u301C3 \u884C\u3067>", sections: [
    s("\u65B9\u91DD", table("\u9805\u76EE", "\u6C7A\u3081\u305F\u3053\u3068") + "\n| \u30EC\u30D9\u30EB\u306E\u4E0A\u9650 | |\n| \u80FD\u529B\u306E\u4F38\u3073\u65B9 | |\n| \u5C5E\u6027\u3068\u72B6\u614B | |\n| \u88C5\u5099\u306E\u6BB5\u306E\u6570 | |\n| \u304A\u91D1\u306E\u6D41\u308C | |"),
    s("\u8077\u696D", table("\u8077\u696D", "\u5F97\u610F", "\u82E6\u624B", "\u899A\u3048\u308B\u30B9\u30AD\u30EB")),
    s("\u30DC\u30B9", table("\u30DC\u30B9", "\u5834\u6240", "\u884C\u52D5", "\u5F31\u70B9")),
    s("\u4F38\u3073\u306E\u30B0\u30E9\u30D5", "![](../../images/04-db/curves.png)")
  ] },
  { path: "docs/05-events/events.md", process: "05-events", title: "\u30A4\u30D9\u30F3\u30C8", summary: "<\u30A4\u30D9\u30F3\u30C8\u306E\u6570\u3068\u3001\u5834\u9762\u3068\u306E\u5BFE\u5FDC\u306E\u72B6\u614B>", sections: [
    s("\u30DE\u30C3\u30D7\u3054\u3068\u306E\u6570", table("\u30DE\u30C3\u30D7", "\u4F1A\u8A71", "\u51FA\u5165\u53E3", "\u5B9D\u7BB1", "\u5E97\u30FB\u5BBF", "\u6F14\u51FA", "\u6226\u95D8", "\u5408\u8A08")),
    s("\u5834\u9762\u3068\u306E\u5BFE\u5FDC", table("\u5834\u9762\u756A\u53F7", "\u30A4\u30D9\u30F3\u30C8\u306E\u540D\u524D", "\u30DE\u30C3\u30D7")),
    s("\u4EBA\u304C MZ \u3067\u7F6E\u3044\u305F\u30A4\u30D9\u30F3\u30C8", table("\u30DE\u30C3\u30D7", "\u540D\u524D", "\u4F55\u306E\u305F\u3081"))
  ] },
  { path: "docs/06-balance/balance.md", process: "06-balance", title: "\u91E3\u308A\u5408\u3044", summary: "<\u4ECA\u306E\u91E3\u308A\u5408\u3044\u306E\u72B6\u614B\u3092 1\u301C3 \u884C\u3067>", sections: [
    s("\u6C7A\u307E\u308A", table("\u5834\u6240", "\u7740\u304F\u30EC\u30D9\u30EB", "\u30DC\u30B9\u306E\u52DD\u7387\u306E\u4E0B\u9650", "1 \u6226\u306E\u30BF\u30FC\u30F3")),
    s("\u6A21\u64EC\u6226\u306E\u7D50\u679C", table("\u5834\u6240", "\u4F5C\u6226", "\u52DD\u7387", "\u30BF\u30FC\u30F3", "HP \u306E\u6B8B\u308A")),
    s("\u4EBA\u304C\u904A\u3093\u3060\u624B\u3056\u308F\u308A", ""),
    s("\u76F4\u3057\u305F\u6570", table("\u65E5\u4ED8", "\u76F4\u3057\u305F\u7269", "\u524D", "\u5F8C"))
  ] },
  { path: "docs/07-staging/staging.md", process: "07-staging", title: "\u6F14\u51FA", summary: "<\u6F14\u51FA\u306E\u6570\u3068\u3001\u5927\u4E8B\u306A\u5834\u9762>", sections: [
    s("\u6F14\u51FA\u306E\u4E00\u89A7", table("\u5834\u9762\u756A\u53F7", "\u898B\u305B\u305F\u3044\u4E8B", "\u4F7F\u3046\u547D\u4EE4", "\u9577\u3055\u306E\u79D2", "\u7D75"))
  ] },
  { path: "docs/08-assets/assets.md", process: "08-assets", title: "\u7D75\u3068\u97F3", summary: "<\u7D20\u6750\u306E\u6570\u3068\u3001\u8DB3\u308A\u306A\u3044\u7269\u306E\u6570>", sections: [
    s("\u8DB3\u308A\u306A\u3044\u7D20\u6750", table("\u7A2E\u985E", "\u4F7F\u3046\u6240", "\u671F\u9650", "\u8AB0\u304C\u4F5C\u308B\u304B")),
    s("\u51FA\u3069\u3053\u308D\u306E\u6570", table("\u51FA\u3069\u3053\u308D", "\u6570")),
    s("\u4F7F\u7528\u8A31\u8AFE\u306E\u6CE8\u610F", "- <\u30AF\u30EC\u30B8\u30C3\u30C8\u30FB\u6539\u5909\u30FB\u5546\u7528>")
  ] },
  { path: "docs/08-assets/credits.md", process: "08-assets", title: "\u30AF\u30EC\u30B8\u30C3\u30C8", summary: "<\u5E33\u9762\u304B\u3089\u4E0B\u66F8\u304D\u3057\u3001\u4EBA\u304C\u76F4\u3059>", sections: [s("\u30AF\u30EC\u30B8\u30C3\u30C8", "")] },
  { path: "docs/09-text/style.md", process: "09-text", title: "\u8868\u8A18\u306E\u6C7A\u307E\u308A", summary: "<\u8868\u8A18\u306E\u65B9\u91DD\u3092 1 \u884C\u3067>", sections: [
    s("\u8868\u8A18", table("\u9805\u76EE", "\u6C7A\u307E\u308A", "\u4F8B")),
    s("\u53E3\u8ABF", table("\u4EBA\u7269", "\u4E00\u4EBA\u79F0", "\u8A9E\u5C3E", "\u898B\u672C")),
    s("\u7A93", "1 \u884C 26 \u5B57\uFF08\u9854\u3042\u308A 20 \u5B57\uFF09\u307E\u3067")
  ] },
  { path: "docs/09-text/review.md", process: "09-text", title: "\u6821\u6B63\u306E\u7D50\u679C", summary: "<\u76F4\u3057\u305F\u6570\u3068\u6B8B\u308A>", sections: [
    s("\u76F4\u3057\u305F\u6570", table("\u65E5\u4ED8", "\u76F4\u3057\u305F", "\u4EBA\u306B\u805E\u3044\u305F", "\u6B8B\u3057\u305F")),
    s("\u6B8B\u3057\u305F\u6240\u3068\u7406\u7531", "")
  ] },
  { path: "docs/10-translation/translation.md", process: "10-translation", title: "\u7FFB\u8A33", summary: "<\u51FA\u3059\u8A00\u8449\u3068\u6B8B\u308A\u306E\u6570>", sections: [
    s("\u8A00\u8449", table("\u8A00\u8449", "\u8A33\u3059\u4EBA", "\u78BA\u304B\u3081\u308B\u4EBA", "\u6B8B\u308A")),
    s("\u8A33\u306E\u6C7A\u307E\u308A", "- <\u540D\u524D\u306E\u8A33\u3057\u65B9\u30FB\u53E3\u8ABF>")
  ] },
  { path: "docs/11-test/test-plan.md", process: "11-test", title: "\u8A66\u3057\u306E\u8A08\u753B", summary: "<\u8A66\u3057\u306E\u7A2E\u985E\u3068\u9803\u5408\u3044>", sections: [
    s("\u7A2E\u985E", table("\u7A2E\u985E", "\u56DE\u3059\u7269", "\u9803\u5408\u3044"))
  ] },
  { path: "docs/11-test/runs.md", process: "11-test", title: "\u56DE\u3057\u305F\u8A18\u9332", summary: "1 \u56DE 1 \u884C\u3002\u524D\u306B\u901A\u3063\u305F\u306E\u306B\u843D\u3061\u305F\u3089\u3001\u524D\u306E\u884C\u306E out \u3068\u6BD4\u3079\u308B", sections: [
    s("\u8A18\u9332", table("\u65E5\u4ED8", "\u7248", "\u7A2E\u985E", "Result", "\u304B\u304B\u3063\u305F\u6642\u9593", "out \u306E\u9053"))
  ] },
  { path: "docs/11-test/bugs.md", process: "11-test", title: "\u5916\u308C\u306E\u8868", summary: "<\u958B\u3044\u3066\u3044\u308B\u5916\u308C\u306E\u6570\uFF08\u91CD\u3055\u3054\u3068\uFF09>", sections: [
    s("\u5916\u308C", table("\u756A\u53F7", "\u898B\u3064\u3051\u305F\u65E5", "\u3069\u3053", "\u3069\u3046\u306A\u308B", "\u51FA\u3057\u65B9", "\u91CD\u3055", "\u76F4\u3057\u305F\u7248", "\u78BA\u304B\u3081\u305F\u65E5"))
  ] },
  { path: "docs/12-plugins/plugins.md", process: "12-plugins", title: "\u30D7\u30E9\u30B0\u30A4\u30F3", summary: "<\u30D7\u30E9\u30B0\u30A4\u30F3\u306E\u6570\u3068\u6CE8\u610F>", sections: [
    s("\u4E00\u89A7", table("\u540D\u524D", "\u7248", "\u4F5C\u8005", "\u51FA\u3069\u3053\u308D", "\u4F7F\u7528\u8A31\u8AFE", "\u4F55\u306E\u305F\u3081", "\u9806\u756A", "\u3076\u3064\u304B\u308A\u306E\u6CE8\u610F")),
    s("\u81EA\u5206\u305F\u3061\u3067\u66F8\u3044\u305F\u30D7\u30E9\u30B0\u30A4\u30F3", "")
  ] },
  { path: "docs/13-release/checklist.md", process: "13-release", title: "\u51FA\u3059\u524D\u306E\u70B9\u691C\u8868", summary: "<\u57CB\u307E\u3063\u305F\u6570 / \u5168\u90E8>", sections: [
    s("\u70B9\u691C", table("\u9805\u76EE", "\u78BA\u304B\u3081\u65B9", "\u7D50\u679C", "\u65E5\u4ED8") + "\n| \u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306B kaede-backup\u30FBdesign\u30FBout \u304C\u7121\u3044 | \u30D5\u30A9\u30EB\u30C0\u3092\u898B\u308B | | |\n| \u30B2\u30FC\u30E0\u30D1\u30C3\u30C9\u3067\u6700\u5F8C\u307E\u3067\u904A\u3079\u308B | \u4EBA | | |\n| \u89E3\u50CF\u5EA6\u3068\u30D5\u30A9\u30F3\u30C8 | \u753B\u9762 | | |")
  ] },
  { path: "docs/13-release/steam.md", process: "13-release", title: "Steam \u306E\u8A2D\u5B9A", summary: "<\u5165\u308C\u305F\u7269\u3068\u6B8B\u308A>", sections: [
    s("\u8A2D\u5B9A", table("\u9805\u76EE", "\u4E2D\u8EAB", "Steamworks \u306B\u5165\u308C\u305F\u65E5") + "\n| \u5B9F\u7E3E | | |\n| \u30AF\u30E9\u30A6\u30C9\u30BB\u30FC\u30D6 | | |\n| \u5165\u529B | | |\n| Steam Deck | | |\n| \u5E74\u9F62\u306E\u7533\u544A | | |\n| AI \u306E\u7533\u544A | | |")
  ] },
  { path: "docs/13-release/store-description-ja.md", process: "13-release", title: "\u30B9\u30C8\u30A2\u306E\u6587\uFF08\u65E5\u672C\u8A9E\uFF09", summary: "<\u4E0B\u66F8\u304D\u3002\u4EBA\u304C\u76F4\u3059>", sections: [
    s("\u77ED\u3044\u8AAC\u660E", ""),
    s("\u9577\u3044\u8AAC\u660E", ""),
    s("\u7279\u5FB4", "- ")
  ] }
];
function mapSections() {
  return [
    s("\u5F79\u76EE", "<\u7269\u8A9E\u306E\u3069\u3053\u3067\u6765\u308B\u304B\uFF08scenes.md \u306E\u5834\u9762\u756A\u53F7\uFF09\u30FB\u904A\u3076\u4EBA\u306B\u4F55\u3092\u3055\u305B\u308B\u304B>"),
    s("\u5927\u304D\u3055\u3068\u7D20\u6750", table("\u9805\u76EE", "\u4E2D\u8EAB") + "\n| ID | {{id}} |\n| MZ \u306E\u756A\u53F7 | {{mzId}} |\n| \u5927\u304D\u3055 | {{size}} |\n| \u30BF\u30A4\u30EB\u30BB\u30C3\u30C8 | {{tileset}} |\n| BGM | {{bgm}} |\n| \u660E\u308B\u3055\u30FB\u5929\u6C17 | |"),
    s("\u30E9\u30D5", "![](../../images/03-maps/{{id}}-rough.png)\n\n<\u533A\u753B\u3054\u3068\u306E\u8AAC\u660E>"),
    s("\u5165\u53E3\u3068\u51FA\u53E3", table("\u540D\u524D", "\u5EA7\u6A19", "\u884C\u304D\u5148", "\u5411\u304D", "\u304D\u3063\u304B\u3051", "\u5BFE\u306B\u306A\u308B\u51FA\u5165\u53E3")),
    s("\u4EBA\u3068\u7269", table("\u540D\u524D", "\u5EA7\u6A19", "\u7D75", "\u5F79", "\u51FA\u308B\u6761\u4EF6\u306E\u65D7")),
    s("\u6575", table("\u7FA4\u308C", "\u91CD\u307F", "\u6B69\u6570", "\u30EA\u30FC\u30B8\u30E7\u30F3")),
    s("\u898B\u305B\u5834", ""),
    s("\u70B9\u691C", "<mz-lint \u306E Result \u3068\u3001\u3053\u306E\u30DE\u30C3\u30D7\u306E\u8AA4\u308A\u3068\u6CE8\u610F\u306E\u6570\u3002\u5C4A\u304B\u306A\u3044\u6240\uFF08\u5B57\u306E\u683C\u5B50\u306E `,`\uFF09\u304C\u3042\u308C\u3070\u305D\u306E\u7406\u7531>"),
    s("\u753B\u9762", "![](../../images/03-maps/{{id}}-view.png)\n\n![](../../images/03-maps/{{id}}-play.png)")
  ];
}
var kStates = ["\u4E0B\u66F8\u304D", "\u4EBA\u304C\u898B\u305F", "\u6C7A\u307E\u308A"];
function parseDocHead(path, text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return null;
  const f = /* @__PURE__ */ new Map();
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i > 0) f.set(line.slice(0, i).trim(), line.slice(i + 1).trim());
  }
  const sources = (f.get("\u5143\u306B\u3057\u305F\u7269") ?? "").split(/[・,、]/).map((x) => x.trim()).filter(Boolean).map((x) => {
    const v = /^(.*?)\s*版\s*(\d+)$/.exec(x);
    return v ? { path: v[1].trim(), version: Number(v[2]) } : { path: x, version: null };
  });
  return { path, process: f.get("\u5DE5\u7A0B") ?? "", version: Number(f.get("\u7248") ?? 0), date: f.get("\u65E5\u4ED8") ?? "", state: f.get("\u72B6\u614B") ?? "", sources };
}
function checkDocs(docs2) {
  const heads2 = [], issues2 = [];
  for (const d2 of docs2) {
    const h = parseDocHead(d2.path, d2.text);
    if (!h) {
      issues2.push({ path: d2.path, rule: "D-HEAD", message: "\u982D\uFF08--- \u3067\u56F2\u3093\u3060\u6B04\uFF09\u304C\u7121\u3044" });
      continue;
    }
    heads2.push(h);
    if (!h.version) issues2.push({ path: d2.path, rule: "D-HEAD", message: "\u7248\u304C\u7121\u3044" });
    if (!kStates.includes(h.state)) issues2.push({ path: d2.path, rule: "D-STATE", message: `\u72B6\u614B\u300C${h.state}\u300D\u306F ${kStates.join("\u30FB")} \u306E\u3069\u308C\u3067\u3082\u306A\u3044` });
    for (const sec of ["## \u6C7A\u3081\u305F\u3053\u3068", "## \u78BA\u304B\u3081", "## \u898B\u76F4\u3057\u306E\u8A18\u9332"]) if (!d2.text.includes(sec)) issues2.push({ path: d2.path, rule: "D-SECTION", message: `\u300C${sec.slice(3)}\u300D\u306E\u7BC0\u304C\u7121\u3044` });
  }
  const byPath = new Map(heads2.map((h) => [h.path, h]));
  for (const h of heads2)
    for (const src of h.sources) {
      if (src.version === null || !/\.md$/.test(src.path)) continue;
      const cur = byPath.get(src.path);
      if (!cur) issues2.push({ path: h.path, rule: "D-SOURCE", message: `\u5143\u306B\u3057\u305F\u7269 ${src.path} \u304C\u7121\u3044` });
      else if (cur.version > src.version) issues2.push({ path: h.path, rule: "D-STALE", message: `\u5143\u306B\u3057\u305F\u7269 ${src.path} \u306F\u7248 ${src.version} \u3092\u8AAD\u3093\u3060\u304C\u3001\u4ECA\u306F\u7248 ${cur.version}\uFF08\u898B\u76F4\u3059\uFF09` });
    }
  return { heads: heads2, issues: issues2 };
}

// packages/mz-ai-kit/common/core/MzStory.ts
var kStoryNote = "kaede:story";
var kLineChars = 26;
var kLineCharsFace = 20;

// packages/mz-ai-kit/common/core/MzText.ts
function fromList(out2, prefix, where, list) {
  for (let i = 0; i < list.length; ++i) {
    const c = list[i], a = c.parameters ?? [];
    if (c.code === 101) {
      const limit = a[0] ? kLineCharsFace : kLineChars, speaker = String(a[4] ?? "");
      for (let j = i + 1, n = 0; list[j]?.code === 401; ++j, ++n) out2.push({ id: `${prefix}:${i}:${n}`, where, kind: "message", speaker, text: String(list[j].parameters[0]), limit });
    }
    if (c.code === 102) a[0].forEach((t, n) => out2.push({ id: `${prefix}:${i}:c${n}`, where, kind: "choice", speaker: "", text: String(t), limit: null }));
    if (c.code === 105) for (let j = i + 1, n = 0; list[j]?.code === 405; ++j, ++n) out2.push({ id: `${prefix}:${i}:${n}`, where, kind: "scroll", speaker: "", text: String(list[j].parameters[0]), limit: null });
  }
}
function extractTexts(d2) {
  const out2 = [];
  for (const [id, m] of d2.maps) for (const e of m.events) if (e) e.pages.forEach((pg, p) => fromList(out2, `map${id}:${e.id}:${p}`, `${m.name} \u306E ${e.name}`, pg.list ?? []));
  for (const ce of d2.commonEvents) if (ce) fromList(out2, `common${ce.id}`, `\u30B3\u30E2\u30F3\u30A4\u30D9\u30F3\u30C8 ${ce.name}`, ce.list ?? []);
  for (const t of d2.troops) if (t) (t.pages ?? []).forEach((pg, p) => fromList(out2, `troop${t.id}:${p}`, `\u6575\u306E\u7FA4\u308C ${t.name}`, pg.list ?? []));
  const fields = {
    Actors: ["name", "nickname", "profile"],
    Classes: ["name"],
    Skills: ["name", "description", "message1", "message2"],
    Items: ["name", "description"],
    Weapons: ["name", "description"],
    Armors: ["name", "description"],
    Enemies: ["name"],
    States: ["name", "message1", "message2", "message3", "message4"],
    Troops: []
  };
  for (const [file, fs] of Object.entries(fields)) for (const x of d2.db[file] ?? []) if (x?.name && !/^-+/.test(x.name)) for (const f of fs) {
    if (!x[f]) continue;
    for (const [n, line] of String(x[f]).split("\n").entries()) out2.push({ id: `${file}:${x.id}:${f}${n ? `:${n}` : ""}`, where: `${file} ${x.id}\uFF08${x.name}\uFF09`, kind: `db-${f}`, speaker: "", text: line, limit: null });
  }
  if (d2.system?.gameTitle) out2.push({ id: "System:gameTitle", where: "System", kind: "title", speaker: "", text: d2.system.gameTitle, limit: null });
  const terms = d2.system?.terms ?? {};
  for (const k of ["basic", "commands", "params"]) (terms[k] ?? []).forEach((t, i) => {
    if (t) out2.push({ id: `System:${k}:${i}`, where: "System \u306E\u7528\u8A9E", kind: "term", speaker: "", text: t, limit: null });
  });
  for (const [k, t] of Object.entries(terms.messages ?? {})) if (t) out2.push({ id: `System:messages:${k}`, where: "System \u306E\u7528\u8A9E", kind: "term", speaker: "", text: String(t), limit: null });
  return out2;
}

// packages/mz-ai-kit/common/mz-project.mts
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
var isMzProject = (dir) => existsSync(join(dir, "data", "System.json")) && existsSync(join(dir, "js", "rmmz_core.js"));
var readData = (dir, name) => JSON.parse(readFileSync(join(dir, "data", `${name}.json`), "utf8"));
var mapFile = (id) => `Map${String(id).padStart(3, "0")}`;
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
  const dir = [join(here, "fonts", "misaki"), join(here, "..", "..", "pixel", "fonts", "misaki")].find((d2) => existsSync(join(d2, "misaki_gothic.png")));
  if (!dir) throw new Error("\u7F8E\u54B2\u30D5\u30A9\u30F3\u30C8\uFF08fonts/misaki/misaki_gothic.png\uFF09\u304C\u898B\u3064\u304B\u3089\u306A\u3044");
  return misakiFont(decodePng(readFileSync(join(dir, "misaki_gothic.png"))), decodePng(readFileSync(join(dir, "misaki_4x8.png"))));
}

// packages/mz-ai-kit/make/mz-progress.mts
var { pos, opt } = parseArgs(process.argv.slice(2));
var [work] = pos;
var mz = opt("--mz");
if (!work || !existsSync2(join2(work, "docs")) || !mz || !isMzProject(mz)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-progress.mjs <\u4F5C\u696D\u306E\u30D5\u30A9\u30EB\u30C0> --mz <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8>");
  console.log("Result: FAIL");
  process.exit(1);
}
var maps = /* @__PURE__ */ new Map();
var events = 0;
var story = 0;
for (const i of readData(mz, "MapInfos")) if (i && existsSync2(join2(mz, "data", `${mapFile(i.id)}.json`))) {
  const m = readData(mz, mapFile(i.id));
  maps.set(i.id, { name: i.name, events: m.events ?? [] });
  for (const e of m.events ?? []) if (e) {
    ++events;
    if (e.note === kStoryNote) ++story;
  }
}
var db = Object.fromEntries(["Actors", "Classes", "Skills", "Items", "Weapons", "Armors", "Enemies", "States", "Troops"].map((f) => [f, readData(mz, f)]));
var named = (f) => db[f].filter((x) => x?.name && !/^-+/.test(x.name)).length;
var texts = extractTexts({ maps, commonEvents: readData(mz, "CommonEvents"), troops: db.Troops, db, system: readData(mz, "System") });
var counts = { \u30DE\u30C3\u30D7: maps.size, \u30A4\u30D9\u30F3\u30C8: events, \u7269\u8A9E\u306E\u30A4\u30D9\u30F3\u30C8: story, \u4F1A\u8A71\u306E\u884C: texts.filter((t) => t.kind === "message").length, \u6587\u306E\u5B57: texts.reduce((s2, t) => s2 + [...t.text].length, 0), \u6575: named("Enemies"), \u6575\u306E\u7FA4\u308C: named("Troops"), \u30B9\u30AD\u30EB: named("Skills"), \u30A2\u30A4\u30C6\u30E0: named("Items"), \u6B66\u5668: named("Weapons"), \u9632\u5177: named("Armors") };
var files = [];
var walk = (d2) => {
  for (const n of readdirSync2(d2)) {
    const f = join2(d2, n);
    if (statSync(f).isDirectory()) walk(f);
    else if (n.endsWith(".md")) files.push(f);
  }
};
walk(join2(work, "docs"));
var { heads, issues } = checkDocs(files.map((f) => ({ path: relative2(work, f).replace(/\\/g, "/"), text: readFileSync2(f, "utf8") })));
var docs = kProcesses.map((p) => {
  const hs = heads.filter((h) => h.process === p);
  return { process: p, total: hs.length, draft: hs.filter((h) => h.state === "\u4E0B\u66F8\u304D").length, seen: hs.filter((h) => h.state === "\u4EBA\u304C\u898B\u305F").length, fixed: hs.filter((h) => h.state === "\u6C7A\u307E\u308A").length };
});
var outDir = join2(work, "out");
var dirs = existsSync2(outDir) ? readdirSync2(outDir).filter((d2) => statSync(join2(outDir, d2)).isDirectory()).sort().reverse() : [];
var latest = {};
var pick = (file, sum) => {
  for (const d2 of dirs) {
    const f = join2(outDir, d2, file);
    if (existsSync2(f)) {
      try {
        latest[file] = { dir: d2, summary: sum(JSON.parse(readFileSync2(f, "utf8"))) };
      } catch {
        latest[file] = { dir: d2, summary: "\u8AAD\u3081\u306A\u3044" };
      }
      return;
    }
  }
};
pick("result.json", (j) => `\u901A\u3057 ${j.steps.filter((s2) => s2.ok).length}/${j.steps.length}\u30FB\u6226\u3044 ${j.battles.length}\u30FB\u30DA\u30FC\u30B8\u306E\u8AA4\u308A ${j.pageErrors.length}`);
pick("battle-sim.json", (j) => `\u6A21\u64EC\u6226 ${j.judged.length} \u901A\u308A\u30FB\u6C7A\u307E\u308A\u5916\u308C ${j.judged.filter((x) => !x.ok).length}`);
pick("economy.json", (j) => `\u9053\u7B4B ${j.rows.length} \u6BB5\u30FB\u5916\u308C ${j.rows.filter((x) => !x.ok).length}`);
pick("flags.json", (j) => `\u65D7 ${j.flags.length}\u30FB\u958B\u304B\u306A\u3044\u30DA\u30FC\u30B8 ${j.pages.filter((p) => p.open === null).length}\u30FB\u4EBA\u304C\u898B\u308B ${j.review.length}`);
pick("text-table.json", (j) => `\u6587 ${j.entries.length}\u30FB\u6CE8\u610F\u3068\u8AA4\u308A ${j.issues.length}`);
pick("assets.json", (j) => `\u7121\u3044 ${j.missing.length}\u30FB\u4F7F\u3063\u3066\u3044\u306A\u3044 ${j.unused.length}`);
var d = /* @__PURE__ */ new Date();
var p2 = (n) => String(n).padStart(2, "0");
var stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
var out = join2(outDir, `${stamp}-mz-progress`);
mkdirSync2(out, { recursive: true });
writeFileSync2(join2(out, "progress.json"), JSON.stringify({ date: stamp, counts, docs, docIssues: issues, latest }, null, 2));
var font = loadFont();
var lines = [[`\u9032\u307F\u5177\u5408 ${stamp}  ${readData(mz, "System").gameTitle ?? ""}`, [255, 255, 255]], ["", [0, 0, 0]]];
lines.push([Object.entries(counts).map(([k, v]) => `${k} ${v}`).join("  "), [220, 220, 160]], ["", [0, 0, 0]]);
lines.push(["\u5DE5\u7A0B            \u4E0B\u66F8\u304D \u4EBA\u304C\u898B\u305F \u6C7A\u307E\u308A", [160, 200, 255]]);
for (const x of docs) lines.push([`${x.process.padEnd(16)}${String(x.draft).padStart(4)} ${String(x.seen).padStart(6)} ${String(x.fixed).padStart(6)}  ${"\u25A0".repeat(x.fixed)}${"\u25A1".repeat(x.seen)}${"\u30FB".repeat(x.draft)}`, [230, 230, 230]]);
lines.push(["", [0, 0, 0]], [`md \u306E\u8AA4\u308A\u3068\u898B\u76F4\u3057 ${issues.length}`, issues.length ? [255, 160, 120] : [160, 230, 160]], ["", [0, 0, 0]], ["\u6700\u5F8C\u306E\u7D50\u679C", [160, 200, 255]]);
for (const [f, v] of Object.entries(latest)) lines.push([`${f.padEnd(16)} ${v.summary}\uFF08${v.dir}\uFF09`, [230, 230, 230]]);
if (!Object.keys(latest).length) lines.push(["\uFF08out/ \u306B\u7D50\u679C\u304C\u7121\u3044\uFF09", [200, 200, 200]]);
var W = 1100;
var LH = 20;
var H = 24 + lines.length * LH;
var img = { width: W, height: H, data: new Uint8Array(W * H * 4) };
for (let i = 0; i < W * H; ++i) img.data.set([24, 28, 40, 255], i * 4);
lines.forEach(([t, c], i) => drawText(img, font, 12, 12 + i * LH, t, c, 2));
writeFileSync2(join2(out, "progress.png"), encodePng(img));
for (const [t] of lines) if (t) console.log(t);
console.log(`\u66F8\u3044\u305F: ${join2(out, "progress.png")}`);
console.log("Result: PASS");
