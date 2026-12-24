import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/make/mz-db.mts
import { existsSync as existsSync2, mkdirSync as mkdirSync2, readFileSync as readFileSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join2 } from "node:path";

// packages/engine/src/fixed-math.ts
function roundHalfAway(v) {
  const t = Math.trunc(v);
  return Math.abs(v - t) >= 0.5 ? t + Math.sign(v) : t;
}

// packages/engine/src/data/PortableMath.ts
var LN2 = 0.6931471805599453;
function powInt(x, n) {
  let result = 1, base = x, k = Math.abs(n);
  while (k > 0) {
    if (k % 2 === 1) result *= base;
    base *= base;
    k = Math.floor(k / 2);
  }
  return n < 0 ? 1 / result : result;
}
function logPortable(x) {
  if (!(x > 0)) return x === 0 ? -Infinity : Number.NaN;
  if (x === Infinity) return Infinity;
  let e = 0, m = x;
  while (m > 1.4142135623730951) {
    m /= 2;
    e++;
  }
  while (m < 0.7071067811865476) {
    m *= 2;
    e--;
  }
  const s = (m - 1) / (m + 1), s2 = s * s;
  let term = s, sum = 0;
  for (let k = 1; k <= 25; k += 2) {
    sum += term / k;
    term *= s2;
  }
  return 2 * sum + e * LN2;
}
function expPortable(x) {
  if (Number.isNaN(x)) return x;
  if (x > 709.8) return Infinity;
  if (x < -745.2) return 0;
  const k = Math.floor(x / LN2 + 0.5);
  const r2 = x - k * LN2;
  let term = 1, sum = 1;
  for (let i = 1; i <= 20; i++) {
    term *= r2 / i;
    sum += term;
  }
  return sum * powInt(2, k);
}
function powPortable(x, y) {
  if (y === 0) return 1;
  if (Number.isInteger(y)) return powInt(x, y);
  if (x < 0) return Number.NaN;
  if (x === 0) return y > 0 ? 0 : Infinity;
  if (Number.isInteger(y * 2)) {
    const whole = Math.floor(y);
    return powInt(x, whole) * Math.sqrt(x);
  }
  return expPortable(y * logPortable(x));
}

// packages/engine/src/data/Inflate.ts
function buildHuffman(lengths, count) {
  const perLength = new Array(16).fill(0);
  for (let i = 0; i < count; ++i) perLength[lengths[i]]++;
  let used = 0, total = 0, maxLen = 0;
  for (let len = 1; len <= 15; ++len) {
    used += perLength[len];
    total = (total + perLength[len]) * 2;
    if (perLength[len] > 0) maxLen = len;
  }
  if (total !== 65536 && used > 1) return null;
  const bits = maxLen > 0 ? maxLen : 1;
  const table = new Int32Array(1 << bits);
  const code = new Array(16).fill(0);
  for (let len = 1, c = 0; len <= 15; ++len) {
    c = (c + (len > 1 ? perLength[len - 1] : 0)) * 2;
    code[len] = c;
  }
  for (let sym = 0; sym < count; ++sym) {
    const len = lengths[sym];
    if (len === 0) continue;
    let cur = code[len]++;
    let rev = 0;
    for (let k = 0; k < len; ++k) {
      rev = rev << 1 | cur & 1;
      cur >>>= 1;
    }
    const entry = len << 16 | sym;
    for (let j = rev; j < table.length; j += 1 << len) table[j] = entry;
  }
  return { table, bits };
}
function fixedTables() {
  const lit = new Array(288);
  for (let i = 0; i < 288; ++i) lit[i] = i <= 143 ? 8 : i <= 255 ? 9 : i <= 279 ? 7 : 8;
  const dist = new Array(32).fill(5);
  return [buildHuffman(lit, 288), buildHuffman(dist, 32)];
}
var [kFixedLit, kFixedDist] = fixedTables();

// packages/engine/src/index.ts
var STEP_MS = 1e3 / 60;

