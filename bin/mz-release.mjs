import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/release/mz-release.mts
import { existsSync as existsSync2, readdirSync as readdirSync2, readFileSync as readFileSync2, statSync } from "node:fs";
import { join as join2, relative as relative2 } from "node:path";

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
  const sets = [], review = [];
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
      if (t === 1) review.push(`\u5909\u6570 ${a[1]} \u306E\u5927\u5C0F\u3067\u5206\u304B\u308C\u308B`);
      stack.push({ indent: c.indent, need });
      continue;
    }
    const put = (key) => sets.push({ key, needs });
    if (c.code === 121) {
      for (let s = Number(a[0]); s <= Number(a[1]); ++s) if (a[2] === 0) put(sw(s));
      else review.push(`\u30B9\u30A4\u30C3\u30C1 ${s} \u3092 OFF \u306B\u3059\u308B`);
    }
    if (c.code === 122) for (let v = Number(a[0]); v <= Number(a[1]); ++v) put(`v${v}`);
    if (c.code === 123) {
      if (a[1] === 0) put(self(mapId, evId, String(a[0])));
      else review.push(`\u30BB\u30EB\u30D5\u30B9\u30A4\u30C3\u30C1 ${a[0]} \u3092 OFF \u306B\u3059\u308B`);
    }
    if (c.code === 126) {
      if (a[1] === 0) put(`item:${a[0]}`);
      else review.push(`\u30A2\u30A4\u30C6\u30E0 ${a[0]} \u3092\u6E1B\u3089\u3059`);
    }
    if (c.code === 129 && a[1] === 0) put(`actor:${a[0]}`);
    if (c.code === 302 || c.code === 605) {
      if (a[0] === 0) put(`item:${a[1]}`);
    }
    if (c.code === 117 && depth < 5) {
      const ce = commons[Number(a[0])];
      if (ce) {
        const r = listSets(mapId, evId, ce.list, commons, depth + 1);
        for (const s of r.sets) sets.push({ key: s.key, needs: [...needs, ...s.needs] });
        review.push(...r.review);
      }
    }
  }
  return { sets, review };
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
  const pages = [], review = [];
  for (const m of p.maps.values())
    for (const e of m.events) {
      if (!e) continue;
      const reached = p.reachedEventIds.has(`${m.id}:${e.id}`);
      e.pages.forEach((pg, i) => {
        const where = `Map${String(m.id).padStart(3, "0")}\uFF08${m.name}\uFF09\u306E ${e.name} \u306E ${i + 1} \u30DA\u30FC\u30B8`;
        const r = listSets(m.id, e.id, pg.list, p.commonEvents);
        for (const msg of new Set(r.review)) review.push({ where, message: msg });
        if (pg.conditions.variableValid) review.push({ where, message: `\u5909\u6570 ${pg.conditions.variableId} \u304C ${pg.conditions.variableValue} \u4EE5\u4E0A\u306E\u3068\u304D\u958B\u304F\uFF08\u5024\u306F\u89E3\u304B\u306A\u3044\uFF09` });
        pages.push({ where, mapId: m.id, evId: e.id, evName: e.name, story: e.note === kStoryNote, needs: pageNeeds(m.id, e.id, pg), sets: r.sets, reached, open: null });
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
  for (const pg of pages) if (!pg.reached && pg.sets.length) review.push({ where: pg.where, message: "\u59CB\u307E\u308A\u304B\u3089\u5C4A\u304B\u306A\u3044\u30A4\u30D9\u30F3\u30C8\u306E\u4E2D\u3067\u65D7\u3092\u7ACB\u3066\u3066\u3044\u308B" });
  const pageInfo = pages.map((pg) => ({ where: pg.where, story: pg.story, open: pg.open, missing: pg.needs.filter((k) => !have.has(k)).map(label) }));
  let goal = null;
  if (goalName) {
    const gs = pages.filter((pg) => pg.evName === goalName);
    const best = gs[gs.length - 1];
    goal = { name: goalName, open: best?.open ?? null, missing: best ? best.needs.filter((k) => !have.has(k)).map(label) : ["\u305D\u306E\u30A4\u30D9\u30F3\u30C8\u304C\u7121\u3044"] };
  }
  return { flags: [...flags.values()].sort((a, b) => a.key.localeCompare(b.key, "en", { numeric: true })), pages: pageInfo, review, goal };
}

// packages/mz-ai-kit/common/core/MzText.ts
function textWidth(t) {
  const s = t.replace(/\\[A-Za-z]+\[[^\]]*\]/g, "").replace(/\\[{}$.|!><^]/g, "");
  let w = 0;
  for (const ch of s) w += /[ -~｡-ﾟ]/.test(ch) ? 0.5 : 1;
  return w;
}
function fromList(out, prefix, where, list) {
  for (let i = 0; i < list.length; ++i) {
    const c = list[i], a = c.parameters ?? [];
    if (c.code === 101) {
      const limit = a[0] ? kLineCharsFace : kLineChars, speaker = String(a[4] ?? "");
      for (let j = i + 1, n = 0; list[j]?.code === 401; ++j, ++n) out.push({ id: `${prefix}:${i}:${n}`, where, kind: "message", speaker, text: String(list[j].parameters[0]), limit });
    }
    if (c.code === 102) a[0].forEach((t, n) => out.push({ id: `${prefix}:${i}:c${n}`, where, kind: "choice", speaker: "", text: String(t), limit: null }));
    if (c.code === 105) for (let j = i + 1, n = 0; list[j]?.code === 405; ++j, ++n) out.push({ id: `${prefix}:${i}:${n}`, where, kind: "scroll", speaker: "", text: String(list[j].parameters[0]), limit: null });
  }
}
function extractTexts(d) {
  const out = [];
  for (const [id, m] of d.maps) for (const e of m.events) if (e) e.pages.forEach((pg, p) => fromList(out, `map${id}:${e.id}:${p}`, `${m.name} \u306E ${e.name}`, pg.list ?? []));
  for (const ce of d.commonEvents) if (ce) fromList(out, `common${ce.id}`, `\u30B3\u30E2\u30F3\u30A4\u30D9\u30F3\u30C8 ${ce.name}`, ce.list ?? []);
  for (const t of d.troops) if (t) (t.pages ?? []).forEach((pg, p) => fromList(out, `troop${t.id}:${p}`, `\u6575\u306E\u7FA4\u308C ${t.name}`, pg.list ?? []));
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
    for (const [n, line] of String(x[f]).split("\n").entries()) out.push({ id: `${file}:${x.id}:${f}${n ? `:${n}` : ""}`, where: `${file} ${x.id}\uFF08${x.name}\uFF09`, kind: `db-${f}`, speaker: "", text: line, limit: null });
  }
  if (d.system?.gameTitle) out.push({ id: "System:gameTitle", where: "System", kind: "title", speaker: "", text: d.system.gameTitle, limit: null });
  const terms = d.system?.terms ?? {};
  for (const k of ["basic", "commands", "params"]) (terms[k] ?? []).forEach((t, i) => {
    if (t) out.push({ id: `System:${k}:${i}`, where: "System \u306E\u7528\u8A9E", kind: "term", speaker: "", text: t, limit: null });
  });
  for (const [k, t] of Object.entries(terms.messages ?? {})) if (t) out.push({ id: `System:messages:${k}`, where: "System \u306E\u7528\u8A9E", kind: "term", speaker: "", text: String(t), limit: null });
  return out;
}
function checkTexts(entries, g2 = {}) {
  const issues = [];
  const push = (rule, e, message) => issues.push({ rule, id: e.id, where: e.where, message });
  const count = (re) => entries.filter((e) => re.test(e.text)).length;
  const pairs = [["\u300C!\u300D\u3068\u300C\uFF01\u300D", /[^\\]!|^!/, /！/], ["\u300C?\u300D\u3068\u300C\uFF1F\u300D", /\?/, /？/], ["\u300C...\u300D\u30FB\u300C\u30FB\u30FB\u30FB\u300D\u3068\u300C\u2026\u2026\u300D", /\.\.\.|・・・/, /…/]];
  const minority = pairs.map(([name, a, b]) => {
    const na = count(a), nb = count(b);
    return na && nb ? { name, re: na < nb ? a : b } : null;
  }).filter((x) => !!x);
  for (const e of entries) {
    if (e.limit !== null && textWidth(e.text) > e.limit) push("T-WIDTH", e, `${e.limit} \u5B57\u3092\u8D85\u3048\u3066\u7A93\u304B\u3089\u306F\u307F\u51FA\u3059\uFF08${textWidth(e.text)} \u5B57\uFF09: ${e.text}`);
    if (/ {2,}|　{2,}|\s$/.test(e.text) && e.kind === "message") push("T-SPACE", e, `\u7A7A\u767D\u304C\u7D9A\u304F\u30FB\u884C\u306E\u7D42\u308F\u308A\u306B\u7A7A\u767D: \u300C${e.text}\u300D`);
    for (const m of minority) if (m.re.test(e.text)) push("T-MIX", e, `${m.name}\u304C\u6DF7\u3056\u3063\u3066\u3044\u308B\uFF08\u5C11\u306A\u3044\u65B9\uFF09: ${e.text}`);
    for (const t of g2.terms ?? []) for (const v of t.variants) if (v && e.text.includes(v)) push("T-TERM", e, `\u300C${v}\u300D\u306F\u7528\u8A9E\u96C6\u3067\u306F\u300C${t.word}\u300D: ${e.text}`);
    for (const r of g2.rules ?? []) if (new RegExp(r.pattern).test(e.text)) push("T-RULE", e, `${r.message}: ${e.text}`);
  }
  return issues;
}

