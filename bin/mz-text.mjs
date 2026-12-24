import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/check/mz-text.mts
import { existsSync as existsSync2, mkdirSync as mkdirSync2, readFileSync as readFileSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join2 } from "node:path";

// packages/mz-ai-kit/common/core/MzStory.ts
var kLineChars = 26;
var kLineCharsFace = 20;

// packages/mz-ai-kit/common/core/MzText.ts
function textWidth(t) {
  const s = t.replace(/\\[A-Za-z]+\[[^\]]*\]/g, "").replace(/\\[{}$.|!><^]/g, "");
  let w = 0;
  for (const ch of s) w += /[ -~｡-ﾟ]/.test(ch) ? 0.5 : 1;
  return w;
}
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
function extractTexts(d) {
  const out2 = [];
  for (const [id, m] of d.maps) for (const e of m.events) if (e) e.pages.forEach((pg, p) => fromList(out2, `map${id}:${e.id}:${p}`, `${m.name} \u306E ${e.name}`, pg.list ?? []));
  for (const ce of d.commonEvents) if (ce) fromList(out2, `common${ce.id}`, `\u30B3\u30E2\u30F3\u30A4\u30D9\u30F3\u30C8 ${ce.name}`, ce.list ?? []);
  for (const t of d.troops) if (t) (t.pages ?? []).forEach((pg, p) => fromList(out2, `troop${t.id}:${p}`, `\u6575\u306E\u7FA4\u308C ${t.name}`, pg.list ?? []));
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
  for (const [file, fs] of Object.entries(fields)) for (const x of d.db[file] ?? []) if (x?.name && !/^-+/.test(x.name)) for (const f of fs) {
    if (!x[f]) continue;
    for (const [n, line] of String(x[f]).split("\n").entries()) out2.push({ id: `${file}:${x.id}:${f}${n ? `:${n}` : ""}`, where: `${file} ${x.id}\uFF08${x.name}\uFF09`, kind: `db-${f}`, speaker: "", text: line, limit: null });
  }
  if (d.system?.gameTitle) out2.push({ id: "System:gameTitle", where: "System", kind: "title", speaker: "", text: d.system.gameTitle, limit: null });
  const terms = d.system?.terms ?? {};
  for (const k of ["basic", "commands", "params"]) (terms[k] ?? []).forEach((t, i) => {
    if (t) out2.push({ id: `System:${k}:${i}`, where: "System \u306E\u7528\u8A9E", kind: "term", speaker: "", text: t, limit: null });
  });
  for (const [k, t] of Object.entries(terms.messages ?? {})) if (t) out2.push({ id: `System:messages:${k}`, where: "System \u306E\u7528\u8A9E", kind: "term", speaker: "", text: String(t), limit: null });
  return out2;
}
function checkTexts(entries2, g = {}) {
  const issues2 = [];
  const push = (rule, e, message) => issues2.push({ rule, id: e.id, where: e.where, message });
  const count = (re) => entries2.filter((e) => re.test(e.text)).length;
  const pairs = [["\u300C!\u300D\u3068\u300C\uFF01\u300D", /[^\\]!|^!/, /！/], ["\u300C?\u300D\u3068\u300C\uFF1F\u300D", /\?/, /？/], ["\u300C...\u300D\u30FB\u300C\u30FB\u30FB\u30FB\u300D\u3068\u300C\u2026\u2026\u300D", /\.\.\.|・・・/, /…/]];
  const minority = pairs.map(([name, a, b]) => {
    const na = count(a), nb = count(b);
    return na && nb ? { name, re: na < nb ? a : b } : null;
  }).filter((x) => !!x);
  for (const e of entries2) {
    if (e.limit !== null && textWidth(e.text) > e.limit) push("T-WIDTH", e, `${e.limit} \u5B57\u3092\u8D85\u3048\u3066\u7A93\u304B\u3089\u306F\u307F\u51FA\u3059\uFF08${textWidth(e.text)} \u5B57\uFF09: ${e.text}`);
    if (/ {2,}|　{2,}|\s$/.test(e.text) && e.kind === "message") push("T-SPACE", e, `\u7A7A\u767D\u304C\u7D9A\u304F\u30FB\u884C\u306E\u7D42\u308F\u308A\u306B\u7A7A\u767D: \u300C${e.text}\u300D`);
    for (const m of minority) if (m.re.test(e.text)) push("T-MIX", e, `${m.name}\u304C\u6DF7\u3056\u3063\u3066\u3044\u308B\uFF08\u5C11\u306A\u3044\u65B9\uFF09: ${e.text}`);
    for (const t of g.terms ?? []) for (const v of t.variants) if (v && e.text.includes(v)) push("T-TERM", e, `\u300C${v}\u300D\u306F\u7528\u8A9E\u96C6\u3067\u306F\u300C${t.word}\u300D: ${e.text}`);
    for (const r of g.rules ?? []) if (new RegExp(r.pattern).test(e.text)) push("T-RULE", e, `${r.message}: ${e.text}`);
  }
  return issues2;
}
function checkTranslation(entries2, table) {
  let missing = 0;
  const changed = [], width = [];
  for (const e of entries2) {
    const t = table[e.id];
    if (!t?.dst) {
      ++missing;
      continue;
    }
    if (t.src !== e.text) changed.push({ rule: "T-SRC", id: e.id, where: e.where, message: `\u5143\u306E\u6587\u304C\u5909\u308F\u3063\u305F: \u300C${t.src}\u300D\u2192\u300C${e.text}\u300D` });
    if (e.limit !== null && textWidth(t.dst) > e.limit) width.push({ rule: "T-WIDTH", id: e.id, where: e.where, message: `\u8A33\u304C\u7A93\u304B\u3089\u306F\u307F\u51FA\u3059\uFF08${textWidth(t.dst)} \u5B57 > ${e.limit}\uFF09: ${t.dst}` });
  }
  return { missing, changed, width };
}

