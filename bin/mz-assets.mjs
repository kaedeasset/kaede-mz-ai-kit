import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/release/mz-assets.mts
import { existsSync as existsSync2, mkdirSync as mkdirSync2, readdirSync as readdirSync2, readFileSync as readFileSync2, statSync, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join2, relative as relative2 } from "node:path";

// packages/mz-ai-kit/common/core/MzAssets.ts
function collectUses(d) {
  const uses2 = /* @__PURE__ */ new Map();
  const add = (dir2, name, where) => {
    if (!name) return;
    const k = `${dir2}/${name}`;
    uses2.set(k, [...uses2.get(k) ?? [], where]);
  };
  const s = d.system ?? {};
  const audio = (dir2, a, where) => add(`audio/${dir2}`, a?.name, where);
  add("img/titles1", s.title1Name, "System \u306E\u984C\u306E\u7D75");
  add("img/titles2", s.title2Name, "System \u306E\u984C\u306E\u67A0");
  audio("bgm", s.titleBgm, "System \u306E\u984C\u306E BGM");
  audio("bgm", s.battleBgm, "System \u306E\u6226\u3044\u306E BGM");
  audio("me", s.victoryMe, "System \u306E\u52DD\u3061\u306E ME");
  audio("me", s.defeatMe, "System \u306E\u8CA0\u3051\u306E ME");
  audio("me", s.gameoverMe, "System \u306E\u30B2\u30FC\u30E0\u30AA\u30FC\u30D0\u30FC\u306E ME");
  (s.sounds ?? []).forEach((x, i) => audio("se", x, `System \u306E\u52B9\u679C\u97F3 ${i}`));
  for (const v of ["boat", "ship", "airship"]) {
    add("img/characters", s[v]?.characterName, `System \u306E\u4E57\u308A\u7269 ${v}`);
    audio("bgm", s[v]?.bgm, `System \u306E\u4E57\u308A\u7269 ${v}`);
  }
  add("img/battlebacks1", s.battleback1Name, "System \u306E\u6226\u3044\u306E\u80CC\u666F");
  add("img/battlebacks2", s.battleback2Name, "System \u306E\u6226\u3044\u306E\u80CC\u666F");
  for (const a of d.actors) if (a) {
    const w = `Actors ${a.id}\uFF08${a.name}\uFF09`;
    add("img/characters", a.characterName, w);
    add("img/faces", a.faceName, w);
    add("img/sv_actors", a.battlerName, w);
  }
  for (const e of d.enemies) if (e) add(s.optSideView ? "img/sv_enemies" : "img/enemies", e.battlerName, `Enemies ${e.id}\uFF08${e.name}\uFF09`);
  for (const t of d.tilesets) if (t) for (const n of t.tilesetNames ?? []) add("img/tilesets", n, `Tilesets ${t.id}\uFF08${t.name}\uFF09`);
  for (const a of d.animations) if (a) {
    const w = `Animations ${a.id}\uFF08${a.name}\uFF09`;
    if (a.effectName) add("effects", a.effectName, w);
    add("img/animations", a.animation1Name, w);
    add("img/animations", a.animation2Name, w);
    for (const t of [...a.soundTimings ?? [], ...a.timings ?? []]) audio("se", t?.se, w);
  }
  const route = (where, r2) => {
    for (const m of r2?.list ?? []) {
      if (m.code === 41) add("img/characters", m.parameters?.[0], where);
      if (m.code === 44) audio("se", m.parameters?.[0], where);
    }
  };
  const list = (where, l) => {
    for (const c of l) {
      const a = c.parameters ?? [];
      switch (c.code) {
        case 101:
          add("img/faces", a[0], where);
          break;
        case 231:
          add("img/pictures", a[1], where);
          break;
        case 241:
        case 132:
          audio("bgm", a[0], where);
          break;
        case 245:
          audio("bgs", a[0], where);
          break;
        case 249:
        case 133:
        case 139:
          audio("me", a[0], where);
          break;
        case 250:
          audio("se", a[0], where);
          break;
        case 261:
          add("movies", a[0], where);
          break;
        case 283:
          add("img/battlebacks1", a[0], where);
          add("img/battlebacks2", a[1], where);
          break;
        case 284:
          add("img/parallaxes", a[0], where);
          break;
        case 140:
          audio("bgm", a[1], where);
          break;
        case 322:
          add("img/characters", a[1], where);
          add("img/faces", a[3], where);
          add("img/sv_actors", a[5], where);
          break;
        case 323:
          add("img/characters", a[1], where);
          break;
        case 205:
          route(where, a[1]);
          break;
      }
    }
  };
  for (const m of d.maps) {
    if (!m) continue;
    const w = `${m.__name ?? "\u30DE\u30C3\u30D7"}`;
    if (m.autoplayBgm) audio("bgm", m.bgm, w);
    if (m.autoplayBgs) audio("bgs", m.bgs, w);
    add("img/parallaxes", m.parallaxName, w);
    if (m.specifyBattleback) {
      add("img/battlebacks1", m.battleback1Name, w);
      add("img/battlebacks2", m.battleback2Name, w);
    }
    for (const e of m.events ?? []) if (e) for (const pg of e.pages ?? []) {
      add("img/characters", pg.image?.characterName, `${w} \u306E ${e.name}`);
      if (pg.moveType === 3) route(`${w} \u306E ${e.name}`, pg.moveRoute);
      list(`${w} \u306E ${e.name}`, pg.list ?? []);
    }
  }
  for (const ce of d.commonEvents) if (ce) list(`\u30B3\u30E2\u30F3\u30A4\u30D9\u30F3\u30C8 ${ce.name}`, ce.list ?? []);
  for (const t of d.troops) if (t) for (const pg of t.pages ?? []) list(`\u6575\u306E\u7FA4\u308C ${t.name}`, pg.list ?? []);
  return uses2;
}
var globRe = (g) => new RegExp(`^${g.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")}$`);
function checkAssets(files2, uses2, ledger2, always = ["img/system/", "effects/Texture/"]) {
  const base = (f) => f.replace(/\.[^./]+$/, "");
  const have = new Set(files2.map(base));
  const rules = (ledger2.rules ?? []).map((r2) => ({ ...r2, re: globRe(r2.match) }));
  const rows = files2.map((f) => {
    const entry = ledger2.files?.[f] ?? ledger2.files?.[base(f)] ?? rules.find((r2) => r2.re.test(f) || r2.re.test(base(f))) ?? null;
    return { file: f, used: uses2.get(base(f)) ?? [], entry };
  });
  const missing = [];
  for (const [k, w] of uses2) if (!have.has(k)) missing.push({ file: k, where: w[0] });
  const noSource = rows.filter((r2) => !r2.entry?.source).map((r2) => r2.file);
  const unused = rows.filter((r2) => !r2.used.length && !r2.entry?.used && !always.some((a) => r2.file.startsWith(a))).map((r2) => r2.file);
  const credits = [...new Set(rows.filter((r2) => r2.entry?.credit && (r2.used.length || r2.entry.used)).map((r2) => r2.entry.credit))];
  return { rows, missing, noSource, unused, credits };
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
var writeOut = (file, data) => {
  mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(file, data);
};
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

// packages/mz-ai-kit/release/mz-assets.mts
var { pos, opt } = parseArgs(process.argv.slice(2));
var [dir, ledgerPath] = pos;
if (!dir || !isMzProject(dir)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-assets.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> [assets-ledger.json] [--init <\u5E33\u9762>] [--out <\u6240>]");
  console.log("Result: FAIL");
  process.exit(1);
}
var files = [];
var walk = (d) => {
  if (!existsSync2(d)) return;
  for (const n of readdirSync2(d)) {
    const f = join2(d, n);
    if (statSync(f).isDirectory()) walk(f);
    else if (/\.(png|ogg|m4a|efkefc|webm|mp4)$/i.test(n)) files.push(relative2(dir, f).replace(/\\/g, "/"));
  }
};
for (const top of ["img", "audio", "effects", "movies"]) walk(join2(dir, top));
var maps = [];
for (const i of readData(dir, "MapInfos")) if (i && existsSync2(join2(dir, "data", `${mapFile(i.id)}.json`))) maps.push({ ...readData(dir, mapFile(i.id)), __name: `Map${String(i.id).padStart(3, "0")}\uFF08${i.name}\uFF09` });
var uses = collectUses({
  system: readData(dir, "System"),
  maps,
  commonEvents: readData(dir, "CommonEvents"),
  troops: readData(dir, "Troops"),
  actors: readData(dir, "Actors"),
  enemies: readData(dir, "Enemies"),
  tilesets: readData(dir, "Tilesets"),
  animations: readData(dir, "Animations")
});
var init = opt("--init");
if (init) {
  const old = existsSync2(init) ? JSON.parse(readFileSync2(init, "utf8")) : {};
  const used = files.filter((f) => uses.has(f.replace(/\.[^./]+$/, "")));
  const next = { rules: old.rules ?? [], files: { ...Object.fromEntries(used.map((f) => [f, { source: "", license: "", credit: "" }])), ...old.files ?? {} } };
  writeOut(init, JSON.stringify(next, null, 2));
  console.log(`\u5E33\u9762\u306E\u96DB\u5F62: ${init}\uFF08\u4F7F\u3063\u3066\u3044\u308B\u7D20\u6750 ${used.length}\uFF09`);
}
var ledger = ledgerPath && existsSync2(ledgerPath) ? JSON.parse(readFileSync2(ledgerPath, "utf8")) : {};
var r = checkAssets(files, uses, ledger);
for (const m of r.missing) console.log(`\u8AA4\u308A A-MISSING ${m.file}: ${m.where} \u304C\u4F7F\u3046\u306E\u306B\u3001\u30D5\u30A1\u30A4\u30EB\u304C\u7121\u3044`);
var usedNoSource = r.rows.filter((x) => x.used.length && !x.entry?.source);
for (const x of usedNoSource) console.log(`\u8AA4\u308A A-SOURCE ${x.file}: \u4F7F\u3063\u3066\u3044\u308B\u306E\u306B\u3001\u5E33\u9762\u306B\u51FA\u3069\u3053\u308D\u304C\u7121\u3044\uFF08${x.used[0]}\uFF09`);
var kinds = /* @__PURE__ */ new Map();
for (const f of r.unused) {
  const k = f.split("/").slice(0, 2).join("/");
  kinds.set(k, (kinds.get(k) ?? 0) + 1);
}
if (r.unused.length) console.log(`\u6CE8\u610F A-UNUSED \u4F7F\u3063\u3066\u3044\u306A\u3044\u7D20\u6750 ${r.unused.length}\uFF08${[...kinds].map(([k, n]) => `${k} ${n}`).join("\u30FB")}\uFF09\u3002MZ \u306E\u66F8\u304D\u51FA\u3057\u3067\u300C\u672A\u4F7F\u7528\u30D5\u30A1\u30A4\u30EB\u3092\u542B\u307E\u306A\u3044\u300D\u306B\u3059\u308B\u304B\u3001\u5E33\u9762\u3067 used: true`);
var usedN = r.rows.filter((x) => x.used.length).length;
console.log(`\u7D20\u6750 ${files.length}\u30FB\u4F7F\u3063\u3066\u3044\u308B ${usedN}\u30FB\u51FA\u3069\u3053\u308D\u3042\u308A ${r.rows.filter((x) => x.entry?.source).length}\u30FB\u30AF\u30EC\u30B8\u30C3\u30C8 ${r.credits.length}`);
var out = opt("--out");
if (out) {
  mkdirSync2(out, { recursive: true });
  writeFileSync2(join2(out, "assets.json"), JSON.stringify(r, null, 2));
  writeFileSync2(join2(out, "credits.md"), `# \u30AF\u30EC\u30B8\u30C3\u30C8\uFF08\u4E0B\u66F8\u304D\uFF09

\u5E33\u9762 ${ledgerPath ?? "(\u306A\u3057)"} \u306E credit \u304B\u3089\u4F5C\u3063\u305F\u3002\u4EBA\u304C\u8AAD\u3093\u3067\u76F4\u3059\u3002

${r.credits.map((c) => `- ${c}`).join("\n") || "- \uFF08credit \u306E\u66F8\u304B\u308C\u305F\u7D20\u6750\u304C\u7121\u3044\uFF09"}
`);
  console.log(`\u66F8\u3044\u305F: ${join2(out, "assets.json")}`);
}
var errors = r.missing.length + usedNoSource.length;
console.log(errors ? `Result: FAIL\uFF08\u8AA4\u308A ${errors}\uFF09` : "Result: PASS");
process.exit(errors ? 1 : 0);