// packages/mz-ai-kit/common/core/MzPlugins.ts
var kMzBundledPlugins = ["AltMenuScreen", "AltSaveScreen", "ButtonPicture", "TextPicture"];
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
function checkPlugins(list, heads2, files) {
  const issues = [];
  const add2 = (rule, name, message, error) => issues.push({ rule, name, message, error });
  const order = /* @__PURE__ */ new Map();
  list.forEach((p, i) => {
    if (order.has(p.name)) add2("P-DUP", p.name, "\u540C\u3058\u30D7\u30E9\u30B0\u30A4\u30F3\u304C 2 \u56DE\u4E26\u3093\u3067\u3044\u308B", true);
    else order.set(p.name, i);
  });
  const on = (n) => list.some((p) => p.name === n && p.status);
  const rows2 = list.map((p, i) => {
    const head = heads2.get(p.name) ?? null;
    if (!files.includes(p.name)) add2("P-FILE", p.name, `js/plugins/${p.name}.js \u304C\u7121\u3044`, p.status);
    if (head && p.status) {
      if (head.target && !/\bMZ\b/.test(head.target)) add2("P-TARGET", p.name, `@target \u304C\u300C${head.target}\u300D\uFF08MZ \u7528\u3067\u306A\u3044\uFF09`, false);
      for (const b of head.base) {
        if (!on(b)) add2("P-BASE", p.name, `\u8981\u308B\u30D7\u30E9\u30B0\u30A4\u30F3 ${b} \u304C\u5165\u3063\u3066\u3044\u306A\u3044\u304B OFF`, true);
        else if ((order.get(b) ?? 0) > i) add2("P-ORDER", p.name, `\u8981\u308B\u30D7\u30E9\u30B0\u30A4\u30F3 ${b} \u304C\u5F8C\u308D\u306B\u3042\u308B\uFF08\u524D\u3078\uFF09`, true);
      }
      for (const a of head.after) if (on(a) && (order.get(a) ?? 0) > i) add2("P-ORDER", p.name, `${a} \u3088\u308A\u5F8C\u308D\u306B\u7F6E\u304F\u6C7A\u307E\u308A\uFF08@orderAfter\uFF09`, true);
      for (const b of head.before) if (on(b) && (order.get(b) ?? 0) < i) add2("P-ORDER", p.name, `${b} \u3088\u308A\u524D\u306B\u7F6E\u304F\u6C7A\u307E\u308A\uFF08@orderBefore\uFF09`, true);
      if (!head.license) add2("P-LICENSE", p.name, "\u982D\u306B\u4F7F\u7528\u8A31\u8AFE\u306E\u66F8\u304D\u65B9\u304C\u898B\u5F53\u305F\u3089\u306A\u3044\uFF08\u914D\u5E03\u5143\u3067\u78BA\u304B\u3081\u3066 docs/12-plugins \u306B\u66F8\u304F\uFF09", false);
    }
    return { name: p.name, on: p.status, order: i + 1, head };
  });
  for (const f of files) if (!order.has(f) && !kMzBundledPlugins.includes(f)) add2("P-UNLISTED", f, "js/plugins \u306B\u3042\u308B\u304C\u3001\u30D7\u30E9\u30B0\u30A4\u30F3\u7BA1\u7406\u306B\u5165\u3063\u3066\u3044\u306A\u3044\uFF08\u914D\u308B\u7269\u306B\u5165\u308B\u306A\u3089\u5916\u3059\uFF09", false);
  return { rows: rows2, issues };
}

