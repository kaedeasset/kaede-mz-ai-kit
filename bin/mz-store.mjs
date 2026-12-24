import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/release/mz-store.mts
import { copyFileSync, existsSync as existsSync2, mkdirSync as mkdirSync2, readFileSync as readFileSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join2 } from "node:path";

// packages/mz-ai-kit/common/mz-project.mts
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";

// packages/pixel/src/png.ts
var kSignature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
var latin1 = new TextDecoder("latin1");

// packages/mz-ai-kit/common/mz-project.mts
var isMzProject = (dir) => existsSync(join(dir, "data", "System.json")) && existsSync(join(dir, "js", "rmmz_core.js"));
var readData = (dir, name) => JSON.parse(readFileSync(join(dir, "data", `${name}.json`), "utf8"));
var mapFile = (id) => `Map${String(id).padStart(3, "0")}`;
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

// packages/mz-ai-kit/release/mz-store.mts
var { pos, opt } = parseArgs(process.argv.slice(2));
var [work] = pos;
var mz = opt("--mz");
var pt = opt("--playtest");
if (!work || !mz || !isMzProject(mz)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-store.mjs <\u4F5C\u696D\u306E\u30D5\u30A9\u30EB\u30C0> --mz <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> [--playtest <mz-playtest \u306E out>]");
  console.log("Result: FAIL");
  process.exit(1);
}
var section = (md2, h) => {
  const m = new RegExp(`## ${h}\\s*\\n([\\s\\S]*?)(?=\\n## |$)`).exec(md2);
  const t = m?.[1].trim() ?? "";
  return t && !/^<.*>$/.test(t) ? t : "";
};
var planPath = join2(work, "docs", "01-plan", "plan.md");
var plan = existsSync2(planPath) ? readFileSync2(planPath, "utf8") : "";
var sys = readData(mz, "System");
var maps = 0;
var battles = 0;
for (const i of readData(mz, "MapInfos")) if (i && existsSync2(join2(mz, "data", `${mapFile(i.id)}.json`))) {
  ++maps;
  for (const e of readData(mz, mapFile(i.id)).events ?? []) for (const p of e?.pages ?? []) for (const c of p.list ?? []) if (c.code === 301) ++battles;
}
var enemies = readData(mz, "Enemies").filter((x) => x?.name).length;
var r = pt && existsSync2(join2(pt, "result.json")) ? JSON.parse(readFileSync2(join2(pt, "result.json"), "utf8")) : null;
var minutes = r ? Math.round(r.steps.reduce((s, x) => s + x.ms, 0) * (r.speed ?? 1) / 6e4) : null;
var d = /* @__PURE__ */ new Date();
var p2 = (n) => String(n).padStart(2, "0");
var out = join2(work, "out", `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}-mz-store`);
mkdirSync2(join2(out, "shots"), { recursive: true });
var shots = [];
for (const s of r?.shots ?? []) if (!/title|stuck|error/.test(s.step) && existsSync2(join2(pt, s.file))) {
  copyFileSync(join2(pt, s.file), join2(out, "shots", s.file));
  shots.push(`${s.file}\uFF08${s.step}\uFF09`);
}
var md = `# \u30B9\u30C8\u30A2\u306E\u6587\uFF08\u4E0B\u66F8\u304D\uFF09: ${sys.gameTitle ?? ""}

\u53F0\u672C mz-store \u304C\u66F8\u3044\u305F\u4E0B\u66F8\u304D\u3002\u58F2\u308A\u6587\u53E5\u306F\u4EBA\u304C\u66F8\u304D\u76F4\u3059\u3002\u6570\u306F MZ \u306E\u30C7\u30FC\u30BF\u3068\u81EA\u52D5\u306E\u904A\u3073\u304B\u3089\u6570\u3048\u305F\u7269\u3002

## \u77ED\u3044\u8AAC\u660E

${section(plan, "\u58F2\u308A") || "<plan.md \u306E\u300C\u58F2\u308A\u300D\u304C\u7A7A\u30021 \u884C\u3067\u66F8\u304F>"}

## \u9577\u3044\u8AAC\u660E

${section(plan, "\u904A\u3073\u306E\u82AF") || "<plan.md \u306E\u300C\u904A\u3073\u306E\u82AF\u300D\u304C\u7A7A>"}

## \u7279\u5FB4\uFF08\u6570\u306F\u53F0\u672C\u304C\u6570\u3048\u305F\u7269\uFF09

- \u30DE\u30C3\u30D7 ${maps} \u679A\u30FB\u6575 ${enemies} \u7A2E\u30FB\u6C7A\u307E\u3063\u305F\u6226\u3044 ${battles}
- \u81EA\u52D5\u306E\u904A\u3073\u3067\u6700\u5F8C\u307E\u3067\u901A\u3063\u305F\u6642\u9593: ${minutes !== null ? `\u7D04 ${minutes} \u5206\uFF08\u5BC4\u308A\u9053\u306A\u3057\u30FB\u4EBA\u304C\u904A\u3076\u3068\u3082\u3063\u3068\u9577\u3044\uFF09` : "\uFF08--playtest \u3092\u6E21\u3059\u3068\u5165\u308B\uFF09"}
- ${section(plan, "\u9577\u3055") ? "\u9577\u3055\u306E\u76EE\u5B89\u306F plan.md \u306E\u8868\u3092\u5199\u3059" : "<\u9577\u3055>"}

## \u30B9\u30AF\u30EA\u30FC\u30F3\u30B7\u30E7\u30C3\u30C8\u306E\u5019\u88DC

${shots.map((s) => `- shots/${s}`).join("\n") || "- \uFF08--playtest \u3092\u6E21\u3059\u3068\u3001\u81EA\u52D5\u306E\u904A\u3073\u306E\u753B\u9762\u304B\u3089\u4E26\u3079\u308B\uFF09"}

\u5927\u304D\u3055\u3068\u679A\u6570\u306F Steamworks \u306E\u6C7A\u307E\u308A\u3067\u78BA\u304B\u3081\u308B\uFF08\u3053\u306E\u53F0\u672C\u306F\u78BA\u304B\u3081\u3066\u3044\u306A\u3044\uFF09\u3002
`;
writeFileSync2(join2(out, "store-draft.md"), md);
console.log(md);
console.log(`\u66F8\u3044\u305F: ${join2(out, "store-draft.md")}`);
console.log("Result: PASS");
