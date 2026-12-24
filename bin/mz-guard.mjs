import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/claude/mz-guard.mts
import { resolve } from "node:path";

// packages/mz-ai-kit/common/core/MzGuard.ts
var normDir = (p) => p.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
function isUnder(file, dir) {
  const f = normDir(file), d = normDir(dir);
  return !!d && (f === d || f.startsWith(d + "/"));
}
var kEditTools = /* @__PURE__ */ new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);
var kShellTools = /* @__PURE__ */ new Set(["Bash", "PowerShell"]);
function guardTool(tool, input, mz2) {
  if (!mz2) return null;
  const i = input ?? {};
  if (kEditTools.has(tool)) {
    const f = String(i.file_path ?? i.notebook_path ?? "");
    return f && isUnder(f, mz2) ? `MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306E\u30D5\u30A1\u30A4\u30EB\u306F\u624B\u3067\u76F4\u3055\u306A\u3044\uFF08${f}\uFF09\u3002\u53F0\u672C\uFF08node bin/mz-story.mjs\u30FBmz-db.mjs\u30FBmz-samplemap.mjs \u306A\u3069\uFF09\u3092\u901A\u3057\u3066\u66F8\u304F` : null;
  }
  if (kShellTools.has(tool)) {
    const cmd = String(i.command ?? "");
    if (!normDir(cmd).includes(normDir(mz2))) return null;
    return /^\s*node\s+(\.[\\/])?bin[\\/]mz-[a-z-]+\.mjs(\s|$)/.test(cmd) ? null : "MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u3092\u30B7\u30A7\u30EB\u306E\u30B3\u30DE\u30F3\u30C9\u3067\u89E6\u3089\u306A\u3044\u3002\u8AAD\u3080\u306E\u306F Read\u30FBGrep\u30FBGlob\u3001\u66F8\u304F\u306E\u306F\u53F0\u672C\uFF08node bin/mz-\u2026.mjs\uFF09\u3067\u884C\u3046";
  }
  return null;
}
var kKitScript = /^\s*node\s+(\.[\\/])?bin[\\/]mz-[a-z-]+\.mjs(\s|$)/;
function guardOutside(tool, input, kit2) {
  const i = input ?? {};
  if (kEditTools.has(tool)) {
    const f = String(i.file_path ?? i.notebook_path ?? "");
    return f && !isUnder(f, kit2) ? `\u30AD\u30C3\u30C8\u306E\u30D5\u30A9\u30EB\u30C0\u306E\u5916\u306E\u30D5\u30A1\u30A4\u30EB\u306F\u76F4\u3055\u306A\u3044\uFF08${f}\uFF09\u3002MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u3078\u306F\u3001\u53F0\u672C\uFF08node bin/mz-story.mjs \u306A\u3069\uFF09\u3092\u901A\u3057\u3066\u66F8\u304F` : null;
  }
  if (!kShellTools.has(tool)) return null;
  const root = normDir(kit2);
  for (const part of String(i.command ?? "").split(/&&|\|\||[;|\n]/)) {
    if (kKitScript.test(part)) continue;
    const s = part.replace(/\\/g, "/").replace(/(^|[\s"'=(])\/([a-z])\//gi, "$1$2:/").toLowerCase();
    const away = [...s.matchAll(/(?<![a-z0-9])[a-z]:\//g)].some((m) => {
      const r = s.slice(m.index);
      return !r.startsWith(root) || /[^/\s"')]/.test(r.charAt(root.length));
    });
    if (away || /(^|[\s"'=(/])\.\.(\/|["'\s)]|$)/.test(s) || /(^|[\s"'=(])~(\/|\s|$)|\$home|\$env:|%[a-z]+%/.test(s)) return "\u30AD\u30C3\u30C8\u306E\u30D5\u30A9\u30EB\u30C0\u306E\u5916\u3092\u3001\u30B7\u30A7\u30EB\u306E\u30B3\u30DE\u30F3\u30C9\u3067\u89E6\u3089\u306A\u3044\u3002\u8AAD\u3080\u306E\u306F Read\u30FBGrep\u30FBGlob\u3001\u66F8\u304F\u306E\u306F\u53F0\u672C\uFF08node bin/mz-\u2026.mjs\uFF09\u3067\u884C\u3046";
  }
  return null;
}

// packages/mz-ai-kit/claude/mz-guard.mts
var mz = process.env.KAEDE_MZ_DIR ?? "";
var kit = resolve(process.env.CLAUDE_PROJECT_DIR ?? process.cwd());
var parts = [];
for await (const c of process.stdin) parts.push(c);
var why = null;
try {
  const j = JSON.parse(Buffer.concat(parts).toString("utf8") || "{}");
  const tool = String(j.tool_name ?? ""), input = { ...j.tool_input };
  for (const k of ["file_path", "notebook_path"]) if (input[k]) input[k] = resolve(j.cwd ?? kit, String(input[k]));
  why = mz ? guardTool(tool, input, mz) : guardOutside(tool, input, kit);
} catch {
}
if (why) {
  console.error(why);
  process.exit(2);
}
