import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/plugin/mz-shelf.mts
import { existsSync as existsSync3, mkdirSync as mkdirSync3, readFileSync as readFileSync3, writeFileSync as writeFileSync3 } from "node:fs";
import { basename as basename3, dirname as dirname3, join as join3 } from "node:path";
import { inflateRawSync } from "node:zlib";

// packages/mz-ai-kit/common/core/MzShelf.ts
function readPluginVersion(text, name) {
  const head = text.slice(0, 4e3);
  const tag = /@version[ \t]+v?([0-9][\w.\-]*)/.exec(head)?.[1];
  if (tag) return tag;
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const help = new RegExp(`@help[ \\t]*(?:\\r?\\n[ \\t]*\\*?[ \\t]*)?${esc}[ \\t]+v([0-9][\\w.\\-]*)`).exec(text)?.[1];
  if (help) return help;
  return /(?:\bversion|\bver\.?|版)[ \t:：]*v?([0-9]+(?:\.[0-9]+)+|[0-9]+(?=[^\w.]))/i.exec(head)?.[1] ?? null;
}
function compareVersions(a, b) {
  const pa = a.split("."), pb = b.split(".");
  if (![...pa, ...pb].every((x) => /^\d+$/.test(x))) return null;
  for (let i = 0; i < Math.max(pa.length, pb.length); ++i) {
    const d = Number(pa[i] ?? 0) - Number(pb[i] ?? 0);
    if (d) return Math.sign(d);
  }
  return 0;
}
function readZip(buf, inflateRaw) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); --i) if (dv.getUint32(i, true) === 101010256) {
    eocd = i;
    break;
  }
  if (eocd < 0) return { ok: false, why: "zip \u306E\u7D42\u308F\u308A\u306E\u5370\u304C\u7121\u3044\uFF08zip \u3067\u306A\u3044\u304B\u58CA\u308C\u3066\u3044\u308B\uFF09" };
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const entries = [];
  const utf8 = new TextDecoder("utf-8"), sjis = new TextDecoder("shift_jis");
  for (let k = 0; k < count; ++k) {
    if (p + 46 > buf.length || dv.getUint32(p, true) !== 33639248) return { ok: false, why: "zip \u306E\u76EE\u9332\u304C\u58CA\u308C\u3066\u3044\u308B" };
    const flags = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const raw = buf.subarray(p + 46, p + 46 + nlen);
    const name = (flags & 2048 ? utf8 : sjis).decode(raw).replace(/\\/g, "/");
    p += 46 + nlen + xlen + clen;
    if (name.endsWith("/")) continue;
    if (/(^|\/)\.\.(\/|$)/.test(name) || name.startsWith("/") || /^[A-Za-z]:/.test(name) || name.includes("\0")) return { ok: false, why: `${name} \u306F zip \u306E\u5916\u3092\u6307\u3059\u540D\u524D\u306A\u306E\u3067\u958B\u304B\u306A\u3044` };
    if (flags & 1) return { ok: false, why: `${name} \u306F\u9375\u304C\u639B\u304B\u3063\u3066\u3044\u308B` };
    if (local + 30 > buf.length || dv.getUint32(local, true) !== 67324752) return { ok: false, why: `${name} \u306E\u982D\u304C\u58CA\u308C\u3066\u3044\u308B` };
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const body = buf.subarray(start, start + csize);
    if (method === 0) entries.push({ name, data: body });
    else if (method === 8) {
      try {
        entries.push({ name, data: inflateRaw(body) });
      } catch {
        return { ok: false, why: `${name} \u3092\u958B\u3051\u306A\u3044\uFF08deflate \u304C\u58CA\u308C\u3066\u3044\u308B\uFF09` };
      }
    } else return { ok: false, why: `${name} \u306E\u5727\u7E2E\u306E\u5F62\uFF08${method}\uFF09\u306F\u958B\u3051\u306A\u3044\u3002\u5C55\u958B\u3057\u3066 JS \u3092\u843D\u3068\u3057\u3066\u304F\u3060\u3055\u3044` };
  }
  return { ok: true, entries };
}
var hasPluginHead = (text) => /\/\*:(?:ja)?(?![a-z])[\s\S]*?@(?:plugindesc|target|param|command|help)\b/.test(text.slice(0, 2e5));
function pickPlugins(entries, decode2) {
  const isJs = (e) => /\.js$/i.test(e.name) && !/(^|\/)(rmmz_\w+|main|plugins)\.js$/i.test(e.name) && !/(^|\/)libs\//.test(e.name);
  const under = entries.filter((e) => isJs(e) && /(^|\/)js\/plugins\/[^/]+\.js$/i.test(e.name));
  const candidates = under.length ? under : entries.filter(isJs);
  const plugins = [];
  for (const e of candidates) {
    const text = decode2(e.data);
    const name = e.name.split("/").pop().replace(/\.js$/i, "");
    if (!name || name === "." || name === "..") continue;
    if (hasPluginHead(text)) plugins.push({ name, path: e.name, text, data: e.data });
  }
  const taken = new Set(plugins.map((p) => p.path));
  return { plugins, extra: entries.filter((e) => !taken.has(e.name)).map((e) => e.name) };
}

