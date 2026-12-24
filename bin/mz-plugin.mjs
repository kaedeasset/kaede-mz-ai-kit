import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/plugin/mz-plugin.mts
import { readFileSync as readFileSync3 } from "node:fs";
import { join as join3 } from "node:path";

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

// packages/mz-ai-kit/common/core/MzPluginParams.ts
var kIdTypes = ["switch", "variable", "actor", "class", "skill", "item", "weapon", "armor", "enemy", "troop", "state", "animation", "tileset", "common_event"];
var newDef = (name) => ({ name, text: "", desc: "", type: "string", default: "", min: null, max: null, decimals: null, options: [], on: "", off: "", parent: "", dir: "" });
function readParams(block) {
  const out = [];
  let cur = null;
  for (const raw of block.split(/\r?\n/)) {
    const line = raw.replace(/^\s*\*?\s?/, "");
    const m = /^@(\w+)(?:[ \t]+(.*))?$/.exec(line.trim());
    if (!m) continue;
    const [, tag, rest = ""] = m;
    const v = rest.trim();
    if (tag === "param") {
      cur = newDef(v);
      out.push(cur);
      continue;
    }
    if (tag === "command" || tag === "arg") {
      cur = null;
      continue;
    }
    if (!cur) continue;
    const num = (s) => s !== "" && Number.isFinite(Number(s)) ? Number(s) : null;
    switch (tag) {
      case "text":
        cur.text = v;
        break;
      case "desc":
        cur.desc = v;
        break;
      case "type":
        cur.type = v || "string";
        break;
      case "default":
        cur.default = rest.replace(/^[ \t]/, "").replace(/\s+$/, "");
        break;
      case "min":
        cur.min = num(v);
        break;
      case "max":
        cur.max = num(v);
        break;
      case "decimals":
        cur.decimals = num(v);
        break;
      case "option":
        cur.options.push({ text: v, value: v });
        break;
      case "value":
        if (cur.options.length) cur.options[cur.options.length - 1].value = v;
        break;
      case "on":
        cur.on = v;
        break;
      case "off":
        cur.off = v;
        break;
      case "parent":
        cur.parent = v;
        break;
      case "dir":
        cur.dir = v;
        break;
    }
  }
  return out;
}
function parseParamDefs(text) {
  const block = /\/\*:ja\b([\s\S]*?)\*\//.exec(text)?.[1] ?? /\/\*:(?![a-z])([\s\S]*?)\*\//.exec(text)?.[1] ?? "";
  const structs = {};
  for (const m of text.matchAll(/\/\*~struct~(\w+):(ja(?![a-z]))?([\s\S]*?)\*\//g)) {
    const [, name, ja, body] = m;
    if (ja || !(name in structs)) structs[name] = readParams(body);
  }
  return { params: readParams(block), structs };
}
function parseType(type) {
  let t = type.trim(), array = false;
  if (t.endsWith("[]")) {
    array = true;
    t = t.slice(0, -2);
  }
  const s = /^struct<(\w+)>$/.exec(t);
  return s ? { base: "struct", struct: s[1], array } : { base: t || "string", struct: null, array };
}
var defaultParams = (defs) => Object.fromEntries(defs.params.map((d) => [d.name, d.default]));
function checkScalar(def, base, struct, value, defs, tables, depth) {
  switch (base) {
    case "number": {
      if (value === "" && def.default === "") return null;
      const n = Number(value);
      if (value.trim() === "" || !Number.isFinite(n)) return `\u300C${value}\u300D\u306F\u6570\u3067\u306A\u3044`;
      if (def.min !== null && n < def.min) return `${def.min} \u3088\u308A\u5C0F\u3055\u3044`;
      if (def.max !== null && n > def.max) return `${def.max} \u3088\u308A\u5927\u304D\u3044`;
      const places = /\.(\d+)$/.exec(value.trim())?.[1].length ?? 0;
      if (places > (def.decimals ?? 0)) return def.decimals ? `\u5C0F\u6570\u306F ${def.decimals} \u6841\u307E\u3067` : "\u6574\u6570\u3067\u306A\u3044";
      return null;
    }
    case "boolean":
      return value === "true" || value === "false" ? null : "\u300Ctrue\u300D\u304B\u300Cfalse\u300D";
    case "select":
      return def.options.length === 0 || def.options.some((o) => o.value === value) ? null : `\u9078\u3079\u308B\u5024\uFF08${def.options.map((o) => o.value).join("\u30FB")}\uFF09\u306E\u3069\u308C\u3067\u3082\u306A\u3044`;
    case "struct": {
      const fields = struct ? defs.structs[struct] : void 0;
      if (value === "") return null;
      let obj;
      try {
        obj = JSON.parse(value);
      } catch {
        return "JSON \u3068\u3057\u3066\u8AAD\u3081\u306A\u3044";
      }
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) return "\u69CB\u9020\uFF08{ \u2026 }\uFF09\u3067\u306A\u3044";
      if (!fields) return null;
      for (const [k, v] of Object.entries(obj)) {
        const f = fields.find((x) => x.name === k);
        if (!f) return `\u69CB\u9020\u306B\u300C${k}\u300D\u306E\u9805\u76EE\u304C\u7121\u3044`;
        if (typeof v !== "string") return `\u300C${k}\u300D\u306E\u5024\u304C\u5B57\u3067\u306A\u3044`;
        const why2 = checkParamValue(f, v, defs, tables, depth + 1);
        if (why2) return `\u300C${k}\u300D: ${why2}`;
      }
      return null;
    }
    default: {
      if (kIdTypes.includes(base)) {
        if (value === "") return null;
        if (!/^\d+$/.test(value)) return "\u756A\u53F7\u3067\u306A\u3044";
        const id = Number(value), table = tables[base];
        if (id !== 0 && table && (id >= table.length || table[id] === null || table[id] === void 0)) return `${id} \u756A\u306F\u8868\u306B\u7121\u3044`;
      }
      return null;
    }
  }
}
function checkParamValue(def, value, defs, tables = {}, depth = 0) {
  if (depth > 8) return "\u5165\u308C\u5B50\u304C\u6DF1\u3059\u304E\u308B";
  const t = parseType(def.type);
  if (!t.array) return checkScalar(def, t.base, t.struct, value, defs, tables, depth);
  if (value === "") return null;
  let list;
  try {
    list = JSON.parse(value);
  } catch {
    return "JSON \u306E\u4E26\u3073\u3068\u3057\u3066\u8AAD\u3081\u306A\u3044";
  }
  if (!Array.isArray(list)) return "\u4E26\u3073\uFF08[ \u2026 ]\uFF09\u3067\u306A\u3044";
  for (let i = 0; i < list.length; ++i) {
    if (typeof list[i] !== "string") return `${i + 1} \u756A\u76EE\u304C\u5B57\u3067\u306A\u3044\uFF08MZ \u306E\u4E26\u3073\u306E\u4E2D\u8EAB\u306F\u5B57\uFF09`;
    const why2 = checkScalar(def, t.base, t.struct, list[i], defs, tables, depth + 1);
    if (why2) return `${i + 1} \u756A\u76EE: ${why2}`;
  }
  return null;
}
function checkParamSet(values, defs, tables = {}) {
  const out = [];
  for (const [name, value] of Object.entries(values)) {
    const def = defs.params.find((d) => d.name === name);
    if (!def) {
      out.push({ name, why: "\u6CE8\u91C8\u306B\u7121\u3044\u8A2D\u5B9A\u306E\u540D\u524D" });
      continue;
    }
    const why2 = checkParamValue(def, value, defs, tables);
    if (why2) out.push({ name, why: why2 });
  }
  return out;
}
function mergeParams(now, defs) {
  const params = {}, added = [];
  for (const d of defs.params) {
    if (Object.prototype.hasOwnProperty.call(now, d.name)) params[d.name] = now[d.name];
    else {
      params[d.name] = d.default;
      added.push(d.name);
    }
  }
  const dropped = Object.keys(now).filter((k) => !defs.params.some((d) => d.name === k));
  return { params, added, dropped };
}