// packages/mz-ai-kit/common/mz-project.mts
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";

// packages/pixel/src/png.ts
var kSignature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
var latin1 = new TextDecoder("latin1");

// packages/mz-ai-kit/common/mz-project.mts
var isMzProject = (dir2) => existsSync(join(dir2, "data", "System.json")) && existsSync(join(dir2, "js", "rmmz_core.js"));
var readData = (dir2, name) => JSON.parse(readFileSync(join(dir2, "data", `${name}.json`), "utf8"));
var mapFile = (id) => `Map${String(id).padStart(3, "0")}`;
var writeOut = (file, data) => {
  mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(file, data);
};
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

// packages/mz-ai-kit/check/mz-text.mts
var { pos, opt } = parseArgs(process.argv.slice(2));
var [dir] = pos;
if (!dir || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-text.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> [--glossary <glossary.json>] [--out <\u6240>] [--template <\u8A00\u8449> --to <file>] [--translation <file>]");
  console.log("Result: FAIL");
  process.exit(1);
}
var maps = /* @__PURE__ */ new Map();
for (const i of readData(dir, "MapInfos")) if (i && existsSync2(join2(dir, "data", `${mapFile(i.id)}.json`))) maps.set(i.id, { name: i.name, events: readData(dir, mapFile(i.id)).events ?? [] });
var db = Object.fromEntries(["Actors", "Classes", "Skills", "Items", "Weapons", "Armors", "Enemies", "States", "Troops"].map((f) => [f, readData(dir, f)]));
var entries = extractTexts({ maps, commonEvents: readData(dir, "CommonEvents"), troops: db.Troops, db, system: readData(dir, "System") });
var glossaryPath = opt("--glossary");
var glossary = glossaryPath ? JSON.parse(readFileSync2(glossaryPath, "utf8")) : {};
var issues = checkTexts(entries, glossary);
var isError = (r) => r === "T-WIDTH" || r === "T-TERM";
for (const i of issues) console.log(`${isError(i.rule) ? "\u8AA4\u308A" : "\u6CE8\u610F"} ${i.rule} ${i.where}: ${i.message}`);
var errors = issues.filter((i) => isError(i.rule)).length;
var kinds = /* @__PURE__ */ new Map();
for (const e of entries) kinds.set(e.kind, (kinds.get(e.kind) ?? 0) + 1);
console.log(`\u6587 ${entries.length}\uFF08${[...kinds].map(([k, n]) => `${k} ${n}`).join("\u30FB")}\uFF09\u30FB\u5B57 ${entries.reduce((s, e) => s + [...e.text].length, 0)}`);
var out = opt("--out");
if (out) {
  mkdirSync2(out, { recursive: true });
  const q = (s) => `"${s.replace(/"/g, '""')}"`;
  writeFileSync2(join2(out, "text-table.csv"), "\uFEFFid,where,kind,speaker,text\n" + entries.map((e) => [e.id, q(e.where), e.kind, q(e.speaker), q(e.text)].join(",")).join("\n") + "\n");
  writeFileSync2(join2(out, "text-table.json"), JSON.stringify({ entries, issues }, null, 2));
  console.log(`\u66F8\u3044\u305F: ${join2(out, "text-table.csv")}`);
}
var lang = opt("--template");
var to = opt("--to");
if (lang && to) {
  const old = existsSync2(to) ? JSON.parse(readFileSync2(to, "utf8")).texts ?? {} : {};
  const texts = Object.fromEntries(entries.map((e) => [e.id, { src: e.text, dst: old[e.id]?.src === e.text ? old[e.id].dst : old[e.id]?.dst ?? "" }]));
  writeOut(to, JSON.stringify({ lang, texts }, null, 2));
  console.log(`\u7FFB\u8A33\u306E\u8868: ${to}\uFF08${entries.length} \u884C\u30FB\u8A33\u3042\u308A ${Object.values(texts).filter((t) => t.dst).length}\uFF09`);
}
var tr = opt("--translation");
if (tr) {
  const r = checkTranslation(entries, JSON.parse(readFileSync2(tr, "utf8")).texts ?? {});
  for (const i of [...r.changed, ...r.width]) console.log(`\u8AA4\u308A ${i.rule} ${i.where}: ${i.message}`);
  console.log(`\u8A33\u306E\u7121\u3044\u6587: ${r.missing}/${entries.length}`);
  errors += r.changed.length + r.width.length + r.missing;
}
console.log(errors ? `Result: FAIL\uFF08\u8AA4\u308A ${errors}\uFF09` : "Result: PASS");
process.exit(errors ? 1 : 0);