// packages/mz-ai-kit/plugin/mz-plugin-lib.mts
import { createHash } from "node:crypto";
import { appendFileSync as appendFileSync2, copyFileSync, existsSync as existsSync2, mkdirSync as mkdirSync2, readdirSync as readdirSync2, readFileSync as readFileSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { basename as basename2, dirname as dirname2, isAbsolute as isAbsolute2, join as join2, relative as relative2, resolve as resolve2 } from "node:path";
import { fileURLToPath } from "node:url";

// packages/mz-ai-kit/common/core/MzPlugins.ts
function parsePluginsJs(text) {
  const m = /\$plugins\s*=\s*(\[[\s\S]*\]);?/.exec(text);
  if (!m) throw new Error("js/plugins.js \u306B $plugins \u304C\u7121\u3044");
  return JSON.parse(m[1]);
}
function parsePluginHead(text) {
  const block = /\/\*:(?![a-z])([\s\S]*?)\*\//.exec(text)?.[1] ?? /\/\*:ja([\s\S]*?)\*\//.exec(text)?.[1] ?? "";
  const one = (tag) => new RegExp(`@${tag}[ \\t]+([^\\r\\n]*)`).exec(block)?.[1]?.trim() ?? "";
  const many = (tag) => [...block.matchAll(new RegExp(`@${tag}[ \\t]+([^\\r\\n]*)`, "g"))].map((x) => x[1].trim()).filter(Boolean);
  const top = text.slice(0, 4e3);
  return { target: one("target"), desc: one("plugindesc"), author: one("author"), url: one("url"), base: many("base"), after: many("orderAfter"), before: many("orderBefore"), license: /\bMIT\b|License|license|ライセンス|利用規約|Public Domain|CC0/.test(top) };
}

// packages/mz-ai-kit/common/mz-project.mts
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";

// packages/pixel/src/png.ts
var kSignature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
var latin1 = new TextDecoder("latin1");

// packages/mz-ai-kit/common/mz-project.mts
var isMzProject = (dir) => existsSync(join(dir, "data", "System.json")) && existsSync(join(dir, "js", "rmmz_core.js"));
function parseArgs(argv2, flags = []) {
  const pos = [];
  for (let i = 0; i < argv2.length; ++i) {
    if (argv2[i].startsWith("--")) {
      if (!flags.includes(argv2[i])) ++i;
      continue;
    }
    pos.push(argv2[i]);
  }
  return {
    pos,
    opt: (n) => {
      const i = argv2.indexOf(n);
      return i >= 0 ? argv2[i + 1] ?? null : null;
    },
    has: (n) => argv2.includes(n)
  };
}

// packages/mz-ai-kit/plugin/mz-plugin-lib.mts
var sha256 = (data) => createHash("sha256").update(data).digest("hex");
var here = dirname2(fileURLToPath(import.meta.url));
function kitPluginsDir(opt2) {
  const c = [opt2, join2(here, "..", "plugins"), join2(here, "plugins"), join2(here, "..", "..", "mz", "dist")].filter((x) => !!x);
  return c.find((d) => existsSync2(d)) ?? null;
}
function describeJs(name, text, data, source, origFile, file) {
  const h = parsePluginHead(text), version = readPluginVersion(text, name), sum = sha256(data);
  return { name, version, mark: version ?? sum.slice(0, 8), sha256: sum, author: h.author, desc: h.desc, url: h.url, target: h.target, base: h.base, after: h.after, before: h.before, source, from: null, addedAt: "", origFile, file };
}
function loadShelf(shelfDir2, kitDir2) {
  const out = [];
  if (kitDir2) for (const f of readdirSync2(kitDir2).filter((f2) => /^KaedeRPG_\w+\.js$/.test(f2)).sort()) {
    const p = join2(kitDir2, f), text = readFileSync2(p, "utf8");
    out.push(describeJs(f.slice(0, -3), text, readFileSync2(p), "kaede", f, p));
  }
  if (existsSync2(shelfDir2)) for (const name of readdirSync2(shelfDir2).sort()) {
    const d = join2(shelfDir2, name);
    if (!existsSync2(d) || name.startsWith(".") || name === "index.json") continue;
    for (const mark of readdirSync2(d).sort()) {
      const ej = join2(d, mark, "entry.json");
      if (!existsSync2(ej)) continue;
      try {
        const e = JSON.parse(readFileSync2(ej, "utf8"));
        out.push({ ...e, file: join2(d, mark, `${e.name}.js`) });
      } catch {
      }
    }
  }
  return out;
}
function readProject(dir) {
  const pj = join2(dir, "js", "plugins.js");
  const pjText = readFileSync2(pj, "utf8");
  const entries = parsePluginsJs(pjText);
  const pdir = join2(dir, "js", "plugins");
  const files = existsSync2(pdir) ? readdirSync2(pdir).filter((f) => f.endsWith(".js")).map((f) => f.slice(0, -3)) : [];
  const fileHashes = {};
  const heads = /* @__PURE__ */ new Map(), texts = /* @__PURE__ */ new Map();
  for (const n of /* @__PURE__ */ new Set([...files, ...entries.map((e) => e.name)])) {
    const p = join2(pdir, `${n}.js`);
    if (existsSync2(p)) {
      const buf = readFileSync2(p), text = buf.toString("utf8");
      fileHashes[n] = sha256(buf);
      heads.set(n, parsePluginHead(text));
      texts.set(n, text);
    } else {
      fileHashes[n] = null;
      heads.set(n, null);
    }
  }
  return { dir, entries, files, heads, texts, base: { pluginsJs: sha256(readFileSync2(pj)), files: fileHashes } };
}
function appendEvent(file, ev) {
  if (!file) return;
  mkdirSync2(dirname2(resolve2(file)), { recursive: true });
  appendFileSync2(file, JSON.stringify({ t: (/* @__PURE__ */ new Date()).toISOString(), ...ev }) + "\n");
}

// packages/mz-ai-kit/plugin/mz-shelf.mts
var argv = process.argv.slice(2);
var { opt, has } = parseArgs(argv, ["--list", "--json", "--add", "--projects"]);
var shelfDir = opt("--shelf") ?? join3(process.cwd(), "shelf");
var kitDir = kitPluginsDir(opt("--kit-plugins"));
var events = opt("--events");
var after = (flag) => {
  const i = argv.indexOf(flag);
  if (i < 0) return [];
  const out = [];
  for (const a of argv.slice(i + 1)) {
    if (a.startsWith("--")) break;
    out.push(a);
  }
  return out;
};
var decode = (d) => {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(d);
  } catch {
    return new TextDecoder("shift_jis").decode(d);
  }
};
if (has("--add")) {
  const inputs = after("--add");
  if (!inputs.length) {
    console.log("\u4F7F\u3044\u65B9: node bin/mz-shelf.mjs --add <zip \u304B js> \u2026");
    console.log("Result: FAIL");
    process.exit(1);
  }
  const shelf = loadShelf(shelfDir, kitDir);
  let added = 0, errors = 0;
  for (const input of inputs) {
    if (!existsSync3(input)) {
      console.log(`\u8AA4\u308A ${input} \u304C\u7121\u3044`);
      ++errors;
      continue;
    }
    const buf = new Uint8Array(readFileSync3(input));
    let found = [], extra = [], zipEntries = [];
    if (/\.zip$/i.test(input)) {
      const z = readZip(buf, (d) => new Uint8Array(inflateRawSync(d)));
      if (!z.ok) {
        console.log(`\u8AA4\u308A ${basename3(input)}: ${z.why}`);
        ++errors;
        continue;
      }
      zipEntries = z.entries;
      const p = pickPlugins(z.entries, decode);
      found = p.plugins;
      extra = p.extra;
    } else if (/\.js$/i.test(input)) {
      const text = decode(buf);
      if (hasPluginHead(text)) found = [{ name: basename3(input).replace(/\.js$/i, ""), text, data: buf }];
    }
    if (!found.length) {
      console.log(`\u8AA4\u308A ${basename3(input)}: \u982D\u306E\u6CE8\u91C8\uFF08/*: \u2026 */\uFF09\u306E\u3042\u308B\u30D7\u30E9\u30B0\u30A4\u30F3\u306E JS \u304C\u898B\u3064\u304B\u3089\u306A\u3044`);
      ++errors;
      continue;
    }
    for (const f of found) {
      const e = describeJs(f.name, f.text, f.data, /\.zip$/i.test(input) ? "zip" : "js", basename3(input), "");
      if (shelf.some((s) => s.name === e.name && s.sha256 === e.sha256)) {
        console.log(`\u3082\u3046\u68DA\u306B\u3042\u308B ${e.name} ${e.mark}`);
        continue;
      }
      const mine = shelf.filter((s) => s.name === e.name && s.source === "kaede");
      if (mine.length) {
        e.source = "modified";
        e.from = { name: mine[0].name, mark: mine[0].mark };
      }
      let mark = e.mark;
      if (shelf.some((s) => s.name === e.name && s.mark === mark)) mark = `${e.mark}-${e.sha256.slice(0, 8)}`;
      const to = join3(shelfDir, e.name, mark);
      mkdirSync3(to, { recursive: true });
      writeFileSync3(join3(to, `${e.name}.js`), f.data);
      const row = { ...e, mark, addedAt: (/* @__PURE__ */ new Date()).toISOString(), file: "" };
      writeFileSync3(join3(to, "entry.json"), JSON.stringify({ ...row, file: void 0 }, null, 1));
      if (extra.length) for (const x of zipEntries.filter((z) => extra.includes(z.name))) {
        const p = join3(to, "extra", ...x.name.split("/"));
        mkdirSync3(dirname3(p), { recursive: true });
        writeFileSync3(p, x.data);
      }
      shelf.push({ ...row, file: join3(to, `${e.name}.js`) });
      appendEvent(events, { type: "shelf", op: "add", name: e.name, mark, source: row.source, origFile: basename3(input) });
      ++added;
      console.log(`\u68DA\u306B\u8DB3\u3057\u305F ${e.name} ${mark}\uFF08${row.source === "modified" ? `\u81EA\u5206\u306E ${row.from.name} \u3092\u6539\u9020\u3057\u305F\u7269` : row.version ? `\u7248 ${row.version}` : "\u7248\u304C\u8AAD\u3081\u306A\u3044\u3002\u4E2D\u8EAB\u306E\u5370\u3067\u5206\u3051\u308B"}\uFF09`);
    }
    if (extra.length) console.log(`\u7D20\u6750\uFF08\u5165\u308C\u306A\u3044\u3002\u5165\u308C\u308B\u6240\u306F\u8AAC\u660E\u66F8\u3092\u898B\u308B\uFF09: ${extra.length} \u500B \u2192 ${join3(shelfDir, found[0].name)}/<\u5370>/extra/`);
  }
  console.log(`\u8DB3\u3057\u305F ${added}\u30FB\u8AA4\u308A ${errors}`);
  console.log(errors ? "Result: FAIL" : "Result: PASS");
  process.exit(errors ? 1 : 0);
}
if (has("--list")) {
  const shelf = loadShelf(shelfDir, kitDir);
  const projects = after("--projects").filter((p) => isMzProject(p));
  const newest = /* @__PURE__ */ new Map();
  for (const e of shelf) {
    const n = newest.get(e.name);
    if (!n || e.version && n.version && (compareVersions(e.version, n.version) ?? 0) > 0) newest.set(e.name, e);
  }
  const usage = projects.map((dir) => {
    const p = readProject(dir);
    return {
      dir,
      plugins: p.entries.map((en) => {
        const sum = p.base.files[en.name] ?? null;
        const same = sum ? shelf.find((s) => s.name === en.name && s.sha256 === sum) ?? null : null;
        const n = newest.get(en.name);
        const old = !!(same && n && same.sha256 !== n.sha256 && same.version && n.version && (compareVersions(n.version, same.version) ?? 0) > 0);
        return { name: en.name, on: en.status, mark: same?.mark ?? (sum ? sum.slice(0, 8) : null), inShelf: !!same, old, newest: n?.mark ?? null };
      })
    };
  });
  if (has("--json")) console.log(JSON.stringify({ shelf, projects: usage }));
  else {
    for (const e of shelf) console.log(`${e.source.padEnd(8)} ${e.name}  ${e.mark}  ${e.author}  ${e.desc}`);
    for (const u of usage) {
      const old = u.plugins.filter((p) => p.old);
      console.log(`\u4F5C\u54C1 ${u.dir}: ${u.plugins.length} \u672C\u30FB\u68DA\u3088\u308A\u53E4\u3044 ${old.length}${old.length ? `\uFF08${old.map((p) => `${p.name} ${p.mark}\u2192${p.newest}`).join("\u30FB")}\uFF09` : ""}`);
    }
  }
  console.log(`\u68DA ${shelf.length}\uFF08\u81EA\u5206\u306E\u7269 ${shelf.filter((e) => e.source === "kaede").length}\uFF09`);
  console.log("Result: PASS");
  process.exit(0);
}
console.log("\u4F7F\u3044\u65B9: node bin/mz-shelf.mjs --add <zip \u304B js> \u2026 | --list [--projects <MZ> \u2026] [--json]  [--shelf <\u68DA>]");
console.log("Result: FAIL");
process.exit(1);