// packages/mz-ai-kit/common/core/MzPluginPlan.ts
var formatPluginsJs = (entries) => `// Generated by RPG Maker.
// Do not edit this file directly.
var $plugins =
[
${entries.map((p) => `${JSON.stringify({ name: p.name, status: p.status, description: p.description, parameters: p.parameters })}`).join(",\n")}${entries.length ? "\n" : ""}];
`;
function fingerprint(s) {
  let h1 = 2166136261, h2 = 16777619;
  for (let i = 0; i < s.length; ++i) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 + c, 2246822519) >>> 0;
  }
  return (h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")).slice(0, 12);
}
function insertIndex(entries, head, name = "", heads = /* @__PURE__ */ new Map()) {
  const idx = (n) => entries.findIndex((e) => e.name === n);
  const afters = [...head.base, ...head.after].map(idx).filter((i) => i >= 0);
  const befores = head.before.map(idx).filter((i) => i >= 0);
  if (name) entries.forEach((e, i) => {
    const h = heads.get(e.name);
    if (!h) return;
    if (h.before.includes(name)) afters.push(i);
    if (h.base.includes(name) || h.after.includes(name)) befores.push(i);
  });
  const lo = afters.length ? Math.max(...afters) + 1 : null;
  const hi = befores.length ? Math.min(...befores) : null;
  if (lo !== null && hi !== null) return lo <= hi ? lo : entries.length;
  if (lo !== null) return lo;
  if (hi !== null) return hi;
  return entries.length;
}
function longestIncreasing(xs) {
  const tails = [], prev = new Array(xs.length).fill(-1);
  for (let i = 0; i < xs.length; ++i) {
    let lo = 0, hi = tails.length;
    while (lo < hi) {
      const m = lo + hi >> 1;
      if (xs[tails[m]] < xs[i]) lo = m + 1;
      else hi = m;
    }
    if (lo > 0) prev[i] = tails[lo - 1];
    tails[lo] = i;
  }
  const out = [];
  for (let k = tails.length ? tails[tails.length - 1] : -1; k >= 0; k = prev[k]) out.unshift(k);
  return out;
}
function diffEntries(before, after) {
  const rows = [];
  const b2 = new Map(before.map((e, i) => [e.name, { e, i }])), a = new Map(after.map((e, i) => [e.name, { e, i }]));
  for (const [name, { i }] of a) if (!b2.has(name)) rows.push({ kind: "add", name, after: String(i + 1) });
  for (const [name, { i }] of b2) if (!a.has(name)) rows.push({ kind: "remove", name, before: String(i + 1) });
  const common = after.filter((e) => b2.has(e.name)).map((e) => e.name);
  const keep = new Set(longestIncreasing(common.map((n) => b2.get(n).i)).map((k) => common[k]));
  for (const name of common) if (!keep.has(name)) rows.push({ kind: "move", name, before: String(b2.get(name).i + 1), after: String(a.get(name).i + 1) });
  for (const [name, { e }] of a) {
    const old = b2.get(name)?.e;
    if (!old) continue;
    if (old.status !== e.status) rows.push({ kind: e.status ? "on" : "off", name });
    const keys = /* @__PURE__ */ new Set([...Object.keys(old.parameters), ...Object.keys(e.parameters)]);
    for (const k of keys) if (old.parameters[k] !== e.parameters[k]) rows.push({ kind: "param", name, key: k, before: old.parameters[k], after: e.parameters[k] });
  }
  return rows;
}
function makePlan(entries, base, op) {
  const next = entries.map((e) => ({ ...e, parameters: { ...e.parameters } }));
  const at = (n) => next.findIndex((e) => e.name === n);
  const files = [];
  const notes = [];
  const extra = [];
  let name;
  switch (op.op) {
    case "add": {
      name = op.src.name;
      if (at(name) >= 0) return { ok: false, why: `${name} \u306F\u3082\u3046\u5165\u3063\u3066\u3044\u308B\uFF08\u7248\u3092\u66FF\u3048\u308B\u306A\u3089\u66F4\u65B0\uFF09` };
      next.splice(insertIndex(next, op.src.head, name, op.heads), 0, { name, status: true, description: op.src.head.desc, parameters: defaultParams(op.src.defs) });
      files.push({ to: `js/plugins/${name}.js`, from: op.src.from, sha256: op.src.sha256 });
      if (base.files[name]) notes.push(`js/plugins/${name}.js \u304C\u524D\u304B\u3089\u6709\u308A\u3001\u4E0A\u66F8\u304D\u3059\u308B\uFF08\u7BA1\u7406\u306B\u5165\u3063\u3066\u3044\u306A\u304B\u3063\u305F\u7269\uFF09`);
      break;
    }
    case "update": {
      name = op.src.name;
      const i = at(name);
      if (i < 0) return { ok: false, why: `${name} \u306F\u5165\u3063\u3066\u3044\u306A\u3044\uFF08\u8DB3\u3059\u306A\u3089\u5165\u308C\u308B\uFF09` };
      const m = mergeParams(next[i].parameters, op.src.defs);
      next[i] = { ...next[i], description: op.src.head.desc, parameters: m.params };
      files.push({ to: `js/plugins/${name}.js`, from: op.src.from, sha256: op.src.sha256 });
      if (m.added.length) notes.push(`\u5897\u3048\u305F\u8A2D\u5B9A\uFF08\u65E2\u5B9A\u306E\u5024\u3092\u5165\u308C\u308B\uFF09: ${m.added.join("\u30FB")}`);
      if (m.dropped.length) notes.push(`\u65B0\u3057\u3044\u7248\u306B\u7121\u3044\u8A2D\u5B9A\uFF08\u5916\u3059\uFF09: ${m.dropped.join("\u30FB")}`);
      if (base.files[name] === op.src.sha256) notes.push("JS \u306E\u4E2D\u8EAB\u306F\u4ECA\u3068\u540C\u3058");
      break;
    }
    case "remove": {
      name = op.name;
      const i = at(name);
      if (i < 0) return { ok: false, why: `${name} \u306F\u5165\u3063\u3066\u3044\u306A\u3044` };
      next.splice(i, 1);
      if (base.files[name]) notes.push(`js/plugins/${name}.js \u306F\u6B8B\u3059\uFF08\u6D88\u3059\u306E\u306F\u4EBA\u3002\u6D88\u3059\u3068\u524D\u306E\u7248\u306B\u623B\u305B\u306A\u304F\u306A\u308B\uFF09`);
      break;
    }
    case "set":
    case "copy": {
      name = op.name;
      const i = at(name);
      if (i < 0) return { ok: false, why: `${name} \u306F\u5165\u3063\u3066\u3044\u306A\u3044` };
      let values = op.op === "set" ? op.values : {};
      if (op.op === "copy") {
        const known = new Set(op.defs.params.map((d) => d.name));
        values = Object.fromEntries(Object.entries(op.params).filter(([k]) => known.has(k)));
        const skipped = Object.keys(op.params).filter((k) => !known.has(k));
        const kept = [...known].filter((k) => !(k in op.params));
        if (skipped.length) notes.push(`\u5199\u3059\u5148\u306E\u7248\u306B\u7121\u3044\u8A2D\u5B9A\uFF08\u5199\u3055\u306A\u3044\uFF09: ${skipped.join("\u30FB")}`);
        if (kept.length) notes.push(`\u5199\u3059\u5143\u306B\u7121\u3044\u8A2D\u5B9A\uFF08\u4ECA\u306E\u5024\u306E\u307E\u307E\uFF09: ${kept.join("\u30FB")}`);
      }
      const bad = checkParamSet(values, op.defs, op.op === "set" ? op.tables : {});
      if (bad.length) return { ok: false, why: bad.map((b2) => `${b2.name}: ${b2.why}`).join("\uFF0F") };
      next[i] = { ...next[i], parameters: { ...next[i].parameters, ...values } };
      break;
    }
    case "order": {
      name = op.name;
      const i = at(name);
      if (i < 0) return { ok: false, why: `${name} \u306F\u5165\u3063\u3066\u3044\u306A\u3044` };
      const [e] = next.splice(i, 1);
      if (op.after === null) next.unshift(e);
      else {
        const j = at(op.after);
        if (j < 0) {
          return { ok: false, why: `${op.after} \u306F\u5165\u3063\u3066\u3044\u306A\u3044` };
        }
        next.splice(j + 1, 0, e);
      }
      break;
    }
    case "toggle": {
      name = op.name;
      const i = at(name);
      if (i < 0) return { ok: false, why: `${name} \u306F\u5165\u3063\u3066\u3044\u306A\u3044` };
      next[i] = { ...next[i], status: op.on };
      break;
    }
  }
  for (const f of files) {
    const n = f.to.replace(/^js\/plugins\//, "").replace(/\.js$/, "");
    const now = base.files[n] ?? null;
    if (now !== f.sha256) extra.push({ kind: "file", name: n, before: now ? now.slice(0, 8) : "\u7121\u3057", after: f.sha256.slice(0, 8) });
  }
  const diff = [...diffEntries(entries, next), ...extra];
  if (diff.length === 0) return { ok: false, why: "\u5909\u308F\u308B\u6240\u304C\u7121\u3044" };
  const id = fingerprint(JSON.stringify({ base, entries: next, files }));
  return { ok: true, plan: { id, op: op.op, name, base, entries: next, files, diff, notes } };
}
function diffLines(diff) {
  const short = (v) => v === void 0 ? "\uFF08\u7121\u3057\uFF09" : v.length > 60 ? `${v.slice(0, 57)}\u2026` : v === "" ? "\uFF08\u7A7A\uFF09" : v;
  return diff.map((d) => {
    switch (d.kind) {
      case "add":
        return `+ \u8DB3\u3059 ${d.name}\uFF08${d.after} \u756A\u76EE\uFF09`;
      case "remove":
        return `- \u5916\u3059 ${d.name}\uFF08${d.before} \u756A\u76EE\u306B\u3042\u3063\u305F\uFF09`;
      case "move":
        return `~ \u52D5\u304F ${d.name}: ${d.before} \u756A\u76EE \u2192 ${d.after} \u756A\u76EE`;
      case "on":
        return `~ \u5165\u308C\u308B\uFF08ON\uFF09 ${d.name}`;
      case "off":
        return `~ \u5207\u308B\uFF08OFF\uFF09 ${d.name}`;
      case "param":
        return `~ \u8A2D\u5B9A ${d.name}.${d.key}: ${short(d.before)} \u2192 ${short(d.after)}`;
      case "file":
        return `~ \u30D5\u30A1\u30A4\u30EB js/plugins/${d.name}.js: ${d.before} \u2192 ${d.after}`;
    }
  });
}

// packages/mz-ai-kit/plugin/mz-plugin-lib.mts
import { createHash } from "node:crypto";
import { appendFileSync as appendFileSync2, copyFileSync, existsSync as existsSync2, mkdirSync as mkdirSync2, readdirSync as readdirSync2, readFileSync as readFileSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { basename as basename2, dirname as dirname2, isAbsolute as isAbsolute2, join as join2, relative as relative2, resolve as resolve2 } from "node:path";
import { fileURLToPath } from "node:url";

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
function compareVersions(a, b2) {
  const pa = a.split("."), pb = b2.split(".");
  if (![...pa, ...pb].every((x) => /^\d+$/.test(x))) return null;
  for (let i = 0; i < Math.max(pa.length, pb.length); ++i) {
    const d = Number(pa[i] ?? 0) - Number(pb[i] ?? 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

// packages/mz-ai-kit/common/mz-project.mts
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";

// packages/pixel/src/png.ts
var kSignature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
var latin1 = new TextDecoder("latin1");

// packages/mz-ai-kit/common/mz-project.mts
var isMzProject = (dir2) => existsSync(join(dir2, "data", "System.json")) && existsSync(join(dir2, "js", "rmmz_core.js"));
function noteWritten(dir2, rel) {
  const f = process.env.KAEDE_MZ_WRITTEN;
  if (!f) return;
  try {
    appendFileSync(f, JSON.stringify({ mz: resolve(dir2), file: rel.replace(/\\/g, "/") }) + "\n");
  } catch {
  }
}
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
function parseArgs(argv2, flags2 = []) {
  const pos2 = [];
  for (let i = 0; i < argv2.length; ++i) {
    if (argv2[i].startsWith("--")) {
      if (!flags2.includes(argv2[i])) ++i;
      continue;
    }
    pos2.push(argv2[i]);
  }
  return {
    pos: pos2,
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
function pickShelf(shelf2, name, mark) {
  const list = shelf2.filter((e) => e.name === name && (!mark || e.mark === mark || e.sha256.startsWith(mark)));
  if (list.length <= 1) return list[0] ?? null;
  return [...list].sort((a, b2) => {
    const c = a.version && b2.version ? compareVersions(a.version, b2.version) : null;
    return c !== null && c !== 0 ? c : (a.source === "kaede" ? 1 : 0) - (b2.source === "kaede" ? 1 : 0) || a.addedAt.localeCompare(b2.addedAt);
  }).at(-1);
}
function sourceOf(e) {
  const text = readFileSync2(e.file, "utf8");
  return { name: e.name, mark: e.mark, sha256: e.sha256, head: parsePluginHead(text), defs: parseParamDefs(text), from: e.file };
}
function readProject(dir2) {
  const pj = join2(dir2, "js", "plugins.js");
  const pjText = readFileSync2(pj, "utf8");
  const entries = parsePluginsJs(pjText);
  const pdir = join2(dir2, "js", "plugins");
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
  return { dir: dir2, entries, files, heads, texts, base: { pluginsJs: sha256(readFileSync2(pj)), files: fileHashes } };
}
var defsOf = (p, name) => parseParamDefs(p.texts.get(name) ?? "");
function nameTables(dir2) {
  const read = (n) => {
    try {
      return JSON.parse(readFileSync2(join2(dir2, "data", `${n}.json`), "utf8"));
    } catch {
      return null;
    }
  };
  const t = {};
  const sys = read("System");
  if (sys) {
    t.switch = sys.switches ?? [];
    t.variable = sys.variables ?? [];
  }
  const db = [["actor", "Actors"], ["class", "Classes"], ["skill", "Skills"], ["item", "Items"], ["weapon", "Weapons"], ["armor", "Armors"], ["enemy", "Enemies"], ["troop", "Troops"], ["state", "States"], ["animation", "Animations"], ["tileset", "Tilesets"], ["common_event", "CommonEvents"]];
  for (const [k, f] of db) {
    const a = read(f);
    if (Array.isArray(a)) t[k] = a.map((x) => x ? x.name ?? "" : null);
  }
  return t;
}
function backupRoot(dir2, root) {
  const proj = resolve2(dir2);
  let base = resolve2(root ?? join2(process.cwd(), "backup"));
  const rel = relative2(proj, base);
  if (rel === "" || !rel.startsWith("..") && !isAbsolute2(rel)) base = join2(dirname2(proj), `${basename2(proj)}-kaede-backup`);
  return base;
}
var stampNow = () => {
  const d = /* @__PURE__ */ new Date(), p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};
function baseChanged(p, plan2) {
  if (p.base.pluginsJs !== plan2.base.pluginsJs) return "js/plugins.js \u304C\u6848\u3092\u4F5C\u3063\u305F\u5F8C\u306B\u5909\u308F\u3063\u305F";
  for (const [n, h] of Object.entries(plan2.base.files)) if ((p.base.files[n] ?? null) !== h) return `js/plugins/${n}.js \u304C\u6848\u3092\u4F5C\u3063\u305F\u5F8C\u306B\u5909\u308F\u3063\u305F`;
  return null;
}
function applyPlan(dir2, plan2, backupDir2) {
  const root = backupRoot(dir2, backupDir2);
  let id = `${stampNow()}-plugins-${plan2.id}`;
  for (let n = 2; existsSync2(join2(root, id)); ++n) id = `${stampNow()}-plugins-${plan2.id}-${n}`;
  const to = join2(root, id);
  mkdirSync2(join2(to, "js", "plugins"), { recursive: true });
  const pj = join2(dir2, "js", "plugins.js");
  copyFileSync(pj, join2(to, "js", "plugins.js"));
  const touched = plan2.files.map((f) => f.to.replace(/^js\/plugins\//, "").replace(/\.js$/, ""));
  const had = {};
  for (const n of touched) {
    const p = join2(dir2, "js", "plugins", `${n}.js`);
    had[n] = existsSync2(p);
    if (had[n]) copyFileSync(p, join2(to, "js", "plugins", `${n}.js`));
  }
  mkdirSync2(join2(dir2, "js", "plugins"), { recursive: true });
  for (const f of plan2.files) {
    copyFileSync(f.from, join2(dir2, f.to));
    noteWritten(dir2, f.to);
  }
  writeFileSync2(pj, plan2.pluginsJsText ?? formatPluginsJs(plan2.entries));
  noteWritten(dir2, "js/plugins.js");
  const after = readProject(dir2).base;
  writeFileSync2(join2(to, "plan.json"), JSON.stringify({ ...plan2, had, mz: resolve2(dir2), at: (/* @__PURE__ */ new Date()).toISOString() }, null, 1));
  writeFileSync2(join2(to, "after.json"), JSON.stringify({ pluginsJs: after.pluginsJs, files: Object.fromEntries(touched.map((n) => [n, after.files[n] ?? null])) }, null, 1));
  return { id, path: to };
}
function listBackups(dir2, backupDir2) {
  const root = backupRoot(dir2, backupDir2);
  if (!existsSync2(root)) return [];
  const out = [];
  for (const id of readdirSync2(root).filter((d) => /-plugins-/.test(d)).sort().reverse()) {
    try {
      const plan2 = JSON.parse(readFileSync2(join2(root, id, "plan.json"), "utf8"));
      if (resolve2(plan2.mz) !== resolve2(dir2)) continue;
      out.push({ id, path: join2(root, id), plan: plan2, after: JSON.parse(readFileSync2(join2(root, id, "after.json"), "utf8")) });
    } catch {
    }
  }
  return out.sort((a, b2) => (b2.plan.at ?? b2.id).localeCompare(a.plan.at ?? a.id));
}
function changedSince(dir2, b2) {
  const now = readProject(dir2).base, out = [];
  if (now.pluginsJs !== b2.after.pluginsJs) out.push("js/plugins.js");
  for (const [n, h] of Object.entries(b2.after.files)) if ((now.files[n] ?? null) !== h) out.push(`js/plugins/${n}.js`);
  return out;
}
function appendEvent(file, ev) {
  if (!file) return;
  mkdirSync2(dirname2(resolve2(file)), { recursive: true });
  appendFileSync2(file, JSON.stringify({ t: (/* @__PURE__ */ new Date()).toISOString(), ...ev }) + "\n");
}

// packages/mz-ai-kit/plugin/mz-plugin.mts
var argv = process.argv.slice(2);
var flags = ["--list", "--history", "--json", "--dry", "--force"];
var { pos, opt, has } = parseArgs(argv, flags);
var [dir] = pos;
function fail(why2) {
  console.log(why2);
  console.log("Result: FAIL");
  process.exit(1);
}
if (!dir || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-plugin.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> --list | --add <\u540D\u524D> | --update <\u540D\u524D> | --remove <\u540D\u524D> | --set <\u540D\u524D> <\u8A2D\u5B9A>=<\u5024> \u2026 | --on\u30FB--off <\u540D\u524D> | --order <\u540D\u524D> --after <\u540D\u524D|-> | --copy-from <\u5225\u306E MZ> <\u540D\u524D> | --undo <\u5199\u3057\u306E ID> | --history [--dry] [--plan <\u5370>]");
  fail("MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\uFF08data/System.json \u3068 js/rmmz_core.js \u304C\u3042\u308B\u6240\uFF09\u3092\u6E21\u3059");
}
var shelfDir = opt("--shelf") ?? join3(process.cwd(), "shelf");
var kitDir = kitPluginsDir(opt("--kit-plugins"));
var events = opt("--events");
var backupDir = opt("--backup");
var project = readProject(dir);
var shelf = loadShelf(shelfDir, kitDir);
if (has("--list")) {
  const rows = project.entries.map((e, i) => {
    const sum = project.base.files[e.name] ?? null;
    const same = sum ? shelf.find((s) => s.name === e.name && s.sha256 === sum) : null;
    const newest = pickShelf(shelf, e.name, null);
    const status = !sum ? "\u30D5\u30A1\u30A4\u30EB\u304C\u7121\u3044" : same ? newest && newest.sha256 !== same.sha256 ? `\u68DA\u306B\u5225\u306E\u7248 ${newest.mark}` : "\u68DA\u3068\u540C\u3058" : shelf.some((s) => s.name === e.name) ? "\u68DA\u306E\u7248\u3068\u4E2D\u8EAB\u304C\u9055\u3046\uFF08\u624B\u3067\u5909\u3048\u305F\u304B\u3001\u68DA\u306B\u7121\u3044\u7248\uFF09" : "\u68DA\u306B\u7121\u3044";
    return { order: i + 1, name: e.name, on: e.status, version: same?.version ?? null, mark: same?.mark ?? (sum ? sum.slice(0, 8) : null), sha256: sum, status };
  });
  if (has("--json")) console.log(JSON.stringify({ rows, base: project.base }));
  else for (const r of rows) console.log(`${String(r.order).padStart(2)} ${r.on ? "ON " : "OFF"} ${r.name}  ${r.mark ?? "-"}  ${r.status}`);
  console.log(`\u30D7\u30E9\u30B0\u30A4\u30F3 ${rows.length}\uFF08ON ${rows.filter((r) => r.on).length}\uFF09`);
  console.log("Result: PASS");
  process.exit(0);
}
if (has("--history")) {
  const name = pos[1] ?? null;
  const list = listBackups(dir, backupDir).filter((b2) => !name || b2.plan.name === name);
  if (has("--json")) console.log(JSON.stringify(list.map((b2) => ({ id: b2.id, op: b2.plan.op, name: b2.plan.name, diff: b2.plan.diff }))));
  else for (const b2 of list) console.log(`${b2.id}  ${b2.plan.op} ${b2.plan.name}  ${diffLines(b2.plan.diff).length} \u4EF6`);
  console.log(`\u5199\u3057 ${list.length}`);
  console.log("Result: PASS");
  process.exit(0);
}
var nameMark = (s) => {
  if (!s) return { name: "", mark: null };
  const [name, mark] = s.split("@");
  return { name, mark: mark ?? null };
};
function fromShelf(arg) {
  const { name, mark } = nameMark(arg);
  if (!name) fail("\u30D7\u30E9\u30B0\u30A4\u30F3\u306E\u540D\u524D\u3092\u6E21\u3059");
  const e = pickShelf(shelf, name, mark);
  if (!e) fail(`\u68DA\u306B ${name}${mark ? `@${mark}` : ""} \u304C\u7121\u3044\uFF08\u68DA: ${shelfDir}${kitDir ? `\u30FB\u30AD\u30C3\u30C8: ${kitDir}` : ""}\uFF09`);
  return has("--update") ? { op: "update", src: sourceOf(e) } : { op: "add", src: sourceOf(e), heads: project.heads };
}
var result;
var undoFrom = null;
if (opt("--add")) result = makePlan(project.entries, project.base, fromShelf(opt("--add")));
else if (opt("--update")) result = makePlan(project.entries, project.base, fromShelf(opt("--update")));
else if (opt("--remove")) result = makePlan(project.entries, project.base, { op: "remove", name: opt("--remove") });
else if (opt("--on") || opt("--off")) result = makePlan(project.entries, project.base, { op: "toggle", name: opt("--on") ?? opt("--off"), on: !!opt("--on") });
else if (opt("--order")) {
  const after = opt("--after");
  if (after === null) fail("--after <\u540D\u524D> \u304B --after -\uFF08\u4E00\u756A\u524D\uFF09\u3092\u6E21\u3059");
  result = makePlan(project.entries, project.base, { op: "order", name: opt("--order"), after: after === "-" ? null : after });
} else if (opt("--set")) {
  const name = opt("--set");
  const i = argv.indexOf("--set");
  const values = {};
  for (const a of argv.slice(i + 2)) {
    if (a.startsWith("--")) break;
    const k = a.indexOf("=");
    if (k <= 0) fail(`\u300C${a}\u300D\u306F <\u8A2D\u5B9A>=<\u5024> \u306E\u5F62\u3067\u306A\u3044`);
    values[a.slice(0, k)] = a.slice(k + 1);
  }
  if (!Object.keys(values).length) fail("<\u8A2D\u5B9A>=<\u5024> \u3092 1 \u3064\u4EE5\u4E0A\u6E21\u3059");
  result = makePlan(project.entries, project.base, { op: "set", name, values, defs: defsOf(project, name), tables: nameTables(dir) });
} else if (opt("--copy-from")) {
  const other = opt("--copy-from"), name = pos[1];
  if (!isMzProject(other)) fail(`${other} \u306F MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u3067\u306A\u3044`);
  if (!name) fail("\u5199\u3059\u30D7\u30E9\u30B0\u30A4\u30F3\u306E\u540D\u524D\u3092\u6E21\u3059");
  const theirs = parsePluginsJs(readFileSync3(join3(other, "js", "plugins.js"), "utf8")).find((e) => e.name === name);
  if (!theirs) fail(`${other} \u306B ${name} \u304C\u5165\u3063\u3066\u3044\u306A\u3044`);
  result = makePlan(project.entries, project.base, { op: "copy", name, params: theirs.parameters, defs: defsOf(project, name) });
} else if (opt("--undo")) {
  const id = opt("--undo");
  const b2 = listBackups(dir, backupDir).find((x) => x.id === id);
  if (!b2) fail(`\u5199\u3057 ${id} \u304C\u7121\u3044\uFF08--history \u3067\u4E00\u89A7\uFF09`);
  const changed2 = changedSince(dir, b2);
  if (changed2.length && !has("--force")) fail(`\u5F53\u3066\u305F\u5F8C\u306B\u5909\u308F\u3063\u305F: ${changed2.join("\u30FB")}\u3002\u623B\u3059\u3068\u6D88\u3048\u308B\u306E\u3067\u6B62\u3081\u305F\uFF08--force \u3067\u623B\u3059\uFF09`);
  const pluginsJsText = readFileSync3(join3(b2.path, "js", "plugins.js"), "utf8");
  const entries = parsePluginsJs(pluginsJsText);
  const files = Object.entries(b2.plan.had).filter(([, had]) => had).map(([n]) => {
    const from = join3(b2.path, "js", "plugins", `${n}.js`);
    return { to: `js/plugins/${n}.js`, from, sha256: sha256(readFileSync3(from)) };
  });
  const diff = [...diffEntries(project.entries, entries), ...files.filter((f) => project.base.files[f.to.slice(11, -3)] !== f.sha256).map((f) => ({ kind: "file", name: f.to.slice(11, -3), before: (project.base.files[f.to.slice(11, -3)] ?? "\u7121\u3057").slice(0, 8), after: f.sha256.slice(0, 8) }))];
  const notes = Object.entries(b2.plan.had).filter(([, had]) => !had).map(([n]) => `js/plugins/${n}.js \u306F\u524D\u306B\u7121\u304B\u3063\u305F\u7269\u3002\u6B8B\u3059\uFF08\u6D88\u3059\u306E\u306F\u4EBA\uFF09`);
  const plan2 = { id: sha256(JSON.stringify({ base: project.base, pluginsJsText, files })).slice(0, 12), op: "undo", name: b2.plan.name, base: project.base, entries, files, diff, notes, pluginsJsText };
  result = diff.length ? { ok: true, plan: plan2 } : { ok: false, why: "\u623B\u3057\u3066\u3082\u5909\u308F\u308B\u6240\u304C\u7121\u3044" };
  undoFrom = id;
} else fail("\u3059\u308B\u3053\u3068\u3092 1 \u3064\u6E21\u3059\uFF08--list\u30FB--add\u30FB--update\u30FB--remove\u30FB--set\u30FB--on\u30FB--off\u30FB--order\u30FB--copy-from\u30FB--undo\u30FB--history\uFF09");
var res = result;
if (!res.ok) fail(res.why);
var plan = res.plan;
if (has("--json")) console.log(JSON.stringify({ plan: { id: plan.id, op: plan.op, name: plan.name, diff: plan.diff, notes: plan.notes, lines: diffLines(plan.diff) } }));
console.log(`\u6848 ${plan.id}: ${plan.op} ${plan.name}`);
for (const l of diffLines(plan.diff)) console.log(l);
for (const n of plan.notes) console.log(`\u6CE8\u610F ${n}`);
if (has("--dry")) {
  console.log("\u66F8\u304B\u306A\u3044\uFF08--dry\uFF09");
  console.log("Result: PASS");
  process.exit(0);
}
var want = opt("--plan");
if (want && want !== plan.id) fail(`\u6848\u304C\u5909\u308F\u3063\u305F\uFF08\u898B\u305F\u6848 ${want}\u30FB\u4ECA\u306E\u6848 ${plan.id}\uFF09\u3002\u3082\u3046\u4E00\u5EA6\u898B\u3066\u304B\u3089\u66F8\u304F`);
var why = guardWrite(dir, has("--force"));
if (why) fail(why);
var changed = baseChanged(readProject(dir), plan);
if (changed) fail(`${changed}\u3002\u3082\u3046\u4E00\u5EA6\u898B\u3066\u304B\u3089\u66F8\u304F`);
var b = applyPlan(dir, plan, backupDir);
appendEvent(events, { type: "plugin", op: plan.op, mz: dir, name: plan.name, plan: plan.id, backup: b.id, diff: plan.diff, undo: undoFrom, force: has("--force") });
console.log(`\u66F8\u3044\u305F\u3002\u5199\u3057: ${b.id}\uFF08\u623B\u3059: --undo ${b.id}\uFF09`);
console.log("Result: PASS");
