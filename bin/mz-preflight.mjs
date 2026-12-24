import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/claude/mz-preflight.mts
import { existsSync as existsSync2, readFileSync as readFileSync2 } from "node:fs";
import { join as join2, resolve as resolve2 } from "node:path";

// packages/mz-ai-kit/common/core/MzPreflight.ts
function judgePreflight(f, purpose2, o = {}) {
  const items = [];
  if (purpose2 === "claude") {
    items.push(f.claudeVersion ? { id: "claude", level: "ok", message: `Claude Code ${f.claudeVersion}` } : { id: "claude", level: "ng", message: "Claude Code \u304C\u898B\u3064\u304B\u3089\u306A\u3044", fix: "Claude Code \u3092\u5165\u308C\u308B\uFF08manual/files.md \u306E\u300C\u8981\u308B\u7269\u300D\uFF09" });
    if (f.apiKey) items.push({ id: "login", level: "ok", message: "API \u30AD\u30FC\u3067\u56DE\u3059\uFF08ANTHROPIC_API_KEY\uFF09" });
    else if (f.loggedIn === true) items.push({ id: "login", level: "ok", message: "\u30ED\u30B0\u30A4\u30F3\u3057\u3066\u3044\u308B" });
    else if (f.loggedIn === false) items.push({ id: "login", level: "ng", message: "Claude \u306B\u30ED\u30B0\u30A4\u30F3\u3057\u3066\u3044\u306A\u3044\uFF08\u5207\u308C\u3066\u3044\u308B\uFF09", fix: "\u7AEF\u672B\u3067 claude auth login \u3092\u56DE\u3059" });
    else items.push({ id: "login", level: "warn", message: "\u30ED\u30B0\u30A4\u30F3\u3057\u3066\u3044\u308B\u304B\u5206\u304B\u3089\u306A\u3044", fix: "\u983C\u3093\u3067\u300COAuth\u300D\u306E\u5916\u308C\u304C\u51FA\u305F\u3089\u3001\u7AEF\u672B\u3067 claude auth login \u3092\u56DE\u3059" });
    if (f.trusted === true) items.push({ id: "trust", level: "ok", message: "\u4F5C\u696D\u306E\u30D5\u30A9\u30EB\u30C0\u3092\u4FE1\u983C\u3057\u3066\u3044\u308B" });
    else if (f.trusted === false) items.push({ id: "trust", level: "ng", message: "\u4F5C\u696D\u306E\u30D5\u30A9\u30EB\u30C0\u3092 Claude \u3067\u4FE1\u983C\u3057\u3066\u3044\u306A\u3044\u3002\u3053\u306E\u307E\u307E\u3060\u3068\u30AD\u30C3\u30C8\u306E\u53F0\u672C\u304C\u5168\u90E8\u65AD\u3089\u308C\u308B", fix: "Claude \u306E\u30A2\u30D7\u30EA\u304B\u7AEF\u672B\u306E claude \u3067\u4F5C\u696D\u306E\u30D5\u30A9\u30EB\u30C0\u3092 1 \u5EA6\u958B\u304D\u3001\u300C\u4FE1\u983C\u3059\u308B\u300D\u3092\u9078\u3076" });
    else items.push({ id: "trust", level: "warn", message: "\u4F5C\u696D\u306E\u30D5\u30A9\u30EB\u30C0\u3092\u4FE1\u983C\u3057\u305F\u304B\u5206\u304B\u3089\u306A\u3044", fix: "\u983C\u3093\u3067\u53F0\u672C\u304C\u65AD\u3089\u308C\u305F\u3089\u3001Claude \u306E\u30A2\u30D7\u30EA\u3067\u4F5C\u696D\u306E\u30D5\u30A9\u30EB\u30C0\u3092 1 \u5EA6\u958B\u3044\u3066\u4FE1\u983C\u3059\u308B" });
  }
  if (f.mzEditorOpen) {
    items.push(purpose2 === "claude" && o.allowMzOpen ? { id: "mzEditor", level: "warn", message: "MZ \u306E\u30A8\u30C7\u30A3\u30BF\u304C\u958B\u3044\u3066\u3044\u308B\u3002\u3053\u306E\u983C\u307F\u3067\u306F MZ \u306B\u66F8\u304B\u306A\u3044", fix: "MZ \u306B\u66F8\u304F\u983C\u307F\uFF08\u30DE\u30C3\u30D7\u30FB\u30C7\u30FC\u30BF\u30D9\u30FC\u30B9\u30FB\u30A4\u30D9\u30F3\u30C8\uFF09\u306F\u3001MZ \u3092\u9589\u3058\u3066\u304B\u3089" } : { id: "mzEditor", level: "ng", message: "MZ \u306E\u30A8\u30C7\u30A3\u30BF\u304C\u958B\u3044\u3066\u3044\u308B\u3002\u958B\u3044\u305F\u307E\u307E\u66F8\u304F\u3068 MZ \u306E\u4FDD\u5B58\u3067\u6D88\u3048\u308B\u306E\u3067\u3001\u66F8\u304F\u53F0\u672C\u306F\u6B62\u307E\u308B", fix: purpose2 === "claude" ? "MZ \u306E\u30A8\u30C7\u30A3\u30BF\u3092\u9589\u3058\u308B\u3002MZ \u306B\u66F8\u304B\u306A\u3044\u983C\u307F\uFF08\u6587\u66F8\u3060\u3051\uFF09\u306A\u3089\u300CMZ \u3092\u958B\u3044\u305F\u307E\u307E\u983C\u3080\u300D\u3092\u9078\u3076" : "MZ \u306E\u30A8\u30C7\u30A3\u30BF\u3092\u9589\u3058\u308B" });
  } else items.push({ id: "mzEditor", level: "ok", message: "MZ \u306E\u30A8\u30C7\u30A3\u30BF\u306F\u9589\u3058\u3066\u3044\u308B" });
  items.push(f.busy ? { id: "busy", level: "ng", message: `${f.busy}\u304C\u56DE\u3063\u3066\u3044\u308B`, fix: "\u7D42\u308F\u308B\u304B\u6B62\u3081\u308B\u307E\u3067\u5F85\u3064" } : { id: "busy", level: "ok", message: "\u307B\u304B\u306B\u56DE\u3063\u3066\u3044\u308B\u7269\u306F\u7121\u3044" });
  return { ok: items.every((i) => i.level !== "ng"), items };
}
function loginFromStatus(stdout) {
  try {
    const v = JSON.parse(stdout).loggedIn;
    return typeof v === "boolean" ? v : null;
  } catch {
    return null;
  }
}
var normPath = (p) => p.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
function trustFromConfig(config, work2) {
  const projects = config?.projects;
  if (!projects || typeof projects !== "object") return null;
  const trusted = new Set(Object.entries(projects).filter(([, v]) => v?.hasTrustDialogAccepted === true).map(([k]) => normPath(k)));
  for (let p = normPath(work2); p; p = p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "") if (trusted.has(p)) return true;
  return false;
}
function preflightLines(r2) {
  const mark = { ok: "OK  ", warn: "\u6CE8\u610F", ng: "NG  " };
  return r2.items.map((i) => `${mark[i.level]} ${i.message}${i.fix && i.level !== "ok" ? ` \u2192 ${i.fix}` : ""}`);
}

