import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/make/mz-story.mts
import { readFileSync as readFileSync2 } from "node:fs";

// packages/mz-ai-kit/common/core/MzStory.ts
var kMzDir = { down: 2, left: 4, right: 6, up: 8 };
var kStoryNote = "kaede:story";
function droppedStoryEvents(now, next) {
  const names2 = new Set(next.map((e) => e.name));
  return now.filter((e) => e && e.note === kStoryNote && !names2.has(e.name)).map((e) => e.name);
}
var kLineChars = 26;
var kLineCharsFace = 20;
var audio = (name, volume = 90) => ({ name, pan: 0, pitch: 100, volume });
var cmd = (code, indent, parameters = []) => ({ code, indent, parameters });
function emptyPage() {
  return {
    conditions: {
      actorId: 1,
      actorValid: false,
      itemId: 1,
      itemValid: false,
      selfSwitchCh: "A",
      selfSwitchValid: false,
      switch1Id: 1,
      switch1Valid: false,
      switch2Id: 1,
      switch2Valid: false,
      variableId: 1,
      variableValid: false,
      variableValue: 0
    },
    directionFix: false,
    image: { characterIndex: 0, characterName: "", direction: 2, pattern: 0, tileId: 0 },
    list: [cmd(0, 0)],
    moveFrequency: 3,
    moveRoute: { list: [{ code: 0, parameters: [] }], repeat: true, skippable: false, wait: false },
    moveSpeed: 3,
    moveType: 0,
    priorityType: 0,
    stepAnime: false,
    through: false,
    trigger: 0,
    walkAnime: true
  };
}
function buildStory(spec2, ctx) {
  const errors = [], warnings = [];
  const switches = /* @__PURE__ */ new Map();
  const sw = (name) => {
    if (!switches.has(name)) switches.set(name, switches.size + 1);
    return switches.get(name);
  };
  const mapOf = (ref, where) => {
    const id = ctx.mapId(ref);
    if (id === null) {
      errors.push({ rule: "S-MAP", message: `\u30DE\u30C3\u30D7 ${String(ref)} \u304C\u7121\u3044`, where });
      return 0;
    }
    return id;
  };
  const named = (kind, id, where) => {
    const n = ctx.name(kind, id);
    if (!n) errors.push({ rule: "S-DB", message: `${kind} ${id} \u304C\u30C7\u30FC\u30BF\u30D9\u30FC\u30B9\u306B\u7121\u3044\uFF08\u540D\u524D\u304C\u7A7A\uFF09`, where });
    return n ?? `${kind}${id}`;
  };
  const gainName = (g, where) => "gold" in g ? `${g.gold}${ctx.currency}` : "item" in g ? named("item", g.item, where) : "weapon" in g ? named("weapon", g.weapon, where) : named("armor", g.armor, where);
  function sayList(text, indent, where, name = "", face) {
    const out = [];
    const limit = face ? kLineCharsFace : kLineChars;
    for (const block of Array.isArray(text) ? text : [text]) {
      const lines = block.split("\n");
      for (let i = 0; i < lines.length; i += 4) {
        out.push(cmd(101, indent, [face?.[0] ?? "", face?.[1] ?? 0, 0, 2, name]));
        for (const l of lines.slice(i, i + 4)) {
          if ([...l.replace(/\\[A-Za-z]+\[[^\]]*\]/g, "")].length > limit) warnings.push({ rule: "S-TEXT", message: `1 \u884C\u304C ${limit} \u5B57\u3092\u8D85\u3048\u308B: ${l}`, where });
          out.push(cmd(401, indent, [l]));
        }
      }
    }
    return out;
  }
  function compile(list, indent, where) {
    const out = [];
    const block = (b) => {
      out.push(...compile(b ?? [], indent + 1, where), cmd(0, indent + 1));
    };
    for (const c of list) {
      if ("say" in c) out.push(...sayList(c.say, indent, where, c.name, c.face));
      else if ("choice" in c) {
        if (c.then.length !== c.choice.length) errors.push({ rule: "S-CMD", message: "\u9078\u629E\u80A2\u3068 then \u306E\u6570\u304C\u9055\u3046", where });
        out.push(cmd(102, indent, [c.choice, c.cancel ?? c.choice.length - 1, 0, 2, 0]));
        c.choice.forEach((t, i) => {
          out.push(cmd(402, indent, [i, t]));
          block(c.then[i]);
        });
        out.push(cmd(404, indent));
      } else if ("if" in c) {
        const f = c.if;
        const p = "switch" in f ? [0, sw(f.switch), f.off ? 1 : 0] : "selfSwitch" in f ? [2, f.selfSwitch, f.off ? 1 : 0] : "gold" in f ? [7, f.gold, 0] : [8, f.item];
        if ("item" in f) named("item", f.item, where);
        out.push(cmd(111, indent, p));
        block(c.then);
        if (c.else) {
          out.push(cmd(411, indent));
          block(c.else);
        }
        out.push(cmd(412, indent));
      } else if ("switch" in c) {
        const n = sw(c.switch);
        out.push(cmd(121, indent, [n, n, c.on === false ? 1 : 0]));
      } else if ("selfSwitch" in c) out.push(cmd(123, indent, [c.selfSwitch, c.on === false ? 1 : 0]));
      else if ("gain" in c || "take" in c) {
        const g = "gain" in c ? c.gain : c.take, op = "gain" in c ? 0 : 1;
        gainName(g, where);
        if ("gold" in g) out.push(cmd(125, indent, [op, 0, g.gold]));
        else if ("item" in g) out.push(cmd(126, indent, [g.item, op, 0, g.count ?? 1]));
        else if ("weapon" in g) out.push(cmd(127, indent, [g.weapon, op, 0, g.count ?? 1, false]));
        else out.push(cmd(128, indent, [g.armor, op, 0, g.count ?? 1, false]));
      } else if ("transfer" in c) {
        const t = c.transfer;
        out.push(cmd(201, indent, [0, mapOf(t.map, where), t.x, t.y, t.dir ? kMzDir[t.dir] : 0, c.fade === "white" ? 1 : c.fade === "none" ? 2 : 0]));
      } else if ("battle" in c) {
        named("troop", c.battle.troop, where);
        const canLose = c.lose !== void 0, canEscape = c.battle.escape ?? false;
        out.push(cmd(301, indent, [0, c.battle.troop, canEscape, canLose]));
        if (canLose || canEscape || c.win) {
          out.push(cmd(601, indent));
          block(c.win);
          if (canEscape) {
            out.push(cmd(602, indent));
            block(c.escape);
          }
          if (canLose) {
            out.push(cmd(603, indent));
            block(c.lose);
          }
          out.push(cmd(604, indent));
        }
      } else if ("recover" in c) out.push(cmd(314, indent, [0, 0]));
      else if ("join" in c) {
        named("actor", c.join, where);
        out.push(cmd(129, indent, [c.join, 0, false]));
      } else if ("leave" in c) out.push(cmd(129, indent, [c.leave, 1, false]));
      else if ("shop" in c) {
        const goods = c.shop.map((g) => {
          const [type, id] = g.item ? [0, g.item] : g.weapon ? [1, g.weapon] : [2, g.armor ?? 0];
          named(type === 0 ? "item" : type === 1 ? "weapon" : "armor", id, where);
          return [type, id, g.price === void 0 ? 0 : 1, g.price ?? 0];
        });
        if (goods.length === 0) errors.push({ rule: "S-CMD", message: "\u5E97\u306B\u54C1\u304C\u7121\u3044", where });
        goods.forEach((g, i) => out.push(cmd(i === 0 ? 302 : 605, indent, i === 0 ? [...g, c.buyOnly ?? false] : g)));
      } else if ("se" in c) out.push(cmd(250, indent, [audio(c.se, c.volume)]));
      else if ("me" in c) out.push(cmd(249, indent, [audio(c.me)]));
      else if ("bgm" in c) out.push(c.bgm === null ? cmd(242, indent, [1]) : cmd(241, indent, [audio(c.bgm)]));
      else if ("wait" in c) out.push(cmd(230, indent, [c.wait]));
      else if ("fadeout" in c) out.push(cmd(221, indent));
      else if ("fadein" in c) out.push(cmd(222, indent));
      else if ("flash" in c) out.push(cmd(224, indent, [c.flash, c.frames ?? 30, true]));
      else if ("shake" in c) out.push(cmd(225, indent, [c.shake, 5, c.frames ?? 30, true]));
      else if ("move" in c) {
        const code = { down: 1, left: 2, right: 3, up: 4 };
        const list2 = [...c.move.map((d) => ({ code: code[d], indent: null, parameters: [] })), { code: 0, parameters: [] }];
        out.push(cmd(205, indent, [c.who === "this" ? 0 : -1, { list: list2, repeat: false, skippable: true, wait: c.wait ?? true }]));
      } else if ("erase" in c) out.push(cmd(214, indent));
      else if ("gameover" in c) out.push(cmd(353, indent));
      else if ("title" in c) out.push(cmd(354, indent));
      else if ("note" in c) out.push(cmd(108, indent, [c.note]));
      else errors.push({ rule: "S-CMD", message: `\u77E5\u3089\u306A\u3044\u547D\u4EE4 ${JSON.stringify(c)}`, where });
    }
    return out;
  }
  function page(p, where) {
    const o = emptyPage();
    const cond = o.conditions;
    const w = p.when ?? {};
    if (w.switch) {
      cond.switch1Id = sw(w.switch);
      cond.switch1Valid = true;
    }
    if (w.switch2) {
      cond.switch2Id = sw(w.switch2);
      cond.switch2Valid = true;
    }
    if (w.selfSwitch) {
      cond.selfSwitchCh = w.selfSwitch;
      cond.selfSwitchValid = true;
    }
    if (w.item) {
      named("item", w.item, where);
      cond.itemId = w.item;
      cond.itemValid = true;
    }
    if (w.actor) {
      named("actor", w.actor, where);
      cond.actorId = w.actor;
      cond.actorValid = true;
    }
    if (p.image) o.image = { characterIndex: p.image.index ?? 0, characterName: p.image.sheet, direction: kMzDir[p.image.dir ?? "down"], pattern: p.image.pattern ?? 1, tileId: 0 };
    o.trigger = { action: 0, touch: 1, auto: 3, parallel: 4 }[p.trigger ?? "action"];
    o.priorityType = { below: 0, same: 1, above: 2 }[p.priority ?? (p.image ? "same" : "below")];
    o.moveType = p.walk === "random" ? 1 : 0;
    o.directionFix = p.dirFix ?? false;
    o.through = p.through ?? false;
    o.list = [...compile(p.do, 0, where), cmd(0, 0)];
    return o;
  }
  function pagesOf(e, where) {
    switch (e.kind) {
      case "npc":
        return [{ when: e.when, image: e.image, walk: e.walk ?? "fixed", do: [{ say: e.say, name: e.speaker ?? e.name, face: e.face }] }, ...e.pages ?? []];
      case "door":
        return [{ image: e.image ?? null, trigger: e.by === "action" ? "action" : "touch", priority: e.image ? "same" : "below", do: [...e.se ? [{ se: e.se }] : [], { transfer: e.to }] }];
      case "chest": {
        const img = e.image ?? { sheet: "!Chest", index: 0 };
        return [
          { when: e.when, image: { ...img, dir: "down", pattern: 0 }, priority: "same", dirFix: true, do: [{ se: "Chest1" }, { gain: e.gain }, { selfSwitch: "A" }, { say: `${gainName(e.gain, where)}\u3092\u624B\u306B\u5165\u308C\u305F\uFF01` }] },
          { when: { ...e.when, selfSwitch: "A" }, image: { ...img, dir: "up", pattern: 0 }, priority: "same", dirFix: true, do: [] }
        ];
      }
      case "inn":
        return [{
          image: e.image,
          do: [
            { say: `\u4E00\u6669 ${e.price}${ctx.currency} \u3067\u3059\u3002\u6CCA\u307E\u308A\u307E\u3059\u304B\uFF1F`, name: e.speaker ?? e.name },
            { choice: ["\u6CCA\u307E\u308B", "\u3084\u3081\u308B"], cancel: 1, then: [[{ if: { gold: e.price }, then: [{ take: { gold: e.price } }, { fadeout: true }, { me: "Inn1" }, { wait: 60 }, { recover: true }, { fadein: true }, { say: "\u304A\u306F\u3088\u3046\u3054\u3056\u3044\u307E\u3059\u3002\u3044\u3063\u3066\u3089\u3063\u3057\u3083\u3044\u3002", name: e.speaker ?? e.name }], else: [{ say: "\u304A\u91D1\u304C\u8DB3\u308A\u306A\u3044\u3088\u3046\u3067\u3059\u306D\u3002", name: e.speaker ?? e.name }] }], [{ say: "\u307E\u305F\u3069\u3046\u305E\u3002", name: e.speaker ?? e.name }]] }
          ]
        }];
      case "shop":
        return [{ image: e.image, do: [{ say: e.say ?? "\u3044\u3089\u3063\u3057\u3083\u3044\uFF01", name: e.speaker ?? e.name }, { shop: e.goods }] }];
      case "once":
        return [{ when: e.when, trigger: "auto", do: [...e.do, { selfSwitch: "A" }] }, { when: { ...e.when, selfSwitch: "A" }, do: [] }];
      default:
        return e.pages;
    }
  }
  const events = /* @__PURE__ */ new Map();
  spec2.events.forEach((e, i) => {
    const where = `events[${i}]${e.name ? `\uFF08${e.name}\uFF09` : ""}`;
    const map = mapOf(e.map, where);
    if (!map) return;
    const list = events.get(map) ?? [];
    list.push({ id: list.length + 1, name: e.name ?? `EV${String(list.length + 1).padStart(3, "0")}`, note: kStoryNote, pages: pagesOf(e, where).map((p) => page(p, where)), x: e.x, y: e.y });
    events.set(map, list);
  });
  const mapPatch = /* @__PURE__ */ new Map();
  for (const [ref, m] of Object.entries(spec2.maps ?? {})) {
    const id = mapOf(/^\d+$/.test(ref) ? Number(ref) : ref, `maps.${ref}`);
    if (!id) continue;
    const p = {};
    if (m.bgm !== void 0) {
      p.autoplayBgm = m.bgm !== null;
      p.bgm = audio(m.bgm ?? "");
    }
    if (m.displayName !== void 0) p.displayName = m.displayName;
    if (m.encounters) {
      for (const t of m.encounters) named("troop", t.troop, `maps.${ref}`);
      p.encounterList = m.encounters.map((t) => ({ regionSet: [], troopId: t.troop, weight: t.weight ?? 5 }));
    }
    if (m.encounterStep !== void 0) p.encounterStep = m.encounterStep;
    if (m.battleback) {
      p.specifyBattleback = true;
      p.battleback1Name = m.battleback[0];
      p.battleback2Name = m.battleback[1];
    }
    mapPatch.set(id, p);
  }
  for (const id of spec2.party) named("actor", id, "party");
  const actors = {};
  for (const [k, a] of Object.entries(spec2.actors ?? {})) actors[Number(k)] = { ...a.level ? { initialLevel: a.level } : {}, ...a.name ? { name: a.name } : {} };
  return {
    ok: errors.length === 0,
    events,
    mapPatch,
    actors,
    switches,
    errors,
    warnings,
    system: {
      gameTitle: spec2.title,
      startMapId: mapOf(spec2.start.map, "start"),
      startX: spec2.start.x,
      startY: spec2.start.y,
      partyMembers: spec2.party,
      switchNames: [...switches.keys()]
    }
  };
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
        const has2 = e.pages.some((pg) => pg.list.some((c) => c.code !== 0) || pg.image.characterName);
        if (has2 && !reachedEv.has(`${m.id}:${e.id}`) && reached.has(m.id)) warnings.push({ rule: "L-REACH", message: "\u59CB\u307E\u308A\u306E\u5834\u6240\u304B\u3089\u6B69\u3044\u3066\u5C4A\u304B\u306A\u3044\uFF08\u4EBA\u304C\u7F6E\u3044\u305F\u30A4\u30D9\u30F3\u30C8\uFF09", where: `${mapName(m.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09` });
        continue;
      }
      if (reachedEv.has(`${m.id}:${e.id}`)) reachedEvents++;
      else errors.push({ rule: "L-REACH", message: "\u59CB\u307E\u308A\u306E\u5834\u6240\u304B\u3089\u6B69\u3044\u3066\u5C4A\u304B\u306A\u3044\uFF08\u58C1\u306B\u56F2\u307E\u308C\u3066\u3044\u308B\u30FB\u5834\u6240\u79FB\u52D5\u304C\u3064\u306A\u304C\u3063\u3066\u3044\u306A\u3044\uFF09", where: `${mapName(m.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09` });
    }
  return { errors, warnings, reached, storyEvents, reachedEvents, reachedEventIds: reachedEv };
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
var readData = (dir2, name) => JSON.parse(readFileSync(join(dir2, "data", `${name}.json`), "utf8"));
function noteWritten(dir2, rel) {
  const f = process.env.KAEDE_MZ_WRITTEN;
  if (!f) return;
  try {
    appendFileSync(f, JSON.stringify({ mz: resolve(dir2), file: rel.replace(/\\/g, "/") }) + "\n");
  } catch {
  }
}
var writeData = (dir2, name, v) => {
  writeFileSync(join(dir2, "data", `${name}.json`), JSON.stringify(v));
  noteWritten(dir2, `data/${name}.json`);
};
var mapFile = (id) => `Map${String(id).padStart(3, "0")}`;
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
var oldBackupInProject = (dir2) => existsSync(join(dir2, "kaede-backup"));
function mapResolver(dir2) {
  const infos = readData(dir2, "MapInfos");
  return (ref) => {
    if (typeof ref === "number") return infos[ref] ? ref : null;
    if (/^\d+$/.test(ref)) return infos[Number(ref)] ? Number(ref) : null;
    if (ref.startsWith("kaede:")) {
      const want = ref.slice(6);
      for (const i of infos) if (i && existsSync(join(dir2, "data", `${mapFile(i.id)}.json`))) {
        const note = String(readData(dir2, mapFile(i.id)).note ?? "");
        if (new RegExp(`\u30DE\u30C3\u30D7 ${want} \u304B\u3089\u66F8\u304D\u51FA\u3057\u305F`).test(note)) return i.id;
      }
      return null;
    }
    return infos.find((i) => i && i.name === ref)?.id ?? null;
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

// packages/mz-ai-kit/make/mz-story.mts
var { pos, has, opt } = parseArgs(process.argv.slice(2), ["--dry", "--force"]);
var [dir, storyPath] = pos;
if (!dir || !storyPath || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-story.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> <story.json> [--dry] [--force] [--backup <\u63A7\u3048\u306E\u6240>]");
  console.log("Result: FAIL");
  process.exit(1);
}
var spec;
try {
  spec = JSON.parse(readFileSync2(storyPath, "utf8"));
} catch (e) {
  console.log(e.code === "ENOENT" ? `\u7269\u8A9E\u306E\u8A2D\u8A08\u56F3\u304C\u7121\u3044: ${storyPath}\uFF08\u5148\u306B\u8A2D\u8A08\u56F3\u3092\u4F5C\u308B\u3002\u66F8\u304D\u65B9\u306F manual/story-format.md\uFF09` : `\u7269\u8A9E\u306E\u8A2D\u8A08\u56F3\u3092\u8AAD\u3081\u306A\u3044: ${storyPath}\uFF08${e.message}\uFF09`);
  console.log("Result: FAIL");
  process.exit(1);
}
var dbName = (file) => {
  const a = readData(dir, file);
  return (id) => a[id]?.name ? String(a[id].name) : null;
};
var names = { item: dbName("Items"), weapon: dbName("Weapons"), armor: dbName("Armors"), troop: dbName("Troops"), actor: dbName("Actors") };
var sys = readData(dir, "System");
var built = buildStory(spec, { mapId: mapResolver(dir), name: (k, id) => names[k](id), currency: sys.currencyUnit || "G" });
for (const e of built.errors) console.log(`\u8AA4\u308A ${e.rule} ${e.where}: ${e.message}`);
for (const w of built.warnings) console.log(`\u6CE8\u610F ${w.rule} ${w.where}: ${w.message}`);
if (!built.ok) {
  console.log(`Result: FAIL\uFF08\u8A2D\u8A08\u56F3\u306E\u8AA4\u308A ${built.errors.length}\uFF09`);
  process.exit(1);
}
console.log(`\u958B\u3044\u305F: \u30A4\u30D9\u30F3\u30C8 ${[...built.events.values()].reduce((s, l) => s + l.length, 0)}\uFF08\u30DE\u30C3\u30D7 ${built.events.size} \u679A\uFF09\u30FB\u30B9\u30A4\u30C3\u30C1 ${built.switches.size}`);
for (const info of readData(dir, "MapInfos")) {
  if (!info) continue;
  let m;
  try {
    m = readData(dir, mapFile(info.id));
  } catch {
    continue;
  }
  const gone = droppedStoryEvents(m.events ?? [], built.events.get(info.id) ?? []);
  if (gone.length) console.log(`\u6CE8\u610F \u524D\u306E\u7269\u8A9E\u306E\u30A4\u30D9\u30F3\u30C8\u304C${has("--dry") ? "\u3001\u66F8\u304D\u8FBC\u3080\u3068\u5916\u308C\u308B" : "\u5916\u308C\u308B"}: ${info.id} \u756A\u300C${info.name}\u300D\u306E ${gone.join("\u30FB")}\uFF08\u65B0\u3057\u3044\u8A2D\u8A08\u56F3\u306B\u7121\u3044\u3002${has("--dry") ? "\u66F8\u304F\u524D\u306B\u63A7\u3048\u3092\u53D6\u308B" : "\u63A7\u3048\u304B\u3089\u623B\u305B\u308B"}\uFF09`);
}
if (!has("--dry")) {
  const why = guardWrite(dir, has("--force"));
  if (why) {
    console.log(why);
    console.log("Result: FAIL");
    process.exit(1);
  }
  console.log(`\u63A7\u3048: ${backupData(dir, opt("--backup"))}`);
  if (oldBackupInProject(dir)) console.log("\u6CE8\u610F: \u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306E\u4E2D\u306B\u524D\u306E\u63A7\u3048 kaede-backup/ \u304C\u3042\u308B\u3002MZ \u3067\u66F8\u304D\u51FA\u3059\u3068\u30B2\u30FC\u30E0\u306B\u5165\u308B\u306E\u3067\u3001\u66F8\u304D\u51FA\u3059\u524D\u306B\u5916\u3078\u79FB\u3059");
  const infos = readData(dir, "MapInfos");
  for (const info of infos) {
    if (!info) continue;
    const mine = built.events.get(info.id), patch = built.mapPatch.get(info.id);
    let m;
    try {
      m = readData(dir, mapFile(info.id));
    } catch {
      continue;
    }
    const kept = (m.events ?? []).filter((e) => e && e.note !== kStoryNote);
    if (!mine && !patch && kept.length === (m.events ?? []).filter(Boolean).length) continue;
    const events = [null];
    for (const e of kept) events[e.id] = e;
    let next = events.length;
    for (const e of mine ?? []) {
      while (events[next]) next++;
      events[next] = { ...e, id: next };
      next++;
    }
    for (let i = 0; i < events.length; ++i) if (events[i] === void 0) events[i] = null;
    writeData(dir, mapFile(info.id), { ...m, ...patch, events });
  }
  const switches = [...sys.switches];
  built.system.switchNames.forEach((n, i) => {
    const id = i + 1, cur = switches[id] ?? "";
    if (cur && cur !== n && !cur.startsWith("story:")) {
      console.log(`\u30B9\u30A4\u30C3\u30C1 ${id} \u306F\u300C${cur}\u300D\u3068\u3057\u3066\u4F7F\u308F\u308C\u3066\u3044\u308B\uFF08\u7269\u8A9E\u306E\u30B9\u30A4\u30C3\u30C1\u306F 1 \u304B\u3089\u4F7F\u3046\uFF09`);
      process.exit(1);
    }
    switches[id] = `story:${n}`;
  });
  while (switches.length < built.switches.size + 1) switches.push("");
  writeData(dir, "System", {
    ...sys,
    gameTitle: built.system.gameTitle,
    startMapId: built.system.startMapId,
    startX: built.system.startX,
    startY: built.system.startY,
    partyMembers: built.system.partyMembers,
    switches
  });
  const actors = readData(dir, "Actors");
  for (const [id, a] of Object.entries(built.actors)) if (actors[Number(id)]) Object.assign(actors[Number(id)], a);
  writeData(dir, "Actors", actors);
}
var lint = lintMzProject(readLintProject(dir));
for (const e of lint.errors) console.log(`\u8AA4\u308A ${e.rule} ${e.where}: ${e.message}`);
for (const w of lint.warnings) console.log(`\u6CE8\u610F ${w.rule} ${w.where}: ${w.message}`);
console.log(`\u70B9\u691C: \u7269\u8A9E\u306E\u30A4\u30D9\u30F3\u30C8 ${lint.storyEvents} \u306E\u3046\u3061\u3001\u59CB\u307E\u308A\u304B\u3089\u5C4A\u304F ${lint.reachedEvents}`);
console.log(lint.errors.length === 0 ? "Result: PASS" : `Result: FAIL\uFF08\u70B9\u691C\u306E\u8AA4\u308A ${lint.errors.length}\uFF09`);
process.exit(lint.errors.length === 0 ? 0 : 1);
