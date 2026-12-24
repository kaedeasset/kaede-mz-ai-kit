#!/usr/bin/env node
import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/check/playkit/mz-playkit.mjs
import { mkdirSync as mkdirSync2, mkdtempSync, readFileSync as readFileSync4, rmSync, writeFileSync as writeFileSync3 } from "node:fs";
import { tmpdir } from "node:os";
import { join as join5, resolve as resolve3 } from "node:path";
import { parseArgs } from "node:util";

// packages/mz-ai-kit/common/battle-run.mjs
function runBattles({ troop, level, attack, runs, party, equip, items }) {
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
      const a2 = new Game_Action(this);
      a2.setAttack();
      this.setAction(i, a2);
    }
    this.setActionState("waiting");
  } : A.__playAuto;
  let wins = 0, turns = 0, hpLeft = 0, mpUsed = 0;
  const equipBad = [];
  for (let n = 0; n < runs; n++) {
    DataManager.setupNewGame();
    if (party?.length) $gameParty._actors = [...party];
    for (const a2 of $gameParty.members()) {
      a2.changeLevel(level, false);
      for (const it of equip?.[a2.actorId()] ?? []) {
        const item = it > 0 ? $dataWeapons[it] : $dataArmors[-it], label = `\u30A2\u30AF\u30BF\u30FC ${a2.actorId()} \u306E${it > 0 ? "\u6B66\u5668" : "\u9632\u5177"} ${Math.abs(it)}${item ? `\uFF08${item.name}\uFF09` : ""}`, slot = item ? a2.equipSlots().indexOf(item.etypeId) : -1;
        if (slot >= 0) a2.forceChangeEquip(slot, item);
        if (n === 0 && (slot < 0 || a2.equips()[slot] !== item)) equipBad.push(item ? `${label}\u306F\u7740\u3051\u3089\u308C\u306A\u3044` : `${label} \u304C\u7121\u3044`);
      }
      a2.recoverAll();
    }
    for (const it of items ?? []) $gameParty.gainItem($dataItems[it.id], it.count);
    const sum = (k) => $gameParty.members().reduce((s, a2) => s + a2[k], 0), mp0 = sum("mp");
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
  return { troopName: $dataTroops[troop].name, wins, turns, hpLeft, mpUsed, equipBad, ms: Math.round(performance.now() - t0) };
}