// packages/mz-ai-kit/common/mz-project.mts
import { execFileSync, spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";

// packages/pixel/src/png.ts
var kSignature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
var latin1 = new TextDecoder("latin1");

// packages/mz-ai-kit/common/mz-project.mts
function mzEditorRunning() {
  if (process.platform !== "win32") return false;
  try {
    return /RPGMZ\.exe/i.test(execFileSync("tasklist", ["/FI", "IMAGENAME eq RPGMZ.exe"], { encoding: "utf8" }));
  } catch {
    return false;
  }
}
var claudeCmd = (claude, args) => /\.m?js$/.test(claude) ? [process.execPath, [claude, ...args]] : [claude, args];
function gatherPreflight(o) {
  const claude = o.claude ?? "claude", need = o.needClaude ?? true;
  let claudeVersion = null, loggedIn = null, trusted = null;
  if (need) {
    const v = spawnSync(...claudeCmd(claude, ["--version"]), { encoding: "utf8", timeout: 2e4 });
    claudeVersion = v.status === 0 ? v.stdout.trim() || "\uFF08\u7248\u304C\u51FA\u306A\u3044\uFF09" : null;
    if (claudeVersion && !process.env.ANTHROPIC_API_KEY) loggedIn = loginFromStatus(spawnSync(...claudeCmd(claude, ["auth", "status"]), { encoding: "utf8", timeout: 2e4 }).stdout ?? "");
    const cfg = process.env.CLAUDE_CONFIG_DIR ? join(process.env.CLAUDE_CONFIG_DIR, ".claude.json") : join(homedir(), ".claude.json");
    try {
      trusted = trustFromConfig(JSON.parse(readFileSync(cfg, "utf8")), resolve(o.work));
    } catch {
      trusted = null;
    }
  }
  return { claudeVersion, loggedIn, apiKey: !!process.env.ANTHROPIC_API_KEY, trusted, mzEditorOpen: mzEditorRunning(), busy: o.busy ?? null };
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

// packages/mz-ai-kit/claude/mz-preflight.mts
var { pos, opt, has } = parseArgs(process.argv.slice(2), ["--mz-open"]);
var [workArg] = pos;
var purpose = opt("--for") ?? "claude";
if (!workArg || !existsSync2(workArg) || purpose !== "claude" && purpose !== "write") {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-preflight.mjs <\u4F5C\u696D\u306E\u30D5\u30A9\u30EB\u30C0> [--for claude|write] [--mz-open] [--claude <claude \u306E\u9053>]");
  console.log("  --for claude: Claude \u306B\u983C\u3080\u524D\uFF08\u65E2\u5B9A\uFF09\u30FBwrite: MZ \u306B\u66F8\u304F\u53F0\u672C\u306E\u524D\u3002--mz-open: MZ \u3092\u958B\u3044\u305F\u307E\u307E\u983C\u3080\uFF08MZ \u306B\u66F8\u304B\u306A\u3044\u983C\u307F\uFF09");
  console.log("Result: FAIL");
  process.exit(1);
}
var work = resolve2(workArg);
function busy() {
  const lock = join2(work, "studio", "claude.lock");
  if (!existsSync2(lock)) return null;
  try {
    const l = JSON.parse(readFileSync2(lock, "utf8"));
    process.kill(l.pid, 0);
    return `Claude \u306E\u983C\u307F\uFF08pid ${l.pid}\uFF09`;
  } catch {
    return null;
  }
}
var r = judgePreflight(gatherPreflight({ work, claude: opt("--claude") ?? "claude", busy: busy(), needClaude: purpose === "claude" }), purpose, { allowMzOpen: has("--mz-open") });
for (const line of preflightLines(r)) console.log(line);
console.log(r.ok ? "Result: PASS" : `Result: FAIL\uFF08${r.items.filter((i) => i.level === "ng").length}\uFF09`);
process.exit(r.ok ? 0 : 1);