// packages/mz-ai-kit/common/core/MzAssets.ts
function collectUses(d) {
  const uses = /* @__PURE__ */ new Map();
  const add2 = (dir2, name, where) => {
    if (!name) return;
    const k = `${dir2}/${name}`;
    uses.set(k, [...uses.get(k) ?? [], where]);
  };
  const s = d.system ?? {};
  const audio = (dir2, a, where) => add2(`audio/${dir2}`, a?.name, where);
  add2("img/titles1", s.title1Name, "System \u306E\u984C\u306E\u7D75");
  add2("img/titles2", s.title2Name, "System \u306E\u984C\u306E\u67A0");
  audio("bgm", s.titleBgm, "System \u306E\u984C\u306E BGM");
  audio("bgm", s.battleBgm, "System \u306E\u6226\u3044\u306E BGM");
  audio("me", s.victoryMe, "System \u306E\u52DD\u3061\u306E ME");
  audio("me", s.defeatMe, "System \u306E\u8CA0\u3051\u306E ME");
  audio("me", s.gameoverMe, "System \u306E\u30B2\u30FC\u30E0\u30AA\u30FC\u30D0\u30FC\u306E ME");
  (s.sounds ?? []).forEach((x, i) => audio("se", x, `System \u306E\u52B9\u679C\u97F3 ${i}`));
  for (const v of ["boat", "ship", "airship"]) {
    add2("img/characters", s[v]?.characterName, `System \u306E\u4E57\u308A\u7269 ${v}`);
    audio("bgm", s[v]?.bgm, `System \u306E\u4E57\u308A\u7269 ${v}`);
  }
  add2("img/battlebacks1", s.battleback1Name, "System \u306E\u6226\u3044\u306E\u80CC\u666F");
  add2("img/battlebacks2", s.battleback2Name, "System \u306E\u6226\u3044\u306E\u80CC\u666F");
  for (const a of d.actors) if (a) {
    const w = `Actors ${a.id}\uFF08${a.name}\uFF09`;
    add2("img/characters", a.characterName, w);
    add2("img/faces", a.faceName, w);
    add2("img/sv_actors", a.battlerName, w);
  }
  for (const e of d.enemies) if (e) add2(s.optSideView ? "img/sv_enemies" : "img/enemies", e.battlerName, `Enemies ${e.id}\uFF08${e.name}\uFF09`);
  for (const t of d.tilesets) if (t) for (const n of t.tilesetNames ?? []) add2("img/tilesets", n, `Tilesets ${t.id}\uFF08${t.name}\uFF09`);
  for (const a of d.animations) if (a) {
    const w = `Animations ${a.id}\uFF08${a.name}\uFF09`;
    if (a.effectName) add2("effects", a.effectName, w);
    add2("img/animations", a.animation1Name, w);
    add2("img/animations", a.animation2Name, w);
    for (const t of [...a.soundTimings ?? [], ...a.timings ?? []]) audio("se", t?.se, w);
  }
  const route = (where, r) => {
    for (const m of r?.list ?? []) {
      if (m.code === 41) add2("img/characters", m.parameters?.[0], where);
      if (m.code === 44) audio("se", m.parameters?.[0], where);
    }
  };
  const list = (where, l) => {
    for (const c of l) {
      const a = c.parameters ?? [];
      switch (c.code) {
        case 101:
          add2("img/faces", a[0], where);
          break;
        case 231:
          add2("img/pictures", a[1], where);
          break;
        case 241:
        case 132:
          audio("bgm", a[0], where);
          break;
        case 245:
          audio("bgs", a[0], where);
          break;
        case 249:
        case 133:
        case 139:
          audio("me", a[0], where);
          break;
        case 250:
          audio("se", a[0], where);
          break;
        case 261:
          add2("movies", a[0], where);
          break;
        case 283:
          add2("img/battlebacks1", a[0], where);
          add2("img/battlebacks2", a[1], where);
          break;
        case 284:
          add2("img/parallaxes", a[0], where);
          break;
        case 140:
          audio("bgm", a[1], where);
          break;
        case 322:
          add2("img/characters", a[1], where);
          add2("img/faces", a[3], where);
          add2("img/sv_actors", a[5], where);
          break;
        case 323:
          add2("img/characters", a[1], where);
          break;
        case 205:
          route(where, a[1]);
          break;
      }
    }
  };
  for (const m of d.maps) {
    if (!m) continue;
    const w = `${m.__name ?? "\u30DE\u30C3\u30D7"}`;
    if (m.autoplayBgm) audio("bgm", m.bgm, w);
    if (m.autoplayBgs) audio("bgs", m.bgs, w);
    add2("img/parallaxes", m.parallaxName, w);
    if (m.specifyBattleback) {
      add2("img/battlebacks1", m.battleback1Name, w);
      add2("img/battlebacks2", m.battleback2Name, w);
    }
    for (const e of m.events ?? []) if (e) for (const pg of e.pages ?? []) {
      add2("img/characters", pg.image?.characterName, `${w} \u306E ${e.name}`);
      if (pg.moveType === 3) route(`${w} \u306E ${e.name}`, pg.moveRoute);
      list(`${w} \u306E ${e.name}`, pg.list ?? []);
    }
  }
  for (const ce of d.commonEvents) if (ce) list(`\u30B3\u30E2\u30F3\u30A4\u30D9\u30F3\u30C8 ${ce.name}`, ce.list ?? []);
  for (const t of d.troops) if (t) for (const pg of t.pages ?? []) list(`\u6575\u306E\u7FA4\u308C ${t.name}`, pg.list ?? []);
  return uses;
}
var globRe = (g2) => new RegExp(`^${g2.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")}$`);
function checkAssets(files, uses, ledger, always = ["img/system/", "effects/Texture/"]) {
  const base = (f) => f.replace(/\.[^./]+$/, "");
  const have = new Set(files.map(base));
  const rules = (ledger.rules ?? []).map((r) => ({ ...r, re: globRe(r.match) }));
  const rows2 = files.map((f) => {
    const entry = ledger.files?.[f] ?? ledger.files?.[base(f)] ?? rules.find((r) => r.re.test(f) || r.re.test(base(f))) ?? null;
    return { file: f, used: uses.get(base(f)) ?? [], entry };
  });
  const missing = [];
  for (const [k, w] of uses) if (!have.has(k)) missing.push({ file: k, where: w[0] });
  const noSource = rows2.filter((r) => !r.entry?.source).map((r) => r.file);
  const unused = rows2.filter((r) => !r.used.length && !r.entry?.used && !always.some((a) => r.file.startsWith(a))).map((r) => r.file);
  const credits = [...new Set(rows2.filter((r) => r.entry?.credit && (r.used.length || r.entry.used)).map((r) => r.entry.credit))];
  return { rows: rows2, missing, noSource, unused, credits };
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
  const maps2 = /* @__PURE__ */ new Map();
  for (const i of infos) {
    if (!i || !existsSync(join(dir2, "data", `${mapFile(i.id)}.json`))) continue;
    const m = readData(dir2, mapFile(i.id));
    maps2.set(i.id, { id: i.id, name: i.name, width: m.width, height: m.height, data: m.data, tilesetId: m.tilesetId, events: m.events ?? [], encounterList: m.encounterList ?? [] });
  }
  const flags = /* @__PURE__ */ new Map();
  readData(dir2, "Tilesets").forEach((t) => {
    if (t) flags.set(t.id, t.flags);
  });
  const sys2 = readData(dir2, "System");
  const troops = new Set(readData(dir2, "Troops").filter((t) => t && t.members?.length).map((t) => t.id));
  return { maps: maps2, flags, start: { mapId: sys2.startMapId, x: sys2.startX, y: sys2.startY }, troops, files: fileSet(dir2) };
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

// packages/mz-ai-kit/release/mz-release.mts
var { pos, opt } = parseArgs(process.argv.slice(2));
var [dir] = pos;
if (!dir || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-release.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> [--goal <\u6700\u5F8C\u306E\u30A4\u30D9\u30F3\u30C8\u306E\u540D\u524D>] [--glossary <file>] [--ledger <file>] [--md <file>]");
  console.log("Result: FAIL");
  process.exit(1);
}
var rows = [];
var add = (item, how, ok, note = "") => rows.push({ item, how, result: ok === null ? "\u4EBA" : ok ? "OK" : "NG", note });
var inside = ["kaede-backup", "design", "out", "backup", "docs"].filter((n) => existsSync2(join2(dir, n)));
add("\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306E\u4E2D\u306B\u63A7\u3048\u30FB\u8A2D\u8A08\u56F3\u30FB\u8A18\u9332\u304C\u7121\u3044", "\u30D5\u30A9\u30EB\u30C0\u3092\u898B\u308B", inside.length === 0, inside.join("\u30FB"));
var tests = readdirSync2(join2(dir, "data")).filter((f) => /^Test_/.test(f));
add("\u6226\u3044\u306E\u30C6\u30B9\u30C8\u306E\u30C7\u30FC\u30BF\uFF08data/Test_*.json\uFF09\u304C\u7121\u3044", "\u30D5\u30A9\u30EB\u30C0\u3092\u898B\u308B", tests.length === 0, tests.slice(0, 3).join("\u30FB"));
var saves = existsSync2(join2(dir, "save")) ? readdirSync2(join2(dir, "save")).filter((f) => !f.startsWith(".")) : [];
add("\u4F5C\u8005\u306E\u30BB\u30FC\u30D6\uFF08save/\uFF09\u304C\u7121\u3044", "\u30D5\u30A9\u30EB\u30C0\u3092\u898B\u308B", saves.length === 0, saves.length ? `${saves.length} \u30D5\u30A1\u30A4\u30EB\uFF08\u66F8\u304D\u51FA\u3059\u524D\u306B\u5916\u3078\u79FB\u3059\uFF09` : "");
var sys = readData(dir, "System");
add("\u30B2\u30FC\u30E0\u306E\u984C\u304C\u3042\u308B", "System.json", !!sys.gameTitle, sys.gameTitle ?? "");
add("\u753B\u9762\u306E\u5927\u304D\u3055", "System.json", null, `${sys.advanced?.screenWidth}\xD7${sys.advanced?.screenHeight}\uFF08Steam Deck \u306F 1280\xD7800\u3002\u6C7A\u3081\u308B\u306E\u306F\u4EBA\uFF09`);
var pkg = existsSync2(join2(dir, "package.json")) ? JSON.parse(readFileSync2(join2(dir, "package.json"), "utf8")) : null;
add("package.json \u306E\u7A93\u306E\u984C", "package.json", pkg ? !!pkg.window?.title || null : false, pkg ? `name ${pkg.name}\u30FBwindow.title\u300C${pkg.window?.title ?? ""}\u300D` : "package.json \u304C\u7121\u3044");
var proj = readLintProject(dir);
var lint = lintMzProject(proj);
add("\u30DE\u30C3\u30D7\u3068\u30A4\u30D9\u30F3\u30C8\u306E\u70B9\u691C\uFF08mz-lint\uFF09", "MzLint", lint.errors.length === 0, `\u8AA4\u308A ${lint.errors.length}\u30FB\u6CE8\u610F ${lint.warnings.length}`);
var fl = analyzeFlags({ maps: proj.maps, reachedEventIds: lint.reachedEventIds, commonEvents: readData(dir, "CommonEvents"), partyMembers: sys.partyMembers ?? [], switchNames: sys.switches ?? [], variableNames: sys.variables ?? [] }, opt("--goal") ?? void 0);
var dead = fl.pages.filter((p) => p.story && p.open === null).length;
add("\u65D7\u306E\u8A70\u307F\uFF08mz-flags\uFF09", "MzFlags", dead === 0 && (fl.goal ? fl.goal.open !== null : true), `\u7269\u8A9E\u306E\u958B\u304B\u306A\u3044\u30DA\u30FC\u30B8 ${dead}${fl.goal ? `\u30FB\u76EE\u5F53\u3066\u300C${fl.goal.name}\u300D${fl.goal.open !== null ? "\u958B\u304F" : "\u958B\u304B\u306A\u3044"}` : "\u30FB\u76EE\u5F53\u3066\u7121\u3057\uFF08--goal\uFF09"}\u30FB\u4EBA\u304C\u898B\u308B ${fl.review.length}`);
var maps = /* @__PURE__ */ new Map();
var rawMaps = [];
for (const i of readData(dir, "MapInfos")) if (i && existsSync2(join2(dir, "data", `${mapFile(i.id)}.json`))) {
  const m = readData(dir, mapFile(i.id));
  maps.set(i.id, { name: i.name, events: m.events ?? [] });
  rawMaps.push(m);
}
var db = Object.fromEntries(["Actors", "Classes", "Skills", "Items", "Weapons", "Armors", "Enemies", "States", "Troops"].map((f) => [f, readData(dir, f)]));
var texts = extractTexts({ maps, commonEvents: readData(dir, "CommonEvents"), troops: db.Troops, db, system: sys });
var g = opt("--glossary") ? JSON.parse(readFileSync2(opt("--glossary"), "utf8")) : {};
var ti = checkTexts(texts, g);
var tErr = ti.filter((i) => i.rule === "T-WIDTH" || i.rule === "T-TERM").length;
add("\u6587\u306E\u306F\u307F\u51FA\u3057\u3068\u7528\u8A9E\uFF08mz-text\uFF09", "MzText", tErr === 0, `\u8AA4\u308A ${tErr}\u30FB\u6CE8\u610F ${ti.length - tErr}${opt("--glossary") ? "" : "\u30FB\u7528\u8A9E\u96C6\u306A\u3057"}`);
var pdir = join2(dir, "js", "plugins");
var pfiles = existsSync2(pdir) ? readdirSync2(pdir).filter((f) => f.endsWith(".js")).map((f) => f.slice(0, -3)) : [];
var plist = parsePluginsJs(readFileSync2(join2(dir, "js", "plugins.js"), "utf8"));
var heads = new Map(pfiles.map((f) => [f, parsePluginHead(readFileSync2(join2(pdir, `${f}.js`), "utf8"))]));
var pr = checkPlugins(plist, heads, pfiles);
add("\u30D7\u30E9\u30B0\u30A4\u30F3\uFF08mz-plugins\uFF09", "MzPlugins", pr.issues.filter((i) => i.error).length === 0, `\u8AA4\u308A ${pr.issues.filter((i) => i.error).length}\u30FB\u6CE8\u610F ${pr.issues.length - pr.issues.filter((i) => i.error).length}`);
var ledgerPath = opt("--ledger");
if (ledgerPath) {
  const files = [];
  const walk = (d) => {
    if (!existsSync2(d)) return;
    for (const n of readdirSync2(d)) {
      const f = join2(d, n);
      if (statSync(f).isDirectory()) walk(f);
      else if (/\.(png|ogg|m4a|efkefc|webm|mp4)$/i.test(n)) files.push(relative2(dir, f).replace(/\\/g, "/"));
    }
  };
  for (const top of ["img", "audio", "effects", "movies"]) walk(join2(dir, top));
  const uses = collectUses({ system: sys, maps: rawMaps, commonEvents: readData(dir, "CommonEvents"), troops: db.Troops, actors: db.Actors, enemies: db.Enemies, tilesets: readData(dir, "Tilesets"), animations: readData(dir, "Animations") });
  const ar = checkAssets(files, uses, JSON.parse(readFileSync2(ledgerPath, "utf8")));
  const noSrc = ar.rows.filter((x) => x.used.length && !x.entry?.source).length;
  add("\u7D20\u6750\u306E\u51FA\u3069\u3053\u308D\u3068\u6709\u7121\uFF08mz-assets\uFF09", "MzAssets", ar.missing.length + noSrc === 0, `\u7121\u3044 ${ar.missing.length}\u30FB\u51FA\u3069\u3053\u308D\u7121\u3057 ${noSrc}\u30FB\u4F7F\u3063\u3066\u3044\u306A\u3044 ${ar.unused.length}`);
} else add("\u7D20\u6750\u306E\u51FA\u3069\u3053\u308D\u3068\u6709\u7121\uFF08mz-assets\uFF09", "MzAssets", null, "--ledger \u3092\u6E21\u3059\u3068\u53F0\u672C\u3067\u898B\u308B");
for (const [item, note] of [
  ["\u901A\u3057\u306E\u81EA\u52D5\u306E\u904A\u3073\uFF08mz-playtest --save-test\uFF09\u304C PASS", "out \u306E result.json \u3092\u898B\u308B"],
  ["\u4EBA\u304C\u6700\u5F8C\u307E\u3067 1 \u56DE\u904A\u3093\u3060\uFF08\u30AD\u30FC\u30DC\u30FC\u30C9\u30FB\u30DE\u30A6\u30B9\u30FB\u30B2\u30FC\u30E0\u30D1\u30C3\u30C9\uFF09", "docs/11-test/runs.md"],
  ["MZ \u306E\u66F8\u304D\u51FA\u3057\uFF08\u30C7\u30D7\u30ED\u30A4\u30E1\u30F3\u30C8\uFF09\u3067\u300C\u672A\u4F7F\u7528\u30D5\u30A1\u30A4\u30EB\u3092\u542B\u307E\u306A\u3044\u300D\u3068\u6697\u53F7\u5316", "MZ \u306E\u30A8\u30C7\u30A3\u30BF"],
  ["Steam \u306E\u5B9F\u7E3E\u30FB\u30AF\u30E9\u30A6\u30C9\u30BB\u30FC\u30D6\uFF08\u5165\u308C\u308B\u306A\u3089\uFF09", "docs/13-release/steam.md"],
  ["Steam Deck \u3067\u52D5\u304F\u30FB\u6587\u5B57\u304C\u8AAD\u3081\u308B", "\u5B9F\u6A5F\u304B Steamworks \u306E\u78BA\u8A8D"],
  ["\u5E74\u9F62\u306E\u7533\u544A\u30FBAI \u3067\u4F5C\u3063\u305F\u7269\u306E\u7533\u544A", "Steamworks\uFF08\u4EBA\uFF09"],
  ["\u4F7F\u3063\u305F\u7D20\u6750\u3068\u30D7\u30E9\u30B0\u30A4\u30F3\u306E\u4F7F\u7528\u8A31\u8AFE\u3068\u30AF\u30EC\u30B8\u30C3\u30C8", "docs/08-assets\u30FBdocs/12-plugins"],
  ["\u30B9\u30C8\u30A2\u306E\u6587\u30FB\u7D75\u30FB\u4E88\u544A\u306E\u52D5\u753B\u30FB\u5024\u6BB5", "docs/13-release"]
]) add(item, note, null);
for (const r of rows) console.log(`${r.result.padEnd(2)}  ${r.item}${r.note ? `\uFF08${r.note}\uFF09` : ""}`);
var md = opt("--md");
if (md) {
  writeOut(md, ["| \u9805\u76EE | \u78BA\u304B\u3081\u65B9 | \u7D50\u679C | \u4E2D\u8EAB |", "|---|---|---|---|", ...rows.map((r) => `| ${r.item} | ${r.how} | ${r.result} | ${r.note.replace(/\|/g, "/")} |`)].join("\n") + "\n");
  console.log(`\u66F8\u3044\u305F: ${md}`);
}
var ng = rows.filter((r) => r.result === "NG").length;
console.log(`\u53F0\u672C OK ${rows.filter((r) => r.result === "OK").length}\u30FBNG ${ng}\u30FB\u4EBA ${rows.filter((r) => r.result === "\u4EBA").length}`);
console.log(ng ? `Result: FAIL\uFF08NG ${ng}\uFF09` : "Result: PASS");
process.exit(ng ? 1 : 0);