// packages/mz-ai-kit/common/serve.mjs
import { readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
var kTypes = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".ogg": "audio/ogg", ".m4a": "audio/mp4", ".woff": "font/woff", ".ttf": "font/ttf", ".wasm": "application/wasm" };
async function serveDir(dir, onMissing = () => {
}) {
  const root = resolve(dir);
  const server = createServer((q, r) => {
    const path = decodeURIComponent((q.url ?? "/").split("?")[0]), file = normalize(join(root, path === "/" ? "index.html" : path));
    try {
      if (!file.startsWith(root + sep) || !statSync(file).isFile()) throw new Error("\u7121\u3044");
      const body = readFileSync(file);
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

// packages/mz-ai-kit/check/playkit/browser.mjs
async function openGame(dir, seed = 1) {
  const { chromium } = await import("playwright").catch(() => {
    throw new Error("Playwright \u304C\u7121\u3044\u3002npm install \u3068 npx playwright install chromium \u3092\u56DE\u3059");
  });
  const errors = [], { url, server } = await serveDir(dir, (path) => {
    if (!/favicon/.test(path)) errors.push(`\u7121\u3044\u30D5\u30A1\u30A4\u30EB: ${path}`);
  });
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
  const page2 = await browser.newPage({ viewport: { width: 816, height: 624 } });
  page2.on("pageerror", (e) => errors.push(e.message));
  await page2.addInitScript("window.__name = (f) => f;");
  await page2.addInitScript((s) => {
    Math.random = () => {
      s = s + 1831565813 >>> 0;
      let t = Math.imul(s ^ s >>> 15, s | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }, seed);
  const close = async () => {
    await browser.close();
    server.close();
  };
  try {
    await page2.goto(url);
    await page2.waitForFunction(() => document.getElementById("errorPrinter")?.innerText || window.SceneManager?._scene instanceof window.Scene_Title && window.SceneManager._scene.isStarted(), null, { timeout: 6e4 });
    const ng = await page2.evaluate(() => document.getElementById("errorPrinter")?.innerText);
    if (ng) throw new Error(ng.replace(/\s+/g, " "));
    await page2.evaluate(() => Graphics._app.ticker.stop());
  } catch (e) {
    await close();
    throw new Error(`\u4F5C\u54C1\u304C\u30BF\u30A4\u30C8\u30EB\u307E\u3067\u958B\u304B\u306A\u3044: ${e.message.split("\n")[0]}`);
  }
  return { page: page2, errors, close };
}

// packages/mz-ai-kit/check/playkit/battle.mjs
var kHands = ["\u81EA\u52D5\u6226\u95D8", "\u653B\u6483\u3060\u3051"];
async function battle(dir, fights) {
  if (!fights?.length) throw new Error("\u8A2D\u5B9A\u306B battle \u304C\u7121\u3044");
  const { page: page2, close } = await openGame(dir), rows = [], problems = [];
  try {
    for (const f of fights) for (const level of f.levels ?? [1]) for (const hand of kHands) {
      const runs = f.runs ?? 200, sum = await page2.evaluate(runBattles, { troop: f.troop, level, attack: hand !== kHands[0], runs, party: f.party, equip: f.equip });
      if (sum.equipBad.length) throw new Error(sum.equipBad.join("\u30FB"));
      const r = { troopName: sum.troopName, win: sum.wins / runs, turns: sum.turns / runs, left: sum.hpLeft / runs };
      rows.push({ name: f.name ?? r.troopName, level, hand, runs, ...r });
      if (hand === kHands[0] && (r.win < (f.min ?? 0) || r.win > (f.max ?? 1))) problems.push(`${f.name ?? r.troopName} \u30EC\u30D9\u30EB ${level}: \u52DD\u7387 ${(r.win * 100).toFixed(1)}% \u304C\u3001\u6C7A\u3081\u305F\u5E45\uFF08${(f.min ?? 0) * 100}\u301C${(f.max ?? 1) * 100}%\uFF09\u306E\u5916`);
    }
  } catch (e) {
    problems.push(e.message.split("\n")[0]);
  }
  await close();
  return { what: "\u6A21\u64EC\u6226", problems, rows, summary: `${rows.length} \u901A\u308A` };
}
var battleTable = (rows) => ["| \u76F8\u624B | \u30EC\u30D9\u30EB | \u624B | \u56DE\u6570 | \u52DD\u7387 | \u5E73\u5747\u30BF\u30FC\u30F3 | \u6B8B\u308A\u306E HP |", "|---|--:|---|--:|--:|--:|--:|", ...rows.map((r) => `| ${r.name} | ${r.level} | ${r.hand} | ${r.runs} | ${(r.win * 100).toFixed(1)}% | ${r.turns.toFixed(1)} | ${(r.left * 100).toFixed(0)}% |`)].join("\n");

// packages/mz-ai-kit/check/playkit/check.mjs
import { readFileSync as readFileSync2 } from "node:fs";
import { join as join2 } from "node:path";
var kDirs = [[2, 0, 1], [4, -1, 0], [6, 1, 0], [8, 0, -1]];
var key = (x, y) => `${x},${y}`;
function passable(m, x, y, d) {
  const flags = m.flags, bit = 1 << d / 2 - 1;
  for (let z = 3; z >= 0; z--) {
    const f = flags[m.data[(z * m.height + y) * m.width + x]];
    if (f & 16) continue;
    if ((f & bit) === 0) return true;
    if ((f & bit) === bit) return false;
  }
  return false;
}
function walk(m, from, solid, stops) {
  const far = /* @__PURE__ */ new Map([[key(...from), 0]]), q = [from];
  while (q.length) {
    const [x, y] = q.shift();
    if (stops.has(key(x, y)) && far.get(key(x, y)) > 0) continue;
    for (const [d, a2, b2] of kDirs) {
      const u = x + a2, v = y + b2, k = key(u, v);
      if (u < 0 || v < 0 || u >= m.width || v >= m.height || far.has(k) || solid.has(k) || !passable(m, x, y, d) || !passable(m, u, v, 10 - d)) continue;
      far.set(k, far.get(key(x, y)) + 1);
      q.push([u, v]);
    }
  }
  return far;
}
var lists = (e) => e.pages.flatMap((p) => p.list);
var jumps = (e) => lists(e).filter((c) => c.code === 201 && c.parameters[0] === 0).map((c) => c.parameters);
var isBody = (p) => p.priorityType === 1 && !p.through;
var isSolid = (e) => e.pages.some(isBody);
var isTouch = (e) => e.pages.some((p) => p.priorityType !== 1 && [1, 2].includes(p.trigger));
var isGate = (e) => isTouch(e) && lists(e).some((c) => c.code === 201 && c.indent === 0);
var isWall = (e) => e.pages.every((p) => isBody(p) && p.moveType === 0) && !lists(e).some((c) => [301, 214].includes(c.code));
var isPerson = (e) => isSolid(e) && e.pages.some((p) => /^[^!]/.test(p.image.characterName)) && !lists(e).some((c) => [301, 214].includes(c.code));
var says = (e) => e.pages.some((p) => p.trigger < 3 && p.list.some((c) => c.code !== 0));
var near = (e) => kDirs.map(([, a2, b2]) => key(e.x + a2, e.y + b2));
function check(dir, { limit = 14, ignore = "", maps: only, from = [] } = {}) {
  const read = (n) => JSON.parse(readFileSync2(join2(dir, "data", n), "utf8")), system = read("System.json"), tilesets = read("Tilesets.json"), skip = ignore ? new RegExp(ignore) : null, problems = [];
  const maps = new Map(read("MapInfos.json").filter(Boolean).map((i) => {
    const m = read(`Map${String(i.id).padStart(3, "0")}.json`);
    return [i.id, { ...m, name: i.name, flags: tilesets[m.tilesetId].flags }];
  }));
  const doors = /* @__PURE__ */ new Map(), todo = [[system.startMapId, system.startX, system.startY], ...from], reached = /* @__PURE__ */ new Map(), steps = /* @__PURE__ */ new Map();
  while (todo.length) {
    const [id, x, y] = todo.pop(), m = maps.get(id), k = `${id}:${x},${y}`;
    if (!m || doors.has(k)) continue;
    doors.set(k, [id, x, y]);
    const evs = m.events.filter(Boolean), solid = new Set(evs.filter(isWall).map((e) => key(e.x, e.y))), stops = new Set(evs.filter(isGate).map((e) => key(e.x, e.y)));
    const far = walk(m, [x, y], solid, stops);
    if (!reached.has(id)) {
      reached.set(id, /* @__PURE__ */ new Set());
      steps.set(id, /* @__PURE__ */ new Set());
    }
    for (const t of far.keys()) steps.get(id).add(t);
    const stand = (n) => far.has(n) && (!stops.has(n) || far.get(n) === 0);
    for (const e of evs) {
      const ok = far.has(key(e.x, e.y)) || isSolid(e) && near(e).some(stand);
      if (!ok) continue;
      reached.get(id).add(e.id);
      for (const [, a2, b2, c] of jumps(e)) todo.push([a2, b2, c]);
    }
  }
  for (const [id, m] of maps) {
    if (only && !only.includes(id)) continue;
    if (!reached.has(id)) {
      problems.push(`${m.name}: \u59CB\u307E\u308A\u304B\u3089\u3001\u6B69\u3044\u3066\u5165\u308C\u306A\u3044`);
      continue;
    }
    const evs = m.events.filter(Boolean), at = (e) => `${m.name}\u300C${e.name}\u300D(${e.x},${e.y})`;
    for (const e of evs) if (says(e) && !reached.get(id).has(e.id) && !skip?.test(e.name)) problems.push(`${at(e)}: \u6B69\u3044\u3066\u884C\u3051\u306A\u3044`);
    const solid = new Set(evs.filter(isWall).map((e) => key(e.x, e.y))), stops = new Set(evs.filter(isGate).map((e) => key(e.x, e.y))), seen = steps.get(id);
    for (const e of evs.filter((v) => isPerson(v) && says(v) && !jumps(v).length && !skip?.test(v.name))) {
      const sides = kDirs.filter(([d, a2, b2]) => seen.has(key(e.x + a2, e.y + b2)) && passable(m, e.x, e.y, d) && passable(m, e.x + a2, e.y + b2, 10 - d)).map(([, a2, b2]) => [e.x + a2, e.y + b2]);
      let far = 0;
      for (const side of sides) {
        const way = walk(m, side, /* @__PURE__ */ new Set([...solid, key(e.x, e.y)]), stops);
        for (const to of sides) far = Math.max(far, (way.get(key(...to)) ?? 0) - 2);
      }
      if (far >= limit) problems.push(`${at(e)}: \u7D30\u3044\u9053\u3092\u3075\u3055\u304E\u3001${far} \u6B69\u306E\u9060\u56DE\u308A\u306B\u306A\u308B`);
    }
  }
  return { what: "\u70B9\u691C", problems, summary: `\u30DE\u30C3\u30D7 ${maps.size} \u306E\u3046\u3061\u3001\u59CB\u307E\u308A\u304B\u3089\u7740\u304F ${reached.size}` };
}

// packages/mz-ai-kit/check/playkit/play.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join as join3 } from "node:path";

// packages/mz-ai-kit/check/playkit/bot.mjs
function bot(warp) {
  const B2 = window.B = { goal: "", done: false, fail: "", quiet: 0, steps: 0, t: 0, hold: 0, picks: [], closed: [] }, dirs = [[2, 0, 1], [4, -1, 0], [6, 1, 0], [8, 0, -1]], key2 = (x, y) => y * 1e3 + x;
  if (!warp) Game_Actor.prototype.isAutoBattle = () => true;
  B2.go = (name, picks = []) => Object.assign(B2, { goal: name, picks: [...picks], done: false, quiet: 0 });
  const path = (e) => {
    const near2 = e.isNormalPriority(), p = $gamePlayer, from = /* @__PURE__ */ new Map([[key2(p.x, p.y), null]]), q = [[p.x, p.y]];
    const avoid = new Set(warp ? [] : $gameMap.events().filter((o) => o !== e && !o.isNormalPriority() && o.isTriggerIn([1, 2]) && o.list().some((c) => c.code === 201 && c.indent === 0)).map((o) => key2(o.x, o.y)));
    while (q.length) {
      const [x, y] = q.shift();
      if (near2 ? Math.abs(e.x - x) + Math.abs(e.y - y) === 1 : e.x === x && e.y === y) {
        const way = [];
        for (let c = key2(x, y); from.get(c); c = from.get(c)[0]) way.unshift(from.get(c)[1]);
        return { way, x, y };
      }
      for (const [d, a2, b2] of dirs) {
        const k = key2(x + a2, y + b2);
        if (from.has(k) || avoid.has(k) || !p.canPass(x, y, d)) continue;
        from.set(k, [key2(x, y), d]);
        q.push([x + a2, y + b2]);
      }
    }
    return null;
  };
  B2.tick = () => {
    const s = SceneManager._scene;
    Input._currentState.ok = false;
    B2.t++;
    if (B2.still || !s || SceneManager.isSceneChanging() || !s.isStarted()) return;
    if (s instanceof Scene_Title) {
      B2.title = true;
      return;
    }
    if (s instanceof Scene_Gameover) {
      B2.fail = "\u6226\u3044\u306B\u8CA0\u3051\u305F";
      return;
    }
    if (!(s instanceof Scene_Map || s instanceof Scene_Battle)) {
      if (++B2.hold > 60) {
        B2.hold = 0;
        B2.closed.push(s.constructor.name);
        SceneManager.pop();
      }
      return;
    }
    if ($gameMessage.isChoice() && B2.picks.length) {
      const w = s._choiceListWindow;
      if (w?.active && w.isOpen()) {
        w.select(B2.picks.shift());
        w.processOk();
      }
      return;
    }
    if ($gameMessage.isBusy()) {
      B2.quiet = 0;
      Input._currentState.ok = B2.t % 12 < 2;
      return;
    }
    if (s instanceof Scene_Battle) {
      B2.quiet = 0;
      if (warp && BattleManager.isInputting()) {
        for (const e2 of $gameTroop.aliveMembers()) e2.gainHp(-e2.hp);
        BattleManager.checkBattleEnd();
      }
      return;
    }
    if ($gameMap.isEventRunning() || $gamePlayer.isTransferring() || $gamePlayer.isMoving()) {
      B2.quiet = 0;
      return;
    }
    if (B2.done || !B2.goal) {
      B2.quiet++;
      return;
    }
    const e = $gameMap.events().find((o) => o.event().name === B2.goal), way = e && path(e);
    if (!way) {
      B2.fail = `\u300C${B2.goal}\u300D\u307E\u3067\u884C\u3051\u306A\u3044\uFF08${$dataMap.displayName} ${$gamePlayer.x},${$gamePlayer.y}\uFF09`;
      return;
    }
    if (!warp && way.way.length) {
      $gamePlayer.moveStraight(way.way[0]);
      B2.steps++;
      if (way.way.length === 1 && !e.isNormalPriority()) B2.done = true;
      return;
    }
    if (warp) $gamePlayer.locate(way.x, way.y);
    $gamePlayer.setDirection(e.y < $gamePlayer.y ? 8 : e.y > $gamePlayer.y ? 2 : e.x < $gamePlayer.x ? 4 : 6);
    e.start();
    B2.done = true;
  };
}

// packages/mz-ai-kit/check/playkit/play.mjs
async function play(dir, { story, end: end2 = "title" } = {}, { warp = false, out = "" } = {}) {
  if (!story?.length) throw new Error("\u8A2D\u5B9A\u306B play.story \u304C\u7121\u3044");
  const { page: page2, errors, close } = await openGame(dir), problems = [];
  let shots = 0, at = "\u59CB\u307E\u308A";
  if (out) mkdirSync(out, { recursive: true });
  const shot = async (name) => {
    if (!out) return;
    const url = await page2.evaluate(() => {
      Graphics._app.render();
      return Graphics._app.view.toDataURL("image/png");
    });
    writeFileSync(join3(out, `${String(++shots).padStart(2, "0")}-${name.replace(/[\\/:*?"<>|]/g, "_")}.png`), Buffer.from(url.slice(22), "base64"));
  };
  const run = async (when) => {
    for (let i = 0; i < 3e3; i++) {
      const r = await page2.evaluate((w) => {
        const done = new Function(`return (${w})`);
        for (let k = 0; k < 40; k++) {
          B.tick();
          SceneManager.updateMain();
          if (B.fail || done()) break;
        }
        return { fail: B.fail, ok: done() };
      }, when);
      if (r.fail) throw new Error(r.fail);
      if (r.ok) return;
      await page2.waitForTimeout(4);
    }
    throw new Error("\u5148\u3078\u9032\u307E\u306A\u3044");
  };
  const lit = "SceneManager._scene.isStarted() && !(SceneManager._scene._fadeDuration > 0) && $gameScreen.brightness() === 255", onMap = "SceneManager._scene instanceof Scene_Map && SceneManager._scene.isStarted()";
  try {
    await page2.evaluate(bot, warp);
    await page2.evaluate(() => {
      DataManager.setupNewGame();
      SceneManager.goto(Scene_Map);
    });
    for (const s of story) {
      at = `\u30DE\u30C3\u30D7 ${s.map}\u300C${s.event}\u300D`;
      await run(`${onMap} && $gameMap.mapId() === ${Number(s.map)} && B.quiet >= 8`);
      if (out) {
        await run(lit);
        await shot(s.event);
      }
      await page2.evaluate(([n, c]) => B.go(n, c), [s.event, s.choose]);
      await run("B.done");
      if (out) {
        await run("B.quiet >= 8 || B.title || SceneManager._scene instanceof Scene_Battle");
        if (await page2.evaluate(() => B.still = SceneManager._scene instanceof Scene_Battle)) {
          await run(`${lit} && $gameMessage.isBusy()`);
          await page2.evaluate(() => {
            for (let k = 0; k < 60; k++) SceneManager.updateMain();
          });
          await page2.waitForTimeout(200);
          await shot(`${s.event}-\u6226\u3044`);
          await page2.evaluate(() => {
            B.still = false;
          });
        }
      }
    }
    at = "\u7D42\u308F\u308A";
    await run(end2 === "title" ? "B.title" : `${onMap} && $gameSwitches.value(${Number(end2.switch)})`);
    problems.push(...errors);
  } catch (e) {
    problems.push(`${at}: ${e.message.split("\n")[0]}`, ...errors);
    await shot("\u5916\u308C").catch(() => {
    });
  }
  const got = await page2.evaluate(() => [B.steps, B.closed]).catch(() => [0, []]);
  await close();
  const notes = got[1].length ? [`\u9589\u3058\u305F\u753B\u9762: ${[...new Set(got[1])].join("\u30FB")}\uFF08\u4E2D\u8EAB\u306F\u78BA\u304B\u3081\u3066\u3044\u306A\u3044\uFF09`] : [];
  return { what: warp ? "\u901A\u3057\u904A\u3073\uFF08\u77AC\u9593\u79FB\u52D5\uFF09" : "\u901A\u3057\u904A\u3073\uFF08\u6B69\u304F\uFF09", problems, notes, summary: warp ? "\u9053\u3068\u6226\u3044\u306E\u5F37\u3055\u306F\u3001\u78BA\u304B\u3081\u3066\u3044\u306A\u3044" : `${got[0]} \u6B69` };
}

// packages/mz-ai-kit/check/playkit/sample.mjs
import { cpSync, existsSync, readFileSync as readFileSync3, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join4, resolve as resolve2, sep as sep2 } from "node:path";
var kBugs = ["shop", "gate"];
var kMark = ".mz-playkit-sample";
var kSampleConfig = {
  check: { limit: 14 },
  play: { story: [{ map: 1, event: "\u6751\u9577" }, { map: 1, event: "\u6751\u306E\u51FA\u53E3" }, { map: 2, event: "\u6728\u306E\u9B54\u7269" }, { map: 1, event: "\u6751\u9577" }], end: "title" },
  battle: [{ name: "\u6728\u306E\u9B54\u7269", troop: 4, levels: [1, 3], runs: 200, min: 0.7 }]
};
var C = (code, parameters = [], indent = 0) => ({ code, indent, parameters });
var say = (name, ...lines) => [C(101, ["", 0, 0, 2, name]), ...lines.map((l) => C(401, [l]))];
var switchOn = (id) => C(121, [id, id, 0]);
var moveTo = (map2, x, y, dir) => C(201, [0, map2, x, y, dir, 0]);
var fight = (troop) => C(301, [0, troop, false, false]);
var toTitle = C(354);
var none = { characterIndex: 0, characterName: "", direction: 2, pattern: 1, tileId: 0 };
var page = (list, { image = {}, trigger = 0, solid = true, sw = 0 } = {}) => ({
  conditions: { actorId: 1, actorValid: false, itemId: 1, itemValid: false, selfSwitchCh: "A", selfSwitchValid: false, switch1Id: sw || 1, switch1Valid: !!sw, switch2Id: 1, switch2Valid: false, variableId: 1, variableValid: false, variableValue: 0 },
  directionFix: false,
  image: { ...none, ...image },
  list: [...list, C(0)],
  moveFrequency: 3,
  moveRoute: { list: [C(0)], repeat: true, skippable: false, wait: false },
  moveSpeed: 3,
  moveType: 0,
  priorityType: solid ? 1 : 0,
  stepAnime: false,
  through: false,
  trigger,
  walkAnime: true
});
var who = (characterName, characterIndex) => ({ image: { characterName, characterIndex } });
var kTile = { "#": 1536 + 16, ".": 1536 + 16, "=": 1536 + 17 };
var kBush = 166;
function map(template, name, rows, events) {
  const width = rows[0].length, height = rows.length, data = new Array(width * height * 6).fill(0);
  rows.forEach((r, y) => {
    if (r.length !== width) throw new Error(`\u884C\u306E\u9577\u3055\u304C\u9055\u3046: ${name} ${y}`);
    [...r].forEach((ch, x) => {
      data[y * width + x] = kTile[ch];
      if (ch === "#") data[(2 * height + y) * width + x] = kBush;
    });
  });
  return { ...template, displayName: name, width, height, tilesetId: 2, data, encounterList: [], events: [null, ...events.map(([n, x, y, ...pages], i) => ({ id: i + 1, name: n, note: "", x, y, pages }))] };
}
var kTown = [
  "#####################",
  "#...................#",
  "#...................#",
  "#...................#",
  "##########=#######.##",
  "##########=#######.##",
  "##########=#######.##",
  "##########=#######.##",
  "#.........=.........#",
  "#.........=.........#",
  "##########=##########"
];
var kRoad = [
  "###############",
  "#######.....###",
  "#=============#",
  "#######.....###",
  "###############"
];
function makeSample(base, to, bug = "") {
  const from = resolve2(base), out = resolve2(to);
  if (!existsSync(join4(from, "data/System.json")) || !existsSync(join4(from, "index.html"))) throw new Error(`MZ \u306E\u4F5C\u54C1\u306E\u30D5\u30A9\u30EB\u30C0\u30FC\u3067\u306F\u306A\u3044: ${from}`);
  if (out === from || out.startsWith(from + sep2)) throw new Error("\u4F5C\u308B\u5148\u306F\u3001\u5143\u306E\u4F5C\u54C1\u306E\u5916\u306B\u3059\u308B");
  if (existsSync(out) && !existsSync(join4(out, kMark))) throw new Error(`\u3082\u3046\u3042\u308B\u30D5\u30A9\u30EB\u30C0\u30FC\u306A\u306E\u3067\u6B62\u3081\u305F: ${out}`);
  const read = (n, dir = from) => JSON.parse(readFileSync3(join4(dir, "data", n), "utf8")), write = (n, v) => writeFileSync2(join4(out, "data", n), JSON.stringify(v));
  if (read("System.json").advanced?.windowOpacity === void 0) throw new Error("\u30A8\u30C7\u30A3\u30BF\u306E\u300C\u65B0\u898F\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u300D\u3067\u4F5C\u3063\u305F\u4F5C\u54C1\u3092\u6E21\u3059\uFF08MZ \u3092\u5165\u308C\u305F\u30D5\u30A9\u30EB\u30C0\u30FC\u306E newdata \u306F\u4F7F\u3048\u306A\u3044\uFF09");
  if ((read("Tilesets.json")[2]?.flags[kBush] & 15) !== 15) throw new Error("\u30BF\u30A4\u30EB\u30BB\u30C3\u30C8 2 \u756A\u304C\u65B0\u3057\u3044\u4F5C\u54C1\u306E\u7269\u3068\u9055\u3046\u3002\u624B\u3092\u5165\u308C\u3066\u3044\u306A\u3044\u3001\u65B0\u3057\u3044\u4F5C\u54C1\u3092\u6E21\u3059");
  cpSync(from, out, { recursive: true, filter: (f) => !/[\\/](save|\.git)$/.test(f) });
  writeFileSync2(join4(out, kMark), "");
  writeFileSync2(join4(out, "playkit.json"), JSON.stringify(kSampleConfig, null, 2));
  const blank = { ...read("Map001.json"), bgm: { name: "", pan: 0, pitch: 100, volume: 90 }, autoplayBgm: false, note: "" };
  write("Map001.json", map(blank, "\u706F\u308A\u306E\u6751", kTown, [
    ["\u6751\u9577", 10, 1, page([...say("\u6751\u9577", "\u8857\u9053\u306E\u6728\u306E\u9B54\u7269\u3092\u3001\u3057\u305A\u3081\u3066\u304F\u308C\u3002", "\u6751\u3092\u51FA\u3066\u3001\u6771\u3058\u3083\u3002"), switchOn(1)], who("People1", 2)), page([...say("\u6751\u9577", "\u706F\u308A\u304C\u3082\u3069\u3063\u305F\u3002\u3042\u308A\u304C\u3068\u3046\u3002"), toTitle], { ...who("People1", 2), sw: 2 })],
    ["\u9053\u5177\u5C4B", ...bug === "shop" ? [10, 4] : [8, 2], page(say("\u9053\u5177\u5C4B", "\u3044\u3089\u3063\u3057\u3083\u3044\u3002"), who("People1", 4))],
    ["\u6751\u306E\u51FA\u53E3", 10, 10, page([moveTo(2, 3, 2, 6)], { trigger: 1, solid: false })]
  ]));
  write("Map002.json", map(blank, "\u6771\u306E\u8857\u9053", kRoad, [
    ["\u6751\u3078", ...bug === "gate" ? [5, 2] : [1, 2], page([moveTo(1, 10, 9, 8)], { trigger: 1, solid: false })],
    ["\u6728\u306E\u9B54\u7269", 12, 2, page([...say("", "\u6728\u306E\u9B54\u7269\u304C\u3001\u9053\u3092\u3075\u3055\u3044\u3067\u3044\u308B\u3002"), fight(4), switchOn(2), ...say("", "\u9B54\u7269\u306F\u3001\u3057\u305A\u304B\u306B\u306A\u3063\u305F\u3002"), moveTo(1, 10, 9, 8)], who("Monster", 3)), page([], { solid: false, sw: 2 })]
  ]));
  const info = (id, name) => ({ id, expanded: false, name, order: id, parentId: 0, scrollX: 0, scrollY: 0 });
  write("MapInfos.json", [null, info(1, "\u706F\u308A\u306E\u6751"), info(2, "\u6771\u306E\u8857\u9053")]);
  const system = read("System.json");
  Object.assign(system, { gameTitle: "\u706F\u308A\u306E\u6751\uFF08\u898B\u672C\uFF09", startMapId: 1, startX: 10, startY: 3, partyMembers: [1, 4, 6, 7] });
  system.switches[1] = "\u983C\u307E\u308C\u305F";
  system.switches[2] = "\u9B54\u7269\u3092\u3057\u305A\u3081\u305F";
  write("System.json", system);
  return out;
}

// packages/mz-ai-kit/check/playkit/mz-playkit.mjs
var kHelp = `\u4F7F\u3044\u65B9: node bin/mz-playkit.mjs <\u547D\u4EE4> \u2026\uFF08\u30EA\u30DD\u30B8\u30C8\u30EA\u306E\u4E2D\u3067\u306F node packages/mz-ai-kit/bin/mz-ai-kit.mjs playkit <\u547D\u4EE4> \u2026\uFF09
  sample <\u65B0\u3057\u3044\u4F5C\u54C1> <\u4F5C\u308B\u5148> [--bug ${kBugs.join("|")}]   \u898B\u672C\u306E RPG \u3092\u7D44\u3080\uFF08--bug \u306F\u3001\u308F\u3056\u3068\u5165\u308C\u308B\u4E0D\u5177\u5408\uFF09
  check  <\u4F5C\u54C1> [\u8A2D\u5B9A.json]                      \u52D5\u304B\u3055\u305A\u306B\u3001\u884C\u3051\u306A\u3044\u6240\u3068\u9060\u56DE\u308A\u3092\u63A2\u3059
  play   <\u4F5C\u54C1> <\u8A2D\u5B9A.json> [--warp] [--out <\u6240>] \u59CB\u3081\u304B\u3089\u7D42\u308F\u308A\u307E\u3067\u904A\u3070\u305B\u308B
  battle <\u4F5C\u54C1> <\u8A2D\u5B9A.json>                      \u6226\u3044\u3092\u304F\u308A\u8FD4\u3057\u3001\u52DD\u7387\u3092\u51FA\u3059
  all    <\u4F5C\u54C1> <\u8A2D\u5B9A.json> --out <\u6240>            \u4E0A\u306E 3 \u3064\u3092\u540C\u6642\u306B\u56DE\u3057\u3001\u5831\u544A\u66F8\u3092\u66F8\u304F
  selftest <\u65B0\u3057\u3044\u4F5C\u54C1>                          \u3053\u306E\u9053\u5177\u304C\u3001\u308F\u3056\u3068\u5165\u308C\u305F\u4E0D\u5177\u5408\u3092\u898B\u3064\u3051\u3089\u308C\u308B\u304B\u3092\u78BA\u304B\u3081\u308B
\u3069\u308C\u3082\u3001\u4F5C\u54C1\u306F\u8AAD\u3080\u3060\u3051\u3002\u7D42\u4E86\u30B3\u30FC\u30C9\u306F 0 = \u5408\u683C\u30FB1 = \u5916\u308C\u3042\u308A\u30FB2 = \u4F7F\u3044\u65B9\u306E\u8AA4\u308A`;
var { values: opt, positionals: [cmd, a, b] } = parseArgs({ allowPositionals: true, options: { bug: { type: "string" }, warp: { type: "boolean" }, out: { type: "string" }, help: { type: "boolean" } } });
var usage = (why) => {
  console.log(why ? `${why}

${kHelp}` : kHelp);
  console.log("Result: FAIL");
  process.exit(2);
};
var config = (f) => {
  try {
    return f ? JSON.parse(readFileSync4(f, "utf8")) : {};
  } catch (e) {
    return usage(`\u8A2D\u5B9A\u304C\u8AAD\u3081\u306A\u3044: ${f}\uFF08${e.message}\uFF09`);
  }
};
var line = (r) => {
  for (const n of r.notes ?? []) console.log(`\u30FB${n}`);
  for (const p of r.problems) console.log(`\u2716 ${p}`);
  console.log(`${r.what}: ${r.summary}`);
  return r.problems.length === 0;
};
var end = (ok) => {
  console.log(`Result: ${ok ? "PASS" : "FAIL"}`);
  process.exitCode = ok ? 0 : 1;
};
if (!cmd || opt.help) usage();
if (!a || ["sample", "play", "battle", "all"].includes(cmd) && !b || cmd === "all" && !opt.out) usage(`\u5F15\u6570\u304C\u8DB3\u308A\u306A\u3044: ${cmd}`);
if (opt.bug && !kBugs.includes(opt.bug)) usage(`\u77E5\u3089\u306A\u3044\u4E0D\u5177\u5408: ${opt.bug}`);
try {
  if (cmd === "sample") {
    console.log(`\u4F5C\u3063\u305F: ${makeSample(a, b, opt.bug)}`);
    end(true);
  } else if (cmd === "check") end(line(check(a, config(b).check)));
  else if (cmd === "play") end(line(await play(a, config(b).play, { warp: opt.warp, out: opt.out })));
  else if (cmd === "battle") {
    const r = await battle(a, config(b).battle);
    console.log(battleTable(r.rows));
    end(line(r));
  } else if (cmd === "all") end(await all(a, config(b), resolve3(opt.out)));
  else if (cmd === "selftest") end(await selftest(a));
  else usage(`\u77E5\u3089\u306A\u3044\u547D\u4EE4: ${cmd}`);
} catch (e) {
  console.log(`\u2716 ${e.message}`);
  end(false);
}
async function all(dir, c, out) {
  mkdirSync2(out, { recursive: true });
  const rs = await Promise.all([check(dir, c.check), c.play && play(dir, c.play, { out: join5(out, "shots") }), c.battle && battle(dir, c.battle)].filter(Boolean)), ok = rs.map(line).every(Boolean);
  const md = [`# \u78BA\u304B\u3081\u306E\u7D50\u679C: ${ok ? "\u5408\u683C" : "\u5916\u308C\u3042\u308A"}`, "", "| \u78BA\u304B\u3081 | \u7D50\u679C | \u5916\u308C |", "|---|---|--:|", ...rs.map((r) => `| ${r.what} | ${r.summary} | ${r.problems.length} |`), ""];
  for (const r of rs) if (r.problems.length) md.push(`## \u5916\u308C: ${r.what}`, "", ...r.problems.map((p) => `- ${p}`), "");
  const fights = rs.find((r) => r.rows);
  if (fights) md.push("## \u6A21\u64EC\u6226", "", battleTable(fights.rows), "");
  writeFileSync3(join5(out, "report.md"), md.join("\n"));
  writeFileSync3(join5(out, "report.json"), JSON.stringify(rs, null, 2));
  console.log(`\u66F8\u3044\u305F: ${join5(out, "report.md")}`);
  return ok;
}
async function selftest(base) {
  const want = { "": [true, true, true], shop: [false, true, true], gate: [false, false, true] }, root = mkdtempSync(join5(tmpdir(), "mz-playkit-")), c = kSampleConfig;
  try {
    const rows = await Promise.all(Object.entries(want).map(async ([bug, w]) => {
      const dir = makeSample(base, join5(root, bug || "good"), bug), rs = await Promise.all([check(dir, c.check), play(dir, c.play), play(dir, c.play, { warp: true })]), got = rs.map((r) => r.problems.length === 0);
      return { name: bug || "\u4E0D\u5177\u5408\u306A\u3057", got, ok: got.every((g, i) => g === w[i]), why: rs.flatMap((r) => r.problems.map((p) => `${r.what}: ${p}`)) };
    }));
    console.log(["| \u898B\u672C | \u70B9\u691C | \u6B69\u3044\u3066\u904A\u3076 | \u77AC\u9593\u79FB\u52D5\u3067\u904A\u3076 | \u671F\u5F85\u3069\u304A\u308A |", "|---|---|---|---|---|", ...rows.map((r) => `| ${r.name} | ${r.got.map((g) => g ? "\u5408\u683C" : "\u898B\u3064\u3051\u305F").join(" | ")} | ${r.ok ? "\u25CB" : "\xD7"} |`)].join("\n"));
    for (const r of rows) for (const w of r.why) console.log(`  ${r.name} \u2014 ${w}`);
    return rows.every((r) => r.ok);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
