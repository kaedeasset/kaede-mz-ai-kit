import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/check/mz-boot.mts
import { mkdirSync as mkdirSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join3 } from "node:path";

// packages/mz-ai-kit/common/serve.mjs
import { readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
var kTypes = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".png": "image/png", ".ogg": "audio/ogg", ".m4a": "audio/mp4", ".woff": "font/woff", ".ttf": "font/ttf", ".wasm": "application/wasm" };
async function serveDir(dir2, onMissing = () => {
}) {
  const root = resolve(dir2);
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
  const page2 = await ctx.newPage();
  const errors2 = [];
  page2.on("pageerror", (e) => errors2.push(String(e)));
  o.onPage?.(page2);
  await page2.addInitScript("window.__name = (f) => f;");
  const speed = Math.max(1, Math.floor(o.speed ?? 1));
  await page2.addInitScript(`(() => {
    const speed = ${speed}, mute = ${o.mute ? "true" : "false"};
    const t = setInterval(() => {
      const w = window;
      if (!w.SceneManager || !w.AudioManager) return;
      clearInterval(t);
      if (speed > 1) { const f = w.SceneManager.determineRepeatNumber; w.SceneManager.determineRepeatNumber = function (dt) { return f.call(this, dt) * speed; }; }
      if (mute) for (const k of ['playBgm', 'playBgs', 'playMe', 'playSe', 'playStaticSe']) w.AudioManager[k] = () => {};
    }, 5);
  })();`);
  await page2.goto(url);
  return { page: page2, ctx, browser, server, errors: errors2, close: async () => {
    await ctx.close();
    await browser.close();
    server.close();
  } };
}

// packages/mz-ai-kit/common/mz-project.mts
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync as readFileSync2, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join as join2, relative, resolve as resolve2 } from "node:path";

// packages/pixel/src/png.ts
var kSignature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
var latin1 = new TextDecoder("latin1");

// packages/mz-ai-kit/common/mz-project.mts
var isMzProject = (dir2) => existsSync(join2(dir2, "data", "System.json")) && existsSync(join2(dir2, "js", "rmmz_core.js"));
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

