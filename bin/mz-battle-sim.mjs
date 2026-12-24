import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/check/mz-battle-sim.mts
import { mkdirSync as mkdirSync2, readFileSync as readFileSync3, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join3 } from "node:path";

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

// packages/mz-ai-kit/common/core/MzBalance.ts
function judgeSims(spec2, rows2) {
  return rows2.map((row) => {
    const c = spec2.cases?.find((x) => x.name === row.case);
    const winRate = row.runs ? row.wins / row.runs : 0;
    const judgeBy = (c?.strategies ?? ["auto"])[0];
    let ok = true, why = "";
    if (c && row.strategy === judgeBy) {
      if (c.min !== void 0 && winRate < c.min) {
        ok = false;
        why = `\u52DD\u7387 ${(winRate * 100).toFixed(0)}% \u304C\u4E0B\u9650 ${(c.min * 100).toFixed(0)}% \u3088\u308A\u4F4E\u3044`;
      }
      if (c.maxTurns !== void 0 && row.turns > c.maxTurns) {
        ok = false;
        why = `${why ? `${why}\u30FB` : ""}\u5E73\u5747 ${row.turns.toFixed(1)} \u30BF\u30FC\u30F3\u304C\u4E0A\u9650 ${c.maxTurns} \u3088\u308A\u9577\u3044`;
      }
    }
    return { row, winRate, ok, why };
  });
}

// packages/mz-ai-kit/common/mz-project.mts
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";

// packages/pixel/src/png.ts
var kSignature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
var latin1 = new TextDecoder("latin1");

// packages/mz-ai-kit/common/mz-project.mts
var isMzProject = (dir2) => existsSync(join(dir2, "data", "System.json")) && existsSync(join(dir2, "js", "rmmz_core.js"));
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

