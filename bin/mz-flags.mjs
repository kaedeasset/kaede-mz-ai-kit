import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/check/mz-flags.mts
import { mkdirSync as mkdirSync2, readFileSync as readFileSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join2 } from "node:path";

// packages/mz-ai-kit/common/core/MzStory.ts
var kStoryNote = "kaede:story";
var kLineChars = 26;
var kLineCharsFace = 20;

// packages/mz-ai-kit/common/core/MzFlags.ts
var sw = (id) => `s${id}`;
var self = (m, e, ch) => `self:${m}:${e}:${ch}`;
function pageNeeds(mapId, evId, pg) {
  const c = pg.conditions, n = [];
  if (c.switch1Valid) n.push(sw(c.switch1Id));
  if (c.switch2Valid) n.push(sw(c.switch2Id));
  if (c.variableValid) n.push(`v${c.variableId}`);
  if (c.selfSwitchValid) n.push(self(mapId, evId, c.selfSwitchCh ?? "A"));
  if (c.itemValid) n.push(`item:${c.itemId}`);
  if (c.actorValid) n.push(`actor:${c.actorId}`);
  return n;
}
function listSets(mapId, evId, list, commons, depth = 0) {
  const sets = [], review2 = [];
  const stack = [];
  for (const c of list) {
    while (stack.length && c.indent <= stack[stack.length - 1].indent && !(c.code === 411 && c.indent === stack[stack.length - 1].indent)) stack.pop();
    const a = c.parameters;
    if (c.code === 411 && stack.length && stack[stack.length - 1].indent === c.indent) {
      stack[stack.length - 1].need = null;
      continue;
    }
    const needs = stack.map((x) => x.need).filter((x) => !!x);
    if (c.code === 111) {
      const t = Number(a[0]);
      const need = t === 0 && a[2] === 0 ? sw(Number(a[1])) : t === 2 && a[2] === 0 ? self(mapId, evId, String(a[1])) : t === 8 ? `item:${a[1]}` : t === 4 ? `actor:${a[1]}` : null;
      if (t === 1) review2.push(`\u5909\u6570 ${a[1]} \u306E\u5927\u5C0F\u3067\u5206\u304B\u308C\u308B`);
      stack.push({ indent: c.indent, need });
      continue;
    }
    const put = (key) => sets.push({ key, needs });
    if (c.code === 121) {
      for (let s = Number(a[0]); s <= Number(a[1]); ++s) if (a[2] === 0) put(sw(s));
      else review2.push(`\u30B9\u30A4\u30C3\u30C1 ${s} \u3092 OFF \u306B\u3059\u308B`);
    }
    if (c.code === 122) for (let v = Number(a[0]); v <= Number(a[1]); ++v) put(`v${v}`);
    if (c.code === 123) {
      if (a[1] === 0) put(self(mapId, evId, String(a[0])));
      else review2.push(`\u30BB\u30EB\u30D5\u30B9\u30A4\u30C3\u30C1 ${a[0]} \u3092 OFF \u306B\u3059\u308B`);
    }
    if (c.code === 126) {
      if (a[1] === 0) put(`item:${a[0]}`);
      else review2.push(`\u30A2\u30A4\u30C6\u30E0 ${a[0]} \u3092\u6E1B\u3089\u3059`);
    }
    if (c.code === 129 && a[1] === 0) put(`actor:${a[0]}`);
    if (c.code === 302 || c.code === 605) {
      if (a[0] === 0) put(`item:${a[1]}`);
    }
    if (c.code === 117 && depth < 5) {
      const ce = commons[Number(a[0])];
      if (ce) {
        const r2 = listSets(mapId, evId, ce.list, commons, depth + 1);
        for (const s of r2.sets) sets.push({ key: s.key, needs: [...needs, ...s.needs] });
        review2.push(...r2.review);
      }
    }
  }
  return { sets, review: review2 };
}
function analyzeFlags(p, goalName) {
  const label = (k) => {
    if (k.startsWith("self:")) {
      const [, m, e, ch] = k.split(":");
      return `\u30BB\u30EB\u30D5\u30B9\u30A4\u30C3\u30C1 ${ch}\uFF08Map${m.padStart(3, "0")} \u306E\u30A4\u30D9\u30F3\u30C8 ${e}\uFF09`;
    }
    if (k.startsWith("s")) return `\u30B9\u30A4\u30C3\u30C1 ${k.slice(1)}${p.switchNames[Number(k.slice(1))] ? `\u300C${p.switchNames[Number(k.slice(1))]}\u300D` : ""}`;
    if (k.startsWith("v")) return `\u5909\u6570 ${k.slice(1)}${p.variableNames[Number(k.slice(1))] ? `\u300C${p.variableNames[Number(k.slice(1))]}\u300D` : ""}`;
    if (k.startsWith("item:")) return `\u30A2\u30A4\u30C6\u30E0 ${k.slice(5)}`;
    return `\u4EF2\u9593 ${k.slice(6)}`;
  };
  const pages = [], review2 = [];
  for (const m of p.maps.values())
    for (const e of m.events) {
      if (!e) continue;
      const reached = p.reachedEventIds.has(`${m.id}:${e.id}`);
      e.pages.forEach((pg, i) => {
        const where = `Map${String(m.id).padStart(3, "0")}\uFF08${m.name}\uFF09\u306E ${e.name} \u306E ${i + 1} \u30DA\u30FC\u30B8`;
        const r2 = listSets(m.id, e.id, pg.list, p.commonEvents);
        for (const msg of new Set(r2.review)) review2.push({ where, message: msg });
        if (pg.conditions.variableValid) review2.push({ where, message: `\u5909\u6570 ${pg.conditions.variableId} \u304C ${pg.conditions.variableValue} \u4EE5\u4E0A\u306E\u3068\u304D\u958B\u304F\uFF08\u5024\u306F\u89E3\u304B\u306A\u3044\uFF09` });
        pages.push({ where, mapId: m.id, evId: e.id, evName: e.name, story: e.note === kStoryNote, needs: pageNeeds(m.id, e.id, pg), sets: r2.sets, reached, open: null });
      });
    }
  const have = /* @__PURE__ */ new Map();
  for (const a of p.partyMembers) have.set(`actor:${a}`, 0);
  for (let round = 1; ; ++round) {
    let changed = false;
    for (const pg of pages) {
      if (pg.open !== null || !pg.reached || !pg.needs.every((k) => have.has(k))) continue;
      pg.open = round;
      changed = true;
    }
    for (const pg of pages) if (pg.open !== null) {
      for (const s of pg.sets) if (!have.has(s.key) && s.needs.every((k) => have.has(k))) {
        have.set(s.key, round);
        changed = true;
      }
    }
    if (!changed || round > 1e3) break;
  }
  const flags = /* @__PURE__ */ new Map();
  const info = (k) => {
    let f = flags.get(k);
    if (!f) {
      f = { key: k, label: label(k), setBy: [], readBy: [], round: have.get(k) ?? null };
      flags.set(k, f);
    }
    return f;
  };
  for (const pg of pages) {
    for (const k of pg.needs) info(k).readBy.push(pg.where);
    for (const s of pg.sets) {
      const f = info(s.key);
      if (!f.setBy.includes(pg.where)) f.setBy.push(pg.where);
    }
  }
  for (const a of p.partyMembers) info(`actor:${a}`).setBy.push("\u521D\u3081\u306E\u4EF2\u9593");
  for (const pg of pages) if (!pg.reached && pg.sets.length) review2.push({ where: pg.where, message: "\u59CB\u307E\u308A\u304B\u3089\u5C4A\u304B\u306A\u3044\u30A4\u30D9\u30F3\u30C8\u306E\u4E2D\u3067\u65D7\u3092\u7ACB\u3066\u3066\u3044\u308B" });
  const pageInfo = pages.map((pg) => ({ where: pg.where, story: pg.story, open: pg.open, missing: pg.needs.filter((k) => !have.has(k)).map(label) }));
  let goal2 = null;
  if (goalName) {
    const gs = pages.filter((pg) => pg.evName === goalName);
    const best = gs[gs.length - 1];
    goal2 = { name: goalName, open: best?.open ?? null, missing: best ? best.needs.filter((k) => !have.has(k)).map(label) : ["\u305D\u306E\u30A4\u30D9\u30F3\u30C8\u304C\u7121\u3044"] };
  }
  return { flags: [...flags.values()].sort((a, b) => a.key.localeCompare(b.key, "en", { numeric: true })), pages: pageInfo, review: review2, goal: goal2 };
}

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
  const errors2 = [], warnings = [];
  const mapName = (id) => `Map${String(id).padStart(3, "0")}\uFF08${p.maps.get(id)?.name ?? "?"}\uFF09`;
  const flagsOf = (m) => p.flags.get(m.tilesetId) ?? [];
  const switchOn = /* @__PURE__ */ new Set(), switchUsed = /* @__PURE__ */ new Map();
  const transfers = [];
  const needFile = (kind, name, where) => {
    if (name && !p.files.has(`${kind}/${name}`)) errors2.push({ rule: "L-FILE", message: `${kind}/${name} \u304C\u7121\u3044`, where });
  };
  let storyEvents = 0;
  for (const m of p.maps.values()) {
    const seen = /* @__PURE__ */ new Map();
    for (const e of m.events) {
      if (!e) continue;
      const where = `${mapName(m.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09`;
      if (e.note === kStoryNote) storyEvents++;
      if (e.x < 0 || e.y < 0 || e.x >= m.width || e.y >= m.height) errors2.push({ rule: "L-POS", message: "\u30DE\u30C3\u30D7\u306E\u5916\u306B\u3042\u308B", where });
      const k = e.y * m.width + e.x;
      if (seen.has(k)) errors2.push({ rule: "L-POS", message: `${seen.get(k)} \u3068\u540C\u3058\u30DE\u30B9\u306B\u3042\u308B`, where });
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
          if (c.code === 301 && a[0] === 0 && !p.troops.has(Number(a[1]))) errors2.push({ rule: "L-DB", message: `\u6575\u306E\u7FA4\u308C ${a[1]} \u304C\u7121\u3044`, where });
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
      errors2.push({ rule: "L-TRANSFER", message: `\u884C\u304D\u5148\u306E\u30DE\u30C3\u30D7 ${t.map} \u304C\u7121\u3044`, where: t.from });
      continue;
    }
    if (t.x < 0 || t.y < 0 || t.x >= m.width || t.y >= m.height) errors2.push({ rule: "L-TRANSFER", message: `\u884C\u304D\u5148 (${t.x}, ${t.y}) \u304C ${mapName(m.id)} \u306E\u5916`, where: t.from });
    else if (!mzStandable(m, flagsOf(m), t.x, t.y)) errors2.push({ rule: "L-TRANSFER", message: `\u884C\u304D\u5148 (${t.x}, ${t.y}) \u306F\u901A\u308C\u306A\u3044\u30DE\u30B9\uFF08\u58C1\u30FB\u6C34\u306A\u3069\uFF09`, where: t.from });
  }
  for (const m of p.maps.values()) {
    const N = m.width * m.height, regions = /* @__PURE__ */ new Set();
    for (let i = 0; i < N; ++i) regions.add(m.data[5 * N + i] ?? 0);
    for (const enc of m.encounterList ?? []) {
      if (!p.troops.has(enc.troopId)) errors2.push({ rule: "L-DB", message: `\u30A8\u30F3\u30AB\u30A6\u30F3\u30C8\u306E\u6575\u306E\u7FA4\u308C ${enc.troopId} \u304C\u7121\u3044`, where: mapName(m.id) });
      const missing = enc.regionSet.filter((r2) => !regions.has(r2));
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
  if (!sm) errors2.push({ rule: "L-START", message: `\u59CB\u307E\u308A\u306E\u30DE\u30C3\u30D7 ${p.start.mapId} \u304C\u7121\u3044`, where: "System.json" });
  else if (!mzStandable(sm, flagsOf(sm), p.start.x, p.start.y)) errors2.push({ rule: "L-START", message: `\u59CB\u307E\u308A\u306E\u5834\u6240 (${p.start.x}, ${p.start.y}) \u306F\u901A\u308C\u306A\u3044\u30DE\u30B9`, where: "System.json" });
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
      else errors2.push({ rule: "L-REACH", message: "\u59CB\u307E\u308A\u306E\u5834\u6240\u304B\u3089\u6B69\u3044\u3066\u5C4A\u304B\u306A\u3044\uFF08\u58C1\u306B\u56F2\u307E\u308C\u3066\u3044\u308B\u30FB\u5834\u6240\u79FB\u52D5\u304C\u3064\u306A\u304C\u3063\u3066\u3044\u306A\u3044\uFF09", where: `${mapName(m.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09` });
    }
  return { errors: errors2, warnings, reached, storyEvents, reachedEvents, reachedEventIds: reachedEv };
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
  const sys2 = readData(dir2, "System");
  const troops = new Set(readData(dir2, "Troops").filter((t) => t && t.members?.length).map((t) => t.id));
  return { maps, flags, start: { mapId: sys2.startMapId, x: sys2.startX, y: sys2.startY }, troops, files: fileSet(dir2) };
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

// packages/mz-ai-kit/check/mz-flags.mts
var { pos, opt } = parseArgs(process.argv.slice(2));
var [dir, storyPath] = pos;
if (!dir || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-flags.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> [story.json] [--goal <\u30A4\u30D9\u30F3\u30C8\u306E\u540D\u524D>] [--out <\u6240>]");
  console.log("Result: FAIL");
  process.exit(1);
}
var proj = readLintProject(dir);
var lint = lintMzProject(proj);
var sys = readData(dir, "System");
var goal = opt("--goal");
if (!goal && storyPath) {
  const talks = (JSON.parse(readFileSync2(storyPath, "utf8")).playtest ?? []).filter((s) => s.talk);
  goal = talks.length ? talks[talks.length - 1].talk : null;
}
var r = analyzeFlags({
  maps: proj.maps,
  reachedEventIds: lint.reachedEventIds,
  commonEvents: readData(dir, "CommonEvents"),
  partyMembers: sys.partyMembers ?? [],
  switchNames: sys.switches ?? [],
  variableNames: sys.variables ?? []
}, goal ?? void 0);
var errors = 0;
for (const f of r.flags) {
  if (f.readBy.length && f.round === null) console.log(`${f.setBy.length ? "\u8AA4\u308A" : "\u6CE8\u610F"} F-NEVER ${f.label}: ${f.readBy.length} \u304B\u6240\u3067\u898B\u3066\u3044\u308B\u304C\u3001\u59CB\u307E\u308A\u304B\u3089\u7ACB\u305F\u306A\u3044${f.setBy.length ? `\uFF08\u7ACB\u3066\u308B\u6240 ${f.setBy[0]} \u304C\u958B\u304B\u306A\u3044\uFF09` : "\uFF08\u3069\u3053\u3067\u3082\u7ACB\u3066\u3066\u3044\u306A\u3044\uFF09"}`);
  if (f.readBy.length && f.round === null && f.setBy.length) ++errors;
}
for (const pg of r.pages) if (pg.open === null && pg.missing.length) {
  console.log(`${pg.story ? "\u8AA4\u308A" : "\u6CE8\u610F"} F-DEAD ${pg.where}: \u958B\u304B\u306A\u3044\uFF08\u8DB3\u308A\u306A\u3044\u65D7: ${pg.missing.join("\u30FB")}\uFF09`);
  if (pg.story) ++errors;
}
var review = /* @__PURE__ */ new Map();
for (const x of r.review) review.set(x.message, [...review.get(x.message) ?? [], x.where]);
for (const [msg, wheres] of review) console.log(`\u4EBA\u304C\u898B\u308B ${msg}: ${wheres.length} \u304B\u6240\uFF08${wheres.slice(0, 2).join("\u30FB")}${wheres.length > 2 ? " \u307B\u304B" : ""}\uFF09`);
if (r.goal) {
  console.log(r.goal.open !== null ? `\u76EE\u5F53\u3066\u300C${r.goal.name}\u300D: ${r.goal.open} \u5468\u76EE\u306B\u958B\u304F` : `\u8AA4\u308A F-GOAL \u76EE\u5F53\u3066\u300C${r.goal.name}\u300D\u304C\u958B\u304B\u306A\u3044\uFF08${r.goal.missing.join("\u30FB")}\uFF09`);
  if (r.goal.open === null) ++errors;
}
var opened = r.pages.filter((p) => p.open !== null).length;
console.log(`\u65D7 ${r.flags.length}\u30FB\u30DA\u30FC\u30B8 ${r.pages.length}\uFF08\u958B\u304F ${opened}\uFF09\u30FB\u4EBA\u304C\u898B\u308B ${r.review.length}`);
var out = opt("--out");
if (out) {
  mkdirSync2(out, { recursive: true });
  writeFileSync2(join2(out, "flags.json"), JSON.stringify(r, null, 2));
  console.log(`\u66F8\u3044\u305F: ${join2(out, "flags.json")}`);
}
console.log(errors ? `Result: FAIL\uFF08\u8AA4\u308A ${errors}\uFF09` : "Result: PASS");
process.exit(errors ? 1 : 0);
