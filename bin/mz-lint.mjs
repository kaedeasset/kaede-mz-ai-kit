import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/common/core/MzStory.ts
var kStoryNote = "kaede:story";
var kLineChars = 26;
var kLineCharsFace = 20;

// packages/mz-ai-kit/common/core/MzLint.ts
var kDirs = [2, 4, 6, 8];
var dx = (d) => d === 6 ? 1 : d === 4 ? -1 : 0;
var dy = (d) => d === 2 ? 1 : d === 8 ? -1 : 0;
var rev = (d) => 10 - d;
function mzPassable(m, flags, x, y, d) {
  if (x < 0 || y < 0 || x >= m.width || y >= m.height) return false;
  const bit = 1 << d / 2 - 1 & 15, N = m.width * m.height, i = y * m.width + x;
  for (let z = 3; z >= 0; --z) {
    const f = flags[m.data[z * N + i] ?? 0] ?? 0;
    if (f & 16) continue;
    if ((f & bit) === 0) return true;
    if ((f & bit) === bit) return false;
  }
  return false;
}
function mzCanMove(m, flags, x, y, d, blocked) {
  const x2 = x + dx(d), y2 = y + dy(d);
  if (x2 < 0 || y2 < 0 || x2 >= m.width || y2 >= m.height) return false;
  if (blocked?.has(y2 * m.width + x2)) return false;
  return mzPassable(m, flags, x, y, d) && mzPassable(m, flags, x2, y2, rev(d));
}
function mzStandable(m, flags, x, y) {
  return kDirs.some((d) => mzPassable(m, flags, x, y, d));
}
var isBlocking = (p) => !p.through && p.priorityType === 1;
var startsBy = (p) => p.trigger;
function blockedCells(m) {
  const s = /* @__PURE__ */ new Set();
  for (const e of m.events) if (e && e.pages.some(isBlocking)) s.add(e.y * m.width + e.x);
  return s;
}
function lintMzProject(p) {
  const errors = [], warnings = [];
  const mapName = (id) => `Map${String(id).padStart(3, "0")}\uFF08${p.maps.get(id)?.name ?? "?"}\uFF09`;
  const flagsOf = (m) => p.flags.get(m.tilesetId) ?? [];
  const switchOn = /* @__PURE__ */ new Set(), switchUsed = /* @__PURE__ */ new Map();
  const transfers = [];
  const needFile = (kind, name, where) => {
    if (name && !p.files.has(`${kind}/${name}`)) errors.push({ rule: "L-FILE", message: `${kind}/${name} \u304C\u7121\u3044`, where });
  };
  let storyEvents = 0;
  for (const m of p.maps.values()) {
    const seen = /* @__PURE__ */ new Map();
    for (const e of m.events) {
      if (!e) continue;
      const where = `${mapName(m.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09`;
      if (e.note === kStoryNote) storyEvents++;
      if (e.x < 0 || e.y < 0 || e.x >= m.width || e.y >= m.height) errors.push({ rule: "L-POS", message: "\u30DE\u30C3\u30D7\u306E\u5916\u306B\u3042\u308B", where });
      const k = e.y * m.width + e.x;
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
    const m = p.maps.get(t.map);
    if (!m) {
      errors.push({ rule: "L-TRANSFER", message: `\u884C\u304D\u5148\u306E\u30DE\u30C3\u30D7 ${t.map} \u304C\u7121\u3044`, where: t.from });
      continue;
    }
    if (t.x < 0 || t.y < 0 || t.x >= m.width || t.y >= m.height) errors.push({ rule: "L-TRANSFER", message: `\u884C\u304D\u5148 (${t.x}, ${t.y}) \u304C ${mapName(m.id)} \u306E\u5916`, where: t.from });
    else if (!mzStandable(m, flagsOf(m), t.x, t.y)) errors.push({ rule: "L-TRANSFER", message: `\u884C\u304D\u5148 (${t.x}, ${t.y}) \u306F\u901A\u308C\u306A\u3044\u30DE\u30B9\uFF08\u58C1\u30FB\u6C34\u306A\u3069\uFF09`, where: t.from });
  }
  for (const m of p.maps.values()) {
    const N = m.width * m.height, regions = /* @__PURE__ */ new Set();
    for (let i = 0; i < N; ++i) regions.add(m.data[5 * N + i] ?? 0);
    for (const enc of m.encounterList ?? []) {
      if (!p.troops.has(enc.troopId)) errors.push({ rule: "L-DB", message: `\u30A8\u30F3\u30AB\u30A6\u30F3\u30C8\u306E\u6575\u306E\u7FA4\u308C ${enc.troopId} \u304C\u7121\u3044`, where: mapName(m.id) });
      const missing = enc.regionSet.filter((r) => !regions.has(r));
      if (enc.regionSet.length && missing.length === enc.regionSet.length) warnings.push({ rule: "L-ENC", message: `\u7FA4\u308C ${enc.troopId} \u306F\u30EA\u30FC\u30B8\u30E7\u30F3 ${missing.join("\u30FB")} \u306B\u51FA\u308B\u304C\u3001\u30DE\u30C3\u30D7\u306B\u305D\u306E\u30EA\u30FC\u30B8\u30E7\u30F3\u304C\u5857\u3089\u308C\u3066\u3044\u306A\u3044\uFF08\u51FA\u306A\u3044\uFF09`, where: mapName(m.id) });
    }
  }
  const links = /* @__PURE__ */ new Set();
  for (const m of p.maps.values()) for (const e of m.events) if (e) {
    for (const pg of e.pages) for (const c of pg.list)
      if (c.code === 201 && c.parameters[0] === 0) links.add(`${m.id}>${c.parameters[1]}`);
  }
  for (const l of links) {
    const [a, b] = l.split(">");
    if (a !== b && !links.has(`${b}>${a}`) && p.maps.has(Number(b))) warnings.push({ rule: "L-PAIR", message: `${mapName(Number(b))} \u3078\u884C\u3051\u308B\u304C\u3001\u305D\u3053\u304B\u3089\u623B\u308B\u5834\u6240\u79FB\u52D5\u304C\u7121\u3044\uFF08\u4E00\u65B9\u901A\u884C\u306A\u3089\u3001\u305D\u308C\u3067\u3088\u3044\u304B\u4EBA\u304C\u898B\u308B\uFF09`, where: mapName(Number(a)) });
  }
  const reached = /* @__PURE__ */ new Map();
  const reachedEv = /* @__PURE__ */ new Set();
  const sm = p.maps.get(p.start.mapId);
  if (!sm) errors.push({ rule: "L-START", message: `\u59CB\u307E\u308A\u306E\u30DE\u30C3\u30D7 ${p.start.mapId} \u304C\u7121\u3044`, where: "System.json" });
  else if (!mzStandable(sm, flagsOf(sm), p.start.x, p.start.y)) errors.push({ rule: "L-START", message: `\u59CB\u307E\u308A\u306E\u5834\u6240 (${p.start.x}, ${p.start.y}) \u306F\u901A\u308C\u306A\u3044\u30DE\u30B9`, where: "System.json" });
  const queue = sm ? [[sm.id, p.start.x, p.start.y]] : [];
  const blockedOf = /* @__PURE__ */ new Map();
  while (queue.length) {
    const [mid, x, y] = queue.shift();
    const m = p.maps.get(mid);
    if (!m) continue;
    const seen = reached.get(mid) ?? /* @__PURE__ */ new Set();
    reached.set(mid, seen);
    if (seen.has(y * m.width + x)) continue;
    seen.add(y * m.width + x);
    const blocked = blockedOf.get(mid) ?? blockedCells(m);
    blockedOf.set(mid, blocked);
    const flags = flagsOf(m);
    for (const e of m.events) {
      if (!e) continue;
      const here = e.x === x && e.y === y;
      const front = kDirs.some((d) => e.x === x + dx(d) && e.y === y + dy(d));
      if (!here && !front) continue;
      const ok = e.pages.some((pg) => startsBy(pg) <= 2 && (here ? pg.priorityType !== 1 : pg.priorityType === 1));
      if (!ok && !e.pages.some((pg) => startsBy(pg) >= 3)) continue;
      reachedEv.add(`${mid}:${e.id}`);
      for (const pg of e.pages) for (const c of pg.list) if (c.code === 201 && c.parameters[0] === 0) queue.push([Number(c.parameters[1]), Number(c.parameters[2]), Number(c.parameters[3])]);
    }
    for (const e of m.events) if (e && e.pages.some((pg) => startsBy(pg) >= 3) && !reachedEv.has(`${mid}:${e.id}`)) {
      reachedEv.add(`${mid}:${e.id}`);
      for (const pg of e.pages) for (const c of pg.list) if (c.code === 201 && c.parameters[0] === 0) queue.push([Number(c.parameters[1]), Number(c.parameters[2]), Number(c.parameters[3])]);
    }
    for (const d of kDirs) if (mzCanMove(m, flags, x, y, d, blocked)) queue.push([mid, x + dx(d), y + dy(d)]);
  }
  let reachedEvents = 0;
  for (const m of p.maps.values())
    for (const e of m.events) {
      if (!e) continue;
      if (e.note !== kStoryNote) {
        const has = e.pages.some((pg) => pg.list.some((c) => c.code !== 0) || pg.image.characterName);
        if (has && !reachedEv.has(`${m.id}:${e.id}`) && reached.has(m.id)) warnings.push({ rule: "L-REACH", message: "\u59CB\u307E\u308A\u306E\u5834\u6240\u304B\u3089\u6B69\u3044\u3066\u5C4A\u304B\u306A\u3044\uFF08\u4EBA\u304C\u7F6E\u3044\u305F\u30A4\u30D9\u30F3\u30C8\uFF09", where: `${mapName(m.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09` });
        continue;
      }
      if (reachedEv.has(`${m.id}:${e.id}`)) reachedEvents++;
      else errors.push({ rule: "L-REACH", message: "\u59CB\u307E\u308A\u306E\u5834\u6240\u304B\u3089\u6B69\u3044\u3066\u5C4A\u304B\u306A\u3044\uFF08\u58C1\u306B\u56F2\u307E\u308C\u3066\u3044\u308B\u30FB\u5834\u6240\u79FB\u52D5\u304C\u3064\u306A\u304C\u3063\u3066\u3044\u306A\u3044\uFF09", where: `${mapName(m.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09` });
    }
  return { errors, warnings, reached, storyEvents, reachedEvents, reachedEventIds: reachedEv };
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
    const m = readData(dir2, mapFile(i.id));
    maps.set(i.id, { id: i.id, name: i.name, width: m.width, height: m.height, data: m.data, tilesetId: m.tilesetId, events: m.events ?? [], encounterList: m.encounterList ?? [] });
  }
  const flags = /* @__PURE__ */ new Map();
  readData(dir2, "Tilesets").forEach((t) => {
    if (t) flags.set(t.id, t.flags);
  });
  const sys = readData(dir2, "System");
  const troops = new Set(readData(dir2, "Troops").filter((t) => t && t.members?.length).map((t) => t.id));
  return { maps, flags, start: { mapId: sys.startMapId, x: sys.startX, y: sys.startY }, troops, files: fileSet(dir2) };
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

// packages/mz-ai-kit/check/mz-lint.mts
var { pos } = parseArgs(process.argv.slice(2));
var [dir] = pos;
if (!dir || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-lint.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8>");
  console.log("Result: FAIL");
  process.exit(1);
}
var lint = lintMzProject(readLintProject(dir));
for (const e of lint.errors) console.log(`\u8AA4\u308A ${e.rule} ${e.where}: ${e.message}`);
for (const w of lint.warnings) console.log(`\u6CE8\u610F ${w.rule} ${w.where}: ${w.message}`);
console.log(`\u7269\u8A9E\u306E\u30A4\u30D9\u30F3\u30C8 ${lint.storyEvents} \u306E\u3046\u3061\u3001\u59CB\u307E\u308A\u304B\u3089\u5C4A\u304F ${lint.reachedEvents}`);
console.log(lint.errors.length === 0 ? "Result: PASS" : `Result: FAIL\uFF08\u8AA4\u308A ${lint.errors.length}\uFF09`);
process.exit(lint.errors.length === 0 ? 0 : 1);
