import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/make/mz-find.mts
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// packages/pixel/src/png.ts
var kSignature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
var latin1 = new TextDecoder("latin1");

// packages/mz-ai-kit/common/mz-project.mts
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

// packages/mz-ai-kit/make/mz-find.mts
var { pos, opt, has } = parseArgs(process.argv.slice(2), ["--pick", "--list"]);
if (!has("--pick") && !has("--list")) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-find.mjs --list [\u63A2\u3059\u6240\u2026] [--depth <\u6DF1\u3055>]\u30FBnode bin/mz-find.mjs --pick");
  console.log("  --list: \u3053\u306E PC \u306E MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u3092\u65B0\u3057\u3044\u9806\u306B\u4E26\u3079\u308B\u30FB--pick: \u30D5\u30A9\u30EB\u30C0\u3092\u9078\u3076\u7A93\u3092\u958B\u304F\u3002\u4F55\u3082\u66F8\u304B\u306A\u3044");
  console.log("Result: FAIL");
  process.exit(1);
}
var kSkip = /* @__PURE__ */ new Set(["Users", "ProgramData", "kaede-backup", "backup", "dist", "node_modules", ".git", "AppData", "$RECYCLE.BIN", "System Volume Information", "Windows", "Program Files", "Program Files (x86)"]);
function isMz(dir) {
  try {
    return readdirSync(dir).some((f) => f.endsWith(".rmmzproject")) && existsSync(join(dir, "data", "System.json"));
  } catch {
    return false;
  }
}
if (has("--pick")) {
  const ps = [
    "Add-Type -AssemblyName System.Windows.Forms",
    "[Console]::OutputEncoding = [Text.Encoding]::UTF8",
    "$o = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true; ShowInTaskbar = $false; Opacity = 0 }",
    "$o.Show(); $o.Activate()",
    "$d = New-Object System.Windows.Forms.FolderBrowserDialog -Property @{ Description = 'RPG Maker MZ project folder'; ShowNewFolderButton = $false }",
    "if ($d.ShowDialog($o) -eq 'OK') { $d.SelectedPath }",
    "$o.Close()"
  ].join("; ");
  const r = spawnSync("powershell", ["-NoProfile", "-STA", "-Command", ps], { encoding: "utf8" });
  const picked = (r.stdout ?? "").trim();
  if (!picked) {
    console.log("\u9078\u3070\u308C\u306A\u304B\u3063\u305F\uFF08\u7A93\u304C\u9589\u3058\u3089\u308C\u305F\uFF09");
    console.log("Result: FAIL");
    process.exit(1);
  }
  console.log(`\u9078\u3070\u308C\u305F\u6240: ${picked}`);
  console.log(isMz(picked) ? "MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8: \u306F\u3044" : "MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8: \u3044\u3044\u3048\uFF08*.rmmzproject \u3068 data/System.json \u304C\u7121\u3044\uFF09");
  console.log(isMz(picked) ? "Result: PASS" : "Result: FAIL");
  process.exit(isMz(picked) ? 0 : 1);
}
var home = homedir();
var roots = [.../* @__PURE__ */ new Set([
  ...pos.map((p) => resolve(p)),
  ...(process.env.KAEDE_MZ_FIND_ROOTS ?? "").split(";").filter(Boolean).map((p) => resolve(p)),
  join(home, "Documents"),
  join(home, "Desktop"),
  ...process.platform === "win32" ? "CDEFGHIJ".split("").map((l) => `${l}:\\`) : [],
  join(home, "OneDrive", "Documents"),
  join(home, "OneDrive", "\u30C9\u30AD\u30E5\u30E1\u30F3\u30C8"),
  join(home, "OneDrive", "Desktop"),
  join(home, "OneDrive", "\u30C7\u30B9\u30AF\u30C8\u30C3\u30D7")
])].filter((p) => existsSync(p));
var maxDepth = Number(opt("--depth") ?? "4");
var found = [];
function walk(dir, depth) {
  if (isMz(dir)) {
    found.push({ dir, at: statSync(join(dir, "data", "System.json")).mtimeMs });
    return;
  }
  if (depth >= maxDepth) return;
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return;
  }
  for (const n of names) {
    if (kSkip.has(n) || n.startsWith(".")) continue;
    const p = join(dir, n);
    try {
      if (statSync(p).isDirectory()) walk(p, depth + 1);
    } catch {
    }
  }
}
for (const r of roots) walk(r, 0);
var seen = /* @__PURE__ */ new Set();
var list = found.filter((f) => !seen.has(f.dir.toLowerCase()) && seen.add(f.dir.toLowerCase())).sort((a, b) => b.at - a.at);
console.log(`\u63A2\u3057\u305F\u6240: ${roots.join("\u30FB")}\uFF08\u6DF1\u3055 ${maxDepth}\uFF09`);
console.log(`\u898B\u3064\u304B\u3063\u305F MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8: ${list.length}\uFF08\u65B0\u3057\u3044\u9806\uFF09`);
list.slice(0, 20).forEach((f, i) => {
  const d = new Date(f.at);
  const when = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  console.log(`${i + 1}. ${f.dir}\uFF08\u6700\u5F8C\u306B\u5909\u308F\u3063\u305F: ${when}\uFF09`);
});
if (list.length > 20) console.log(`\u2026\u307B\u304B ${list.length - 20}`);
if (!list.length) console.log("\u7121\u3044\u3068\u304D\u306F --pick \u3067\u3001\u30D5\u30A9\u30EB\u30C0\u3092\u9078\u3076\u7A93\u3092\u958B\u304F");
console.log("Result: PASS");