// packages/mz-ai-kit/check/mz-boot.mts
var { pos, opt } = parseArgs(process.argv.slice(2));
var [dir] = pos;
if (!dir || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-boot.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> [--at title|start|map:<\u756A\u53F7>,<x>,<y>] [--out <\u6240>] [--wait <\u79D2>]");
  console.log("Result: FAIL");
  process.exit(1);
}
var at = opt("--at") ?? "start";
var m = /^map:(\d+),(\d+),(\d+)$/.exec(at);
if (!["title", "start"].includes(at) && !m) {
  console.log(`--at \u306E\u300C${at}\u300D\u304C\u8AAD\u3081\u306A\u3044\uFF08title\u30FBstart\u30FBmap:<\u756A\u53F7>,<x>,<y>\uFF09`);
  console.log("Result: FAIL");
  process.exit(1);
}
var waitMs = Math.max(5, Number(opt("--wait") ?? 20)) * 1e3;
var d = /* @__PURE__ */ new Date();
var p2 = (n) => String(n).padStart(2, "0");
var out = opt("--out") ?? join3("out", `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}-boot`);
mkdirSync2(out, { recursive: true });
var consoleErrors = [];
var missing = [];
var t0 = Date.now();
var mz = await openMz(dir, {
  mute: true,
  onPage: (page2) => {
    page2.on("console", (msg) => {
      if (msg.type() === "error" && !/Permissions policy violation: unload|^Failed to load resource: the server responded with a status of 404/.test(msg.text())) consoleErrors.push(msg.text());
    });
    page2.on("response", (res) => {
      if (res.status() === 404) missing.push(decodeURIComponent(new URL(res.url()).pathname));
    });
    void page2.addInitScript(`(() => {
      window.__kaedeBootErrors = [];
      const t = setInterval(() => {
        const S = window.SceneManager;
        if (!S || !S.catchException) return;
        clearInterval(t);
        for (const k of ['catchException', 'catchNormalError', 'catchLoadError', 'catchUnknownError']) {
          const f = S[k];
          if (typeof f !== 'function') continue;
          S[k] = function (e) { try { window.__kaedeBootErrors.push(k + ': ' + (e && (e.stack || e.message) || String(e))); } catch (x) {} return f.apply(this, arguments); };
        }
      }, 5);
    })();`);
  }
});
var { page } = mz;
var result = { title: false, first: "", scene: false, at, mapId: null, ms: 0 };
var fails = [];
var sceneName = () => page.evaluate(() => window.SceneManager?._scene?.constructor?.name ?? "\uFF08\u7121\u3057\uFF09");
try {
  const t0s = Date.now();
  while (Date.now() - t0s < waitMs && !result.title) {
    const s = await page.evaluate(() => {
      const sc = window.SceneManager?._scene;
      return sc ? { name: sc.constructor.name, started: !!sc.isStarted?.() } : null;
    });
    if (s && s.started && s.name !== "Scene_Boot" && s.name !== "Scene_Splash") {
      result.title = true;
      result.first = s.name;
    } else await new Promise((r) => setTimeout(r, 100));
  }
  if (!result.title) fails.push(`${waitMs / 1e3} \u79D2\u3067\u6700\u521D\u306E\u753B\u9762\u306B\u6765\u306A\u3044\uFF08\u4ECA\u306E\u5834\u9762: ${await sceneName()}\uFF09`);
  else {
    await new Promise((r) => setTimeout(r, 800));
    await page.screenshot({ path: join3(out, "title.png") });
    if (at !== "title") {
      const target = m ? { id: Number(m[1]), x: Number(m[2]), y: Number(m[3]) } : null;
      await page.evaluate((t) => {
        const w = window;
        const sc = w.SceneManager._scene;
        if (typeof sc.commandNewGame === "function") sc.commandNewGame();
        else {
          w.DataManager.setupNewGame();
          w.SceneManager.goto(w.Scene_Map);
        }
        if (t) w.$gamePlayer.reserveTransfer(t.id, t.x, t.y, 2, 0);
      }, target);
      const t1 = Date.now();
      while (Date.now() - t1 < waitMs) {
        const s = await page.evaluate(() => {
          const w = window;
          const sc = w.SceneManager?._scene;
          return { map: !!sc && sc.constructor.name === "Scene_Map" && sc.isStarted?.() && !w.$gamePlayer.isTransferring(), id: w.$gameMap?.mapId?.() ?? 0 };
        });
        if (s.map && (!target || s.id === target.id)) {
          result.scene = true;
          result.mapId = s.id;
          break;
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      if (!result.scene) fails.push(`${waitMs / 1e3} \u79D2\u3067${target ? `\u30DE\u30C3\u30D7 ${target.id}` : "\u6700\u521D\u306E\u30DE\u30C3\u30D7"}\u306B\u6765\u306A\u3044\uFF08\u4ECA\u306E\u5834\u9762: ${await sceneName()}\uFF09`);
      else {
        await new Promise((r) => setTimeout(r, 1e3));
        await page.screenshot({ path: join3(out, "scene.png") });
      }
    } else result.scene = true;
  }
} catch (e) {
  fails.push(`\u8D77\u52D5\u306E\u9014\u4E2D\u3067\u6B62\u307E\u3063\u305F: ${e.message}`);
}
result.ms = Date.now() - t0;
var caught = await page.evaluate(() => window.__kaedeBootErrors ?? []).catch(() => []);
var errors = [...mz.errors, ...caught];
await mz.close();
var named = (s) => /js\/plugins\/([^/?#:)\s]+)\.js/.exec(s)?.[1] ?? null;
writeFileSync2(join3(out, "boot.json"), JSON.stringify({ ...result, errors, consoleErrors, missing, fails }, null, 1));
for (const e of errors) console.log(`\u8AA4\u308A ${named(e) ? `${named(e)}: ` : ""}${e.split("\n")[0]}`);
for (const e of consoleErrors) console.log(`\u6CE8\u610F console: ${named(e) ? `${named(e)}: ` : ""}${e.split("\n")[0]}`);
for (const f of missing) console.log(`\u6CE8\u610F \u8AAD\u3081\u306A\u3044\u30D5\u30A1\u30A4\u30EB: ${f}`);
for (const f of fails) console.log(`\u8AA4\u308A ${f}`);
console.log(`\u8D77\u52D5 ${(result.ms / 1e3).toFixed(1)} \u79D2\u30FB\u6700\u521D\u306E\u753B\u9762 ${result.title ? `OK\uFF08${result.first}\uFF09` : "NG"}\u30FB${at === "title" ? "" : `\u5834\u9762 ${result.scene ? `OK\uFF08\u30DE\u30C3\u30D7 ${result.mapId}\uFF09` : "NG"}\u30FB`}\u8AA4\u308A ${errors.length}\u30FBconsole ${consoleErrors.length}\u30FB404 ${missing.length}`);
console.log(`\u66F8\u3044\u305F: ${out}`);
var ng = errors.length + fails.length;
console.log(ng ? `Result: FAIL\uFF08\u8AA4\u308A ${ng}\uFF09` : "Result: PASS");
process.exit(ng ? 1 : 0);
