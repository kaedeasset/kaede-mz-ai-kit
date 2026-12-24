import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/check/mz-economy.mts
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
function expForLevel(p, level) {
  const [basis, extra, accA, accB] = p;
  return roundHalfAway(basis * powPortable(level - 1, 0.9 + accA / 250) * level * (level + 1) / (6 + level * level / 50 / accB) + (level - 1) * extra);
}

// packages/mz-ai-kit/common/core/MzBalance.ts
var troopExp = (t, enemies) => (t?.members ?? []).reduce((s, m) => s + Number(enemies[m.enemyId]?.exp ?? 0), 0);
var troopGold = (t, enemies) => (t?.members ?? []).reduce((s, m) => s + Number(enemies[m.enemyId]?.gold ?? 0), 0);
function economy(inp) {
  const rows = [], errors = [];
  const exp2 = /* @__PURE__ */ new Map();
  for (const a of inp.party) {
    const actor = inp.actors[a];
    exp2.set(a, expForLevel(inp.classes[actor?.classId]?.expParams ?? [30, 20, 30, 30], actor?.initialLevel ?? 1));
  }
  const levelOf = (a) => {
    const actor = inp.actors[a], p = inp.classes[actor?.classId]?.expParams ?? [30, 20, 30, 30], max = actor?.maxLevel ?? 99;
    let lv = actor?.initialLevel ?? 1;
    while (lv < max && expForLevel(p, lv + 1) <= (exp2.get(a) ?? 0)) ++lv;
    return lv;
  };
  let gold = inp.startGold;
  inp.route.forEach((st, i) => {
    const id = inp.mapId(st.map);
    const m = id === null ? void 0 : inp.maps.get(id);
    if (!m) {
      errors.push(`\u9053\u7B4B ${i + 1}: \u30DE\u30C3\u30D7 ${st.map} \u304C\u7121\u3044`);
      return;
    }
    const enc = m.encounterList.filter((e) => inp.troops[e.troopId]);
    const w = enc.reduce((s, e) => s + e.weight, 0);
    const expPer = w ? enc.reduce((s, e) => s + troopExp(inp.troops[e.troopId], inp.enemies) * e.weight, 0) / w : 0;
    const goldPer = w ? enc.reduce((s, e) => s + troopGold(inp.troops[e.troopId], inp.enemies) * e.weight, 0) / w : 0;
    let fixedExp = 0, fixedGold = 0, chestGold = 0;
    const shop = [];
    for (const e of m.events) for (const pg of e?.pages ?? []) for (const c of pg.list ?? []) {
      const a = c.parameters;
      if (c.code === 301 && a[0] === 0) {
        fixedExp += troopExp(inp.troops[a[1]], inp.enemies);
        fixedGold += troopGold(inp.troops[a[1]], inp.enemies);
      }
      if (c.code === 125 && a[0] === 0 && a[1] === 0) chestGold += Number(a[2]);
      if ((c.code === 302 || c.code === 605) && a[0] !== void 0) {
        const table = [inp.items, inp.weapons, inp.armors][a[0]];
        const it = table?.[a[1]];
        if (it) shop.push({ name: it.name, price: a[2] === 1 ? Number(a[3]) : Number(it.price) });
      }
    }
    const arriveLevel = inp.party.map(levelOf), arriveGold = roundHalfAway(gold);
    const battles = st.battles ?? 0;
    const gain = expPer * battles + fixedExp;
    for (const a of inp.party) exp2.set(a, (exp2.get(a) ?? 0) + gain);
    gold += goldPer * battles + fixedGold + chestGold;
    const leaveLevel = inp.party.map(levelOf);
    let ok = true, why = "";
    const lo = Math.min(...leaveLevel), hi = Math.max(...leaveLevel);
    if (st.minLevel !== void 0 && lo < st.minLevel) {
      ok = false;
      why = `\u51FA\u308B\u6642\u306E\u30EC\u30D9\u30EB ${lo} \u304C ${st.minLevel} \u3088\u308A\u4F4E\u3044`;
    }
    if (st.maxLevel !== void 0 && hi > st.maxLevel) {
      ok = false;
      why = `\u51FA\u308B\u6642\u306E\u30EC\u30D9\u30EB ${hi} \u304C ${st.maxLevel} \u3088\u308A\u9AD8\u3044`;
    }
    rows.push({ stage: i + 1, map: m.name, battles, expPerBattle: roundHalfAway(expPer), goldPerBattle: roundHalfAway(goldPer), fixedExp, fixedGold, chestGold, arriveLevel, leaveLevel, arriveGold, leaveGold: roundHalfAway(gold), shop, ok, why });
  });
  return { rows, errors };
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

// packages/mz-ai-kit/check/mz-economy.mts
var { pos, opt } = parseArgs(process.argv.slice(2));
var [dir, specPath] = pos;
if (!dir || !specPath || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-economy.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> <balance.json> [--out <\u6240>]");
  console.log("Result: FAIL");
  process.exit(1);
}
var spec = JSON.parse(readFileSync2(specPath, "utf8"));
var sys = readData(dir, "System");
var maps = /* @__PURE__ */ new Map();
for (const i of readData(dir, "MapInfos")) if (i && existsSync2(join2(dir, "data", `${mapFile(i.id)}.json`))) {
  const m = readData(dir, mapFile(i.id));
  maps.set(i.id, { name: i.name, encounterList: m.encounterList ?? [], events: m.events ?? [] });
}
var r = economy({
  route: spec.route ?? [],
  mapId: mapResolver(dir),
  maps,
  troops: readData(dir, "Troops"),
  enemies: readData(dir, "Enemies"),
  actors: readData(dir, "Actors"),
  classes: readData(dir, "Classes"),
  items: readData(dir, "Items"),
  weapons: readData(dir, "Weapons"),
  armors: readData(dir, "Armors"),
  party: spec.party?.length ? spec.party : sys.partyMembers,
  startGold: 0
});
for (const e of r.errors) console.log(`\u8AA4\u308A ${e}`);
console.log("\u6BB5  \u5834\u6240                     \u6226\u3044  1 \u6226\u306E\u7D4C\u9A13\u5024/\u304A\u91D1  \u56FA\u5B9A  \u5B9D\u7BB1  \u7740\u304FLv \u2192 \u51FA\u308BLv   \u8CA1\u5E03\uFF08\u7740\u304F \u2192 \u51FA\u308B\uFF09  \u5E97");
for (const x of r.rows) {
  const shop = x.shop.length ? `${x.shop.length} \u54C1 ${Math.min(...x.shop.map((s) => s.price))}\u301C${Math.max(...x.shop.map((s) => s.price))}` : "-";
  console.log(`${String(x.stage).padStart(2)}  ${x.map.padEnd(22)} ${String(x.battles).padStart(4)}  ${String(x.expPerBattle).padStart(6)}/${String(x.goldPerBattle).padEnd(6)}  ${String(x.fixedExp).padStart(5)} ${String(x.chestGold).padStart(5)}  ${x.arriveLevel.join("/")} \u2192 ${x.leaveLevel.join("/")}  ${x.arriveGold} \u2192 ${x.leaveGold}  ${shop}${x.ok ? "" : `  \u8AA4\u308A ${x.why}`}`);
}
var out = opt("--out");
if (out) {
  mkdirSync2(out, { recursive: true });
  writeFileSync2(join2(out, "economy.json"), JSON.stringify(r, null, 2));
  console.log(`\u66F8\u3044\u305F: ${join2(out, "economy.json")}`);
}
var bad = r.errors.length + r.rows.filter((x) => !x.ok).length;
console.log(bad ? `Result: FAIL\uFF08${bad}\uFF09` : `Result: PASS ${r.rows.length} \u6BB5`);
process.exit(bad ? 1 : 0);