// packages/mz-ai-kit/common/core/MzDb.ts
var kDbNote = "kaede:db";
var kDbTables = ["classes", "skills", "items", "weapons", "armors", "enemies", "troops", "states"];
var kDbFiles = { classes: "Classes", skills: "Skills", items: "Items", weapons: "Weapons", armors: "Armors", enemies: "Enemies", troops: "Troops", states: "States" };
var kParams = ["mhp", "mmp", "atk", "def", "mat", "mdf", "agi", "luk"];
var kScope = { none: 0, enemy: 1, enemies: 2, "random-enemy": 3, ally: 7, allies: 8, "dead-ally": 9, "dead-allies": 10, user: 11 };
var kDamage = { none: 0, "hp-damage": 1, "mp-damage": 2, "hp-recover": 3, "mp-recover": 4, "hp-drain": 5, "mp-drain": 6 };
var kHit = { certain: 0, physical: 1, magical: 2 };
var kOccasion = { always: 0, battle: 1, menu: 2, never: 3 };
function paramCurve(l1, l99, pow = 1) {
  const a = [l1];
  for (let lv = 1; lv <= 99; ++lv) a.push(roundHalfAway(l1 + (l99 - l1) * powPortable((lv - 1) / 98, pow)));
  return a;
}
function expForLevel(p, level) {
  const [basis, extra, accA, accB] = p;
  return roundHalfAway(basis * powPortable(level - 1, 0.9 + accA / 250) * level * (level + 1) / (6 + level * level / 50 / accB) + (level - 1) * extra);
}
function checkFormula(f) {
  const b = { atk: 20, def: 10, mat: 20, mdf: 10, agi: 10, luk: 10, mhp: 100, mmp: 50, hp: 100, mp: 50, tp: 0, level: 5, hpRate: () => 1, mpRate: () => 1, isStateAffected: () => false, isActor: () => true, isEnemy: () => false };
  try {
    const v = new Function("a", "b", "v", `return (${f});`)(b, { ...b }, []);
    if (typeof v !== "number" || !Number.isFinite(v)) return `\u5024\u304C\u6570\u3067\u306A\u3044\uFF08${String(v)}\uFF09`;
    return null;
  } catch (e) {
    return String(e.message ?? e);
  }
}
var clone = (x) => JSON.parse(JSON.stringify(x));
var lookup = (map, v, where, what, errors) => {
  if (v === void 0) return void 0;
  if (typeof v === "number") return v;
  if (!(v in map)) {
    errors.push({ rule: "DB-VALUE", where, message: `${what}\u300C${v}\u300D\u306F ${Object.keys(map).join("\u30FB")} \u306E\u3069\u308C\u3067\u3082\u306A\u3044` });
    return void 0;
  }
  return map[v];
};
var paramsOf = (o) => kParams.map((k) => Number(o?.[k] ?? 0));
function buildDb(spec2, existing2, sys2) {
  const errors = [], warnings = [];
  const tables = Object.fromEntries(kDbTables.map((t) => [t, clone(existing2[t] ?? [null])]));
  const written = Object.fromEntries(kDbTables.map((t) => [t, []]));
  const has2 = (t, id) => id > 0 && (!!spec2[t]?.some((e) => e.id === id) || !!existing2[t]?.[id]?.name);
  const ref = (t, id, where, what) => {
    if (!has2(t, id)) errors.push({ rule: "DB-REF", where, message: `${what} ${id}\uFF08${kDbFiles[t]}\uFF09\u304C\u7121\u3044` });
  };
  const range = (n, list, where, what) => {
    if (n !== void 0 && (n < 0 || n >= list.length || n > 0 && !list[n])) errors.push({ rule: "DB-REF", where, message: `${what} ${n} \u306F System.json \u306B\u7121\u3044` });
  };
  for (const t of kDbTables) {
    const seen = /* @__PURE__ */ new Set();
    for (const e of spec2[t] ?? []) {
      const where = `${kDbFiles[t]} ${e.id}\uFF08${e.name}\uFF09`;
      if (!Number.isInteger(e.id) || e.id < 1) {
        errors.push({ rule: "DB-ID", where, message: "\u756A\u53F7\u306F 1 \u4EE5\u4E0A\u306E\u6574\u6570" });
        continue;
      }
      if (seen.has(e.id)) {
        errors.push({ rule: "DB-ID", where, message: "\u540C\u3058\u756A\u53F7\u304C 2 \u3064\u3042\u308B" });
        continue;
      }
      seen.add(e.id);
      const cur = existing2[t]?.[e.id];
      if (cur?.name && !String(cur.note ?? "").split("\n").includes(kDbNote) && !e.take) {
        errors.push({ rule: "DB-OWN", where, message: `\u4ECA\u3042\u308B\u300C${cur.name}\u300D\uFF08\u53F0\u672C\u304C\u66F8\u3044\u305F\u5370 ${kDbNote} \u304C\u7121\u3044\uFF09\u3092\u66FF\u3048\u308B\u3002\u66FF\u3048\u3066\u3088\u3051\u308C\u3070 take: true` });
        continue;
      }
      const base = clone(cur ?? existing2[t]?.find((x) => x) ?? {});
      if (!cur) resetNew(t, base);
      const o = fill(t, e, base, where, errors, warnings);
      o.id = e.id;
      o.name = e.name;
      const userNote = e.note ?? String(base.note ?? "").split("\n").filter((l) => l !== kDbNote).join("\n");
      o.note = userNote ? `${userNote}
${kDbNote}` : kDbNote;
      if (e.raw) Object.assign(o, clone(e.raw));
      while (tables[t].length <= e.id) tables[t].push(null);
      tables[t][e.id] = o;
      written[t].push(e.id);
      if (t === "classes") for (const l of e.learnings ?? []) ref("skills", l.skill, where, "\u899A\u3048\u308B\u30B9\u30AD\u30EB");
      if (t === "enemies") {
        for (const a of e.actions ?? []) ref("skills", a.skill, where, "\u884C\u52D5\u306E\u30B9\u30AD\u30EB");
        for (const d of e.drops ?? []) ref(d.kind === "weapon" ? "weapons" : d.kind === "armor" ? "armors" : "items", d.id, where, "\u843D\u3068\u3059\u7269");
      }
      if (t === "troops") for (const m of e.members ?? []) ref("enemies", m, where, "\u6575");
      if (t === "skills" || t === "items") {
        for (const s of e.addStates ?? []) ref("states", s.state ?? s, where, "\u4ED8\u3051\u308B\u30B9\u30C6\u30FC\u30C8");
        range(e.element, sys2.elements, where, "\u5C5E\u6027");
      }
      if (t === "skills") range(e.stype, sys2.skillTypes, where, "\u30B9\u30AD\u30EB\u30BF\u30A4\u30D7");
      if (t === "weapons") range(e.wtype, sys2.weaponTypes, where, "\u6B66\u5668\u30BF\u30A4\u30D7");
      if (t === "armors") {
        range(e.atype, sys2.armorTypes, where, "\u9632\u5177\u30BF\u30A4\u30D7");
        range(e.etype, sys2.equipTypes, where, "\u88C5\u5099\u30BF\u30A4\u30D7");
      }
    }
  }
  return { ok: errors.length === 0, tables, written, errors, warnings };
}
function fill(t, e, o, where, errors, warnings) {
  if (e.icon !== void 0) o.iconIndex = e.icon;
  if (e.description !== void 0) o.description = e.description;
  if (e.price !== void 0) o.price = e.price;
  const damage = () => {
    const type = lookup(kDamage, e.damage, where, "\u30C0\u30E1\u30FC\u30B8\u306E\u7A2E\u985E", errors);
    if (type !== void 0 || e.formula !== void 0) {
      o.damage = { ...o.damage ?? { critical: false, elementId: 0, variance: 20 }, type: type ?? o.damage?.type ?? 1, formula: e.formula ?? o.damage?.formula ?? "0" };
      if (e.element !== void 0) o.damage.elementId = e.element;
      if (e.variance !== void 0) o.damage.variance = e.variance;
      if (e.critical !== void 0) o.damage.critical = e.critical;
      if (o.damage.type > 0) {
        const why = checkFormula(o.damage.formula);
        if (why) errors.push({ rule: "DB-FORMULA", where, message: `\u5F0F\u300C${o.damage.formula}\u300D: ${why}` });
      }
    }
    const scope = lookup(kScope, e.scope, where, "\u7BC4\u56F2", errors);
    if (scope !== void 0) o.scope = scope;
    const hit = lookup(kHit, e.hit, where, "\u547D\u4E2D\u306E\u7A2E\u985E", errors);
    if (hit !== void 0) o.hitType = hit;
    const occ = lookup(kOccasion, e.occasion, where, "\u4F7F\u3048\u308B\u6642", errors);
    if (occ !== void 0) o.occasion = occ;
    if (e.animation !== void 0) o.animationId = e.animation;
    if (e.speed !== void 0) o.speed = e.speed;
    if (e.repeats !== void 0) o.repeats = e.repeats;
    if (e.successRate !== void 0) o.successRate = e.successRate;
    if (e.tpGain !== void 0) o.tpGain = e.tpGain;
    const effects = [];
    if (e.recoverHp) effects.push({ code: 11, dataId: 0, value1: e.recoverHp.rate ?? 0, value2: e.recoverHp.flat ?? 0 });
    if (e.recoverMp) effects.push({ code: 12, dataId: 0, value1: e.recoverMp.rate ?? 0, value2: e.recoverMp.flat ?? 0 });
    for (const s of e.addStates ?? []) effects.push({ code: 21, dataId: s.state ?? s, value1: s.chance ?? 1, value2: 0 });
    for (const s of e.removeStates ?? []) effects.push({ code: 22, dataId: s, value1: 1, value2: 0 });
    if (effects.length || e.effects) o.effects = [...e.effects ?? [], ...effects];
  };
  switch (t) {
    case "classes": {
      if (e.exp) o.expParams = e.exp;
      if (e.params) o.params = kParams.map((k, i) => {
        const c = e.params[k];
        if (!c) return o.params?.[i] ?? paramCurve(1, 1);
        if (c[0] > c[1] && k !== "mmp") warnings.push({ rule: "DB-CURVE", where, message: `${k} \u304C\u30EC\u30D9\u30EB 99 \u3067\u4E0B\u304C\u308B\uFF08${c[0]} \u2192 ${c[1]}\uFF09` });
        return paramCurve(c[0], c[1], c[2] ?? 1);
      });
      if (e.learnings) o.learnings = e.learnings.map((l) => ({ level: l.level, note: "", skillId: l.skill }));
      if (e.traits) o.traits = e.traits;
      break;
    }
    case "skills": {
      damage();
      if (e.mp !== void 0) o.mpCost = e.mp;
      if (e.tp !== void 0) o.tpCost = e.tp;
      if (e.stype !== void 0) o.stypeId = e.stype;
      if (e.message !== void 0) o.message1 = e.message;
      break;
    }
    case "items": {
      damage();
      if (e.consumable !== void 0) o.consumable = e.consumable;
      if (e.key) o.itypeId = 2;
      else if (e.itype !== void 0) o.itypeId = e.itype;
      break;
    }
    case "weapons":
    case "armors": {
      if (e.params) o.params = paramsOf(e.params);
      if (t === "weapons" && e.wtype !== void 0) o.wtypeId = e.wtype;
      if (t === "weapons" && e.animation !== void 0) o.animationId = e.animation;
      if (t === "armors" && e.atype !== void 0) o.atypeId = e.atype;
      if (e.etype !== void 0) o.etypeId = e.etype;
      if (e.traits) o.traits = e.traits;
      break;
    }
    case "enemies": {
      if (e.battler !== void 0) o.battlerName = e.battler;
      if (e.hue !== void 0) o.battlerHue = e.hue;
      if (e.params) o.params = paramsOf(e.params);
      if (e.exp !== void 0) o.exp = e.exp;
      if (e.gold !== void 0) o.gold = e.gold;
      if (e.actions) o.actions = e.actions.map((a) => ({ skillId: a.skill, rating: a.rating ?? 5, conditionType: a.conditionType ?? 0, conditionParam1: a.param1 ?? 0, conditionParam2: a.param2 ?? 0 }));
      if (e.drops) {
        const kinds = { item: 1, weapon: 2, armor: 3 };
        o.dropItems = [0, 1, 2].map((i) => {
          const d = e.drops[i];
          return d ? { kind: kinds[d.kind ?? "item"] ?? 1, dataId: d.id, denominator: d.denominator ?? 1 } : { kind: 0, dataId: 1, denominator: 1 };
        });
        if (e.drops.length > 3) errors.push({ rule: "DB-VALUE", where, message: "\u843D\u3068\u3059\u7269\u306F 3 \u3064\u307E\u3067\uFF08MZ \u306E\u6C7A\u307E\u308A\uFF09" });
      }
      if (e.traits) o.traits = e.traits;
      break;
    }
    case "troops": {
      if (e.members) {
        const n = e.members.length;
        if (n > 8) errors.push({ rule: "DB-VALUE", where, message: "\u6575\u306F 8 \u4F53\u307E\u3067\uFF08MZ \u306E\u6C7A\u307E\u308A\uFF09" });
        o.members = e.members.map((id, i) => ({ enemyId: id, x: roundHalfAway(408 + (i - (n - 1) / 2) * Math.min(144, 640 / Math.max(1, n))), y: 436, hidden: false }));
      }
      break;
    }
    case "states": {
      if (e.restriction !== void 0) o.restriction = e.restriction;
      if (e.turns) {
        o.minTurns = e.turns[0];
        o.maxTurns = e.turns[1];
        o.autoRemovalTiming = 2;
      }
      if (e.message !== void 0) o.message1 = e.message;
      if (e.traits) o.traits = e.traits;
      break;
    }
  }
  return o;
}
function resetNew(t, o) {
  o.note = "";
  if ("description" in o) o.description = "";
  if (t === "skills" || t === "items") o.effects = [];
  if (t === "classes") o.learnings = [];
  if (t === "enemies") {
    o.actions = [{ skillId: 1, rating: 5, conditionType: 0, conditionParam1: 0, conditionParam2: 0 }];
    o.dropItems = [0, 1, 2].map(() => ({ kind: 0, dataId: 1, denominator: 1 }));
  }
  if (t === "troops") {
    const pg = clone(o.pages?.[0] ?? {});
    pg.list = [{ code: 0, indent: 0, parameters: [] }];
    o.pages = [pg];
  }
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

// packages/mz-ai-kit/make/mz-db.mts
var { pos, opt, has } = parseArgs(process.argv.slice(2), ["--dry", "--force"]);
var [dir, specPath] = pos;
if (!dir || !specPath || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-db.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> <db.json> [--dry] [--force] [--backup <\u63A7\u3048\u306E\u6240>] [--out <\u6240>]");
  console.log("Result: FAIL");
  process.exit(1);
}
var spec = JSON.parse(readFileSync2(specPath, "utf8"));
var existing = Object.fromEntries(kDbTables.map((t) => [t, readData(dir, kDbFiles[t])]));
var sys = readData(dir, "System");
var r = buildDb(spec, existing, { elements: sys.elements, weaponTypes: sys.weaponTypes, armorTypes: sys.armorTypes, equipTypes: sys.equipTypes, skillTypes: sys.skillTypes });
var enemyDir = sys.optSideView ? "sv_enemies" : "enemies";
for (const id of r.written.enemies) {
  const n = r.tables.enemies[id].battlerName;
  if (n && !existsSync2(join2(dir, "img", enemyDir, `${n}.png`))) r.errors.push({ rule: "DB-FILE", where: `Enemies ${id}\uFF08${r.tables.enemies[id].name}\uFF09`, message: `img/${enemyDir}/${n}.png \u304C\u7121\u3044` });
}
r.ok = r.errors.length === 0;
for (const e of r.errors) console.log(`\u8AA4\u308A ${e.rule} ${e.where}: ${e.message}`);
for (const w of r.warnings) console.log(`\u6CE8\u610F ${w.rule} ${w.where}: ${w.message}`);
for (const t of kDbTables) if (r.written[t].length) console.log(`${kDbFiles[t]}: ${r.written[t].join("\u30FB")}`);
if (!r.ok) {
  console.log(`Result: FAIL\uFF08\u8AA4\u308A ${r.errors.length}\uFF09`);
  process.exit(1);
}
var out = opt("--out");
if (out) {
  mkdirSync2(out, { recursive: true });
  const rows = ["class,level,exp," + kParams.join(",")];
  for (const id of r.written.classes) {
    const c = r.tables.classes[id];
    for (const lv of [1, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 99]) rows.push([c.name, lv, lv === 1 ? 0 : expForLevel(c.expParams, lv), ...c.params.map((p) => p[lv])].join(","));
  }
  writeFileSync2(join2(out, "classes.csv"), rows.join("\n") + "\n");
  writeFileSync2(join2(out, "db-result.json"), JSON.stringify({ written: r.written, warnings: r.warnings }, null, 2));
  console.log(`\u66F8\u3044\u305F: ${join2(out, "classes.csv")}`);
}
if (!has("--dry")) {
  const why = guardWrite(dir, has("--force"));
  if (why) {
    console.log(why);
    console.log("Result: FAIL");
    process.exit(1);
  }
  console.log(`\u63A7\u3048: ${backupData(dir, opt("--backup"))}`);
  for (const t of kDbTables) if (r.written[t].length) writeData(dir, kDbFiles[t], r.tables[t]);
}
console.log("Result: PASS");