// packages/mz-ai-kit/common/serve.mjs
import { readFileSync as readFileSync2, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join as join2, normalize, resolve as resolve2, sep } from "node:path";
var kTypes = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".ogg": "audio/ogg", ".m4a": "audio/mp4", ".woff": "font/woff", ".ttf": "font/ttf", ".wasm": "application/wasm" };
async function serveDir(dir2, onMissing = () => {
}) {
  const root = resolve2(dir2);
  const server = createServer((q, r) => {
    const path = decodeURIComponent((q.url ?? "/").split("?")[0]), file = normalize(join2(root, path === "/" ? "index.html" : path));
    try {
      if (!file.startsWith(root + sep) || !statSync(file).isFile()) throw new Error("\u7121\u3044");
      const body = readFileSync2(file);
      r.writeHead(200, { "content-type": kTypes[extname(file).toLowerCase()] ?? "application/octet-stream" });
      r.end(body);
    } catch {
      onMissing(path);
      r.writeHead(404);
      r.end();
    }
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${server.address().port}/index.html`, server };
}

// packages/mz-ai-kit/common/mz-browser.mts
function noBrowser(what, how) {
  console.log(`${what}\u304C\u7121\u3044\u3002${how}`);
  console.log("Result: FAIL");
  process.exit(1);
}
async function openMz(dir2, o = {}) {
  const pw = await import("playwright").catch(() => null);
  if (!pw) noBrowser("\u81EA\u52D5\u3067\u904A\u3076\u90E8\u54C1\uFF08Playwright\uFF09", "\u30AD\u30C3\u30C8\u306E\u30D5\u30A9\u30EB\u30C0\u3067 npm install \u3092\u56DE\u3059");
  const { chromium } = pw;
  const { url, server } = await serveDir(dir2);
  const browser = await chromium.launch({ headless: !o.headed, args: ["--autoplay-policy=no-user-gesture-required"] }).catch((e) => {
    server.close();
    if (/Executable doesn't exist/.test(e.message)) noBrowser("\u81EA\u52D5\u3067\u904A\u3076\u30D6\u30E9\u30A6\u30B6\uFF08Chromium\uFF09", "\u30AD\u30C3\u30C8\u306E\u30D5\u30A9\u30EB\u30C0\u3067 npx playwright install chromium \u3092\u56DE\u3059");
    throw e;
  });
  const ctx = await browser.newContext({ viewport: { width: 816, height: 624 }, ...o.video ? { recordVideo: { dir: o.video, size: { width: 816, height: 624 } } } : {} });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  o.onPage?.(page);
  await page.addInitScript("window.__name = (f) => f;");
  const speed = Math.max(1, Math.floor(o.speed ?? 1));
  await page.addInitScript(`(() => {
    const speed = ${speed}, mute = ${o.mute ? "true" : "false"};
    const t = setInterval(() => {
      const w = window;
      if (!w.SceneManager || !w.AudioManager) return;
      clearInterval(t);
      if (speed > 1) { const f = w.SceneManager.determineRepeatNumber; w.SceneManager.determineRepeatNumber = function (dt) { return f.call(this, dt) * speed; }; }
      if (mute) for (const k of ['playBgm', 'playBgs', 'playMe', 'playSe', 'playStaticSe']) w.AudioManager[k] = () => {};
    }, 5);
  })();`);
  await page.goto(url);
  return { page, ctx, browser, server, errors, close: async () => {
    await ctx.close();
    await browser.close();
    server.close();
  } };
}
async function waitScene(page, name, ms = 3e4) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await page.evaluate((n) => window.SceneManager?._scene?.constructor?.name === n, name)) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

// packages/mz-ai-kit/common/battle-run.mjs
function runBattles({ troop, level, attack, runs: runs2, party, equip, items }) {
  if (!$dataTroops[troop]?.members.length) throw new Error(`\u6575\u30B0\u30EB\u30FC\u30D7 ${troop} \u304C\u7121\u3044`);
  const t0 = performance.now(), noop = new Proxy(function() {
  }, { get: (_, k) => k === "isBusy" || k === "isAnimationPlaying" ? () => false : () => 0, apply: () => 0 });
  for (const k of Object.keys(AudioManager)) if (/^(play|stop|fade)/.test(k) && typeof AudioManager[k] === "function") AudioManager[k] = () => {
  };
  const A = Game_Actor.prototype;
  A.__playAuto ??= A.makeAutoBattleActions;
  A.isAutoBattle = () => true;
  A.makeAutoBattleActions = attack ? function() {
    for (let i = 0; i < this.numActions(); i++) {
      const a = new Game_Action(this);
      a.setAttack();
      this.setAction(i, a);
    }
    this.setActionState("waiting");
  } : A.__playAuto;
  let wins = 0, turns = 0, hpLeft = 0, mpUsed = 0;
  const equipBad2 = [];
  for (let n = 0; n < runs2; n++) {
    DataManager.setupNewGame();
    if (party?.length) $gameParty._actors = [...party];
    for (const a of $gameParty.members()) {
      a.changeLevel(level, false);
      for (const it of equip?.[a.actorId()] ?? []) {
        const item = it > 0 ? $dataWeapons[it] : $dataArmors[-it], label = `\u30A2\u30AF\u30BF\u30FC ${a.actorId()} \u306E${it > 0 ? "\u6B66\u5668" : "\u9632\u5177"} ${Math.abs(it)}${item ? `\uFF08${item.name}\uFF09` : ""}`, slot = item ? a.equipSlots().indexOf(item.etypeId) : -1;
        if (slot >= 0) a.forceChangeEquip(slot, item);
        if (n === 0 && (slot < 0 || a.equips()[slot] !== item)) equipBad2.push(item ? `${label}\u306F\u7740\u3051\u3089\u308C\u306A\u3044` : `${label} \u304C\u7121\u3044`);
      }
      a.recoverAll();
    }
    for (const it of items ?? []) $gameParty.gainItem($dataItems[it.id], it.count);
    const sum = (k) => $gameParty.members().reduce((s, a) => s + a[k], 0), mp0 = sum("mp");
    BattleManager.setup(troop, false, true);
    BattleManager._spriteset = noop;
    BattleManager._logWindow = noop;
    BattleManager.startBattle();
    for (let k = 0; k < 2e5 && BattleManager._phase !== "battleEnd"; k++) {
      $gameMessage.clear();
      BattleManager.update(true);
    }
    if ($gameTroop.isAllDead() && !$gameParty.isAllDead()) wins++;
    turns += $gameTroop.turnCount();
    hpLeft += sum("hp") / sum("mhp");
    mpUsed += mp0 - sum("mp");
    BattleManager._phase = "";
  }
  return { troopName: $dataTroops[troop].name, wins, turns, hpLeft, mpUsed, equipBad: equipBad2, ms: Math.round(performance.now() - t0) };
}

// packages/mz-ai-kit/check/mz-battle-sim.mts
var { pos, opt, has } = parseArgs(process.argv.slice(2), ["--headed"]);
var [dir, specPath] = pos;
if (!dir || !specPath || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-battle-sim.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> <balance.json> [--runs N] [--out <\u6240>]");
  console.log("Result: FAIL");
  process.exit(1);
}
var spec = JSON.parse(readFileSync3(specPath, "utf8"));
var runs = Number(opt("--runs") ?? spec.runs ?? 200);
var mz = await openMz(dir, { headed: has("--headed"), mute: true });
var rows = [];
var equipBad = /* @__PURE__ */ new Set();
try {
  if (!await waitScene(mz.page, "Scene_Title", 6e4)) throw new Error("\u30BF\u30A4\u30C8\u30EB\u306E\u753B\u9762\u306B\u306A\u3089\u306A\u3044");
  for (const c of spec.cases ?? []) for (const troop of c.troops) for (const level of c.levels) for (const strategy of c.strategies ?? ["auto", "attack"]) {
    const sum = await mz.page.evaluate(runBattles, { troop, level, attack: strategy === "attack", runs, party: spec.party ?? [], equip: c.equip, items: c.items });
    const r = { ...sum, case: c.name, troop, level, strategy, runs, turns: sum.turns / runs, hpLeft: sum.hpLeft / runs, mpUsed: sum.mpUsed / runs };
    for (const b of r.equipBad) equipBad.add(`${r.case}: ${b}`);
    rows.push(r);
    console.log(`${r.case} ${r.troopName} Lv${r.level} ${r.strategy}: \u52DD\u7387 ${(r.wins / r.runs * 100).toFixed(0)}%\u30FB${r.turns.toFixed(1)} \u30BF\u30FC\u30F3\u30FBHP \u306E\u6B8B\u308A ${(r.hpLeft * 100).toFixed(0)}%\u30FBMP ${r.mpUsed.toFixed(0)}\uFF08${r.runs} \u56DE ${r.ms} ms\uFF09`);
  }
} catch (e) {
  console.log(`\u8AA4\u308A ${String(e)}`);
}
await mz.close();
for (const e of mz.errors) console.log(`\u30DA\u30FC\u30B8\u306E\u8AA4\u308A: ${e}`);
var judged = judgeSims(spec, rows);
for (const j of judged) if (!j.ok) console.log(`\u8AA4\u308A B-RULE ${j.row.case} ${j.row.troopName} Lv${j.row.level} ${j.row.strategy}: ${j.why}`);
var out = opt("--out");
if (out) {
  mkdirSync2(out, { recursive: true });
  writeFileSync2(join3(out, "battle-sim.json"), JSON.stringify({ runs, judged }, null, 2));
  writeFileSync2(join3(out, "battle-sim.csv"), ["case,troop,level,strategy,winRate,turns,hpLeft,mpUsed,ok"].concat(judged.map((j) => [j.row.case, j.row.troopName, j.row.level, j.row.strategy, j.winRate.toFixed(3), j.row.turns.toFixed(2), j.row.hpLeft.toFixed(3), j.row.mpUsed.toFixed(1), j.ok].join(","))).join("\n") + "\n");
  console.log(`\u66F8\u3044\u305F: ${join3(out, "battle-sim.json")}`);
}
for (const b of equipBad) console.log(`\u8AA4\u308A B-EQUIP ${b}`);
var bad = judged.filter((j) => !j.ok).length + mz.errors.length + equipBad.size + (rows.length ? 0 : 1);
console.log(bad ? `Result: FAIL\uFF08${bad}\uFF09` : `Result: PASS ${rows.length} \u901A\u308A`);
process.exit(bad ? 1 : 0);
