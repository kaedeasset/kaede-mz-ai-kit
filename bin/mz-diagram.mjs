import { createRequire as __kaedeRequire } from 'node:module'; const require = __kaedeRequire(import.meta.url);

// packages/mz-ai-kit/check/mz-diagram.mts
import { existsSync as existsSync2, readdirSync as readdirSync2 } from "node:fs";
import { join as join2, relative as relative2, resolve as resolve2, isAbsolute as isAbsolute2 } from "node:path";

// packages/mz-ai-kit/common/core/MzDiagram.ts
var kCommonDepth = 5;
var pad3 = (n) => String(n).padStart(3, "0");
var isBlackBox = (c) => c.code === 355 || c.code === 357 || c.code === 122 && c.parameters[3] === 4 || c.code === 111 && c.parameters[0] === 12;
function eventLabel(name, list) {
  if (!/^EV\d+$/.test(name)) return name;
  const t = list.find((c) => c.code === 401);
  const s = t ? String(t.parameters[0] ?? "").trim() : "";
  return s ? [...s].slice(0, 12).join("") : name;
}
function condLabel(pg) {
  const c = pg.conditions, n = [];
  if (c.switch1Valid) n.push(`s${c.switch1Id}`);
  if (c.switch2Valid) n.push(`s${c.switch2Id}`);
  if (c.variableValid) n.push(`v${c.variableId}\u2265${c.variableValue}`);
  if (c.selfSwitchValid) n.push(c.selfSwitchCh ?? "A");
  if (c.itemValid) n.push(`item${c.itemId}`);
  if (c.actorValid) n.push(`actor${c.actorId}`);
  return n.length ? `[${n.join("\u30FB")}]` : "";
}
var kTrigger = { 1: "\u63A5", 2: "\u63A5", 3: "\u81EA", 4: "\u4E26" };
function transfers(list, commons, depth = 0) {
  const out2 = [];
  for (const c of list) {
    const a = c.parameters;
    if (c.code === 201) out2.push(a[0] === 1 ? { variable: Number(a[1]), viaCommon: depth > 0 } : { direct: Number(a[1]), viaCommon: depth > 0 });
    if (c.code === 117 && depth < kCommonDepth) {
      const ce = commons[Number(a[0])];
      if (ce) out2.push(...transfers(ce.list, commons, depth + 1).map((t) => ({ ...t, viaCommon: true })));
    }
  }
  return out2;
}
function buildMapGraph(inp2) {
  const infos = inp2.mapInfos.filter((i) => !!i).sort((a, b) => a.order - b.order || a.id - b.id);
  const known = new Set(infos.map((i) => i.id));
  const hasKids = new Set(infos.filter((i) => i.parentId && known.has(i.parentId)).map((i) => i.parentId));
  const groupOf = (i) => hasKids.has(i.id) ? `g${i.id}` : i.parentId && known.has(i.parentId) ? `g${i.parentId}` : void 0;
  const nodes = /* @__PURE__ */ new Map();
  const groups = [];
  for (const i of infos) {
    const file = inp2.maps.has(i.id);
    nodes.set(`m${i.id}`, { id: `m${i.id}`, label: `${i.name}\uFF08${i.id}\uFF09${file ? "" : "\uFF08\u30D5\u30A1\u30A4\u30EB\u304C\u7121\u3044\uFF09"}`, group: groupOf(i), marks: [] });
    if (hasKids.has(i.id)) {
      const p = infos.find((x) => x.id === i.parentId);
      groups.push({ id: `g${i.id}`, label: `${i.name}\uFF08${i.id}\uFF09`, parent: p ? `g${p.id}` : void 0 });
    }
  }
  const raws = [];
  const sameMap = {};
  const target = (t) => {
    if (t.variable !== void 0) {
      const id2 = `v${t.variable}`;
      if (!nodes.has(id2)) nodes.set(id2, { id: id2, label: `\u5909\u6570 ${t.variable} \u3067\u6C7A\u307E\u308B\u884C\u304D\u5148`, marks: [] });
      return { to: id2, marks: ["byVariable"] };
    }
    if (known.has(t.direct)) return { to: `m${t.direct}`, marks: [] };
    const id = `x${t.direct}`;
    if (!nodes.has(id)) nodes.set(id, { id, label: `\u7121\u3044\u30DE\u30C3\u30D7 ${t.direct}`, marks: ["missing"] });
    return { to: id, marks: ["missing"] };
  };
  for (const id of [...inp2.maps.keys()].sort((a, b) => a - b)) {
    const m = inp2.maps.get(id), node = nodes.get(`m${id}`);
    if (!node) continue;
    for (const e of m.events) {
      if (!e) continue;
      for (const pg of e.pages) {
        if (pg.list.some(isBlackBox) && !node.marks.includes("blackBox")) node.marks.push("blackBox");
        const cond = condLabel(pg);
        const label = [eventLabel(e.name, pg.list), kTrigger[pg.trigger], cond].filter(Boolean).join(" ");
        for (const t of transfers(pg.list, inp2.commonEvents)) {
          if (t.direct === id) {
            sameMap[id] = (sameMap[id] ?? 0) + 1;
            continue;
          }
          const g = target(t);
          raws.push({ from: `m${id}`, to: g.to, label, marks: [...g.marks, ...t.viaCommon ? ["viaCommon"] : [], ...cond ? ["conditional"] : []] });
        }
      }
    }
  }
  for (const ce of inp2.commonEvents) {
    if (!ce || ce.trigger !== 1 && ce.trigger !== 2) continue;
    const ts = transfers(ce.list, inp2.commonEvents);
    if (!ts.length) continue;
    const id = `c${ce.id}`;
    nodes.set(id, { id, label: `\u30B3\u30E2\u30F3: ${ce.name}`, marks: ce.list.some(isBlackBox) ? ["blackBox"] : [] });
    for (const t of ts) {
      const g = target(t);
      raws.push({ from: id, to: g.to, label: `s${ce.switchId}`, marks: [...g.marks, "conditional"] });
    }
  }
  const merged = /* @__PURE__ */ new Map();
  const allCond = /* @__PURE__ */ new Map();
  for (const r of raws) {
    const k = `${r.from}>${r.to}`, e = merged.get(k);
    allCond.set(k, (allCond.get(k) ?? true) && r.marks.includes("conditional"));
    if (!e) {
      merged.set(k, { from: r.from, to: r.to, label: r.label, count: 1, marks: r.marks.filter((x) => x !== "conditional") });
      continue;
    }
    e.count += 1;
    for (const x of r.marks) if (x !== "conditional" && !e.marks.includes(x)) e.marks.push(x);
  }
  const edges = [...merged.entries()].map(([k, e]) => ({ ...e, label: e.count > 1 ? `${e.label} \u307B\u304B ${e.count - 1}` : e.label, marks: allCond.get(k) ? [...e.marks, "conditional"] : e.marks }));
  const out2 = new Set(edges.map((e) => e.from));
  for (const i of infos) {
    const n = nodes.get(`m${i.id}`);
    if (i.id === inp2.startMapId) n.marks.unshift("start");
    if (!inp2.reached.has(i.id)) n.marks.push("unreached");
    if (i.id !== inp2.startMapId && inp2.reached.has(i.id) && !out2.has(n.id)) n.marks.push("noExit");
  }
  return { nodes: [...nodes.values()], edges, groups, sameMap };
}
var kOps = ["C", "R", "U", "D"];
var kKind = { 0: "item", 1: "weapon", 2: "armor" };
function flagLabel(key, inp2) {
  const [kind, a, b, ch] = key.split(":");
  if (kind === "self") return a === "0" ? `\u30BB\u30EB\u30D5\u30B9\u30A4\u30C3\u30C1 ${ch}\uFF08\u547C\u3093\u3060\u30A4\u30D9\u30F3\u30C8\u306E\uFF09` : `\u30BB\u30EB\u30D5\u30B9\u30A4\u30C3\u30C1 ${ch}\uFF08Map${pad3(Number(a))} \u306E\u30A4\u30D9\u30F3\u30C8 ${b}\uFF09`;
  if (kind === "item") return `\u30A2\u30A4\u30C6\u30E0 ${a}`;
  if (kind === "weapon") return `\u6B66\u5668 ${a}`;
  if (kind === "armor") return `\u9632\u5177 ${a}`;
  if (kind === "actor") return `\u4EF2\u9593 ${a}`;
  const n = Number(key.slice(1)), names = key[0] === "s" ? inp2.switchNames : inp2.variableNames;
  return `${key[0] === "s" ? "\u30B9\u30A4\u30C3\u30C1" : "\u5909\u6570"} ${n}${names[n] ? `\u300C${names[n]}\u300D` : ""}`;
}
function scanUses(list, self2, put) {
  let blackBox = false;
  const calls = [];
  const range2 = (a, b, f) => {
    for (let i = Number(a); i <= Number(b); ++i) f(i);
  };
  for (const c of list) {
    const a = c.parameters;
    if (isBlackBox(c)) blackBox = true;
    switch (c.code) {
      case 111: {
        const t = Number(a[0]);
        if (t === 0) put(`s${a[1]}`, "R");
        if (t === 1) {
          put(`v${a[1]}`, "R");
          if (a[2] === 1) put(`v${a[3]}`, "R");
        }
        if (t === 2) put(`self:${self2}:${a[1]}`, "R");
        if (t === 4) put(`actor:${a[1]}`, "R");
        if (t === 8) put(`item:${a[1]}`, "R");
        if (t === 9) put(`weapon:${a[1]}`, "R");
        if (t === 10) put(`armor:${a[1]}`, "R");
        break;
      }
      case 121:
        range2(a[0], a[1], (i) => put(`s${i}`, a[2] === 0 ? "C" : "D"));
        break;
      case 122:
        range2(a[0], a[1], (i) => put(`v${i}`, a[2] === 0 ? "C" : "U"));
        if (a[3] === 1) put(`v${a[4]}`, "R");
        break;
      case 123:
        put(`self:${self2}:${a[0]}`, a[1] === 0 ? "C" : "D");
        break;
      case 126:
        put(`item:${a[0]}`, a[1] === 0 ? "C" : "D");
        break;
      case 127:
        put(`weapon:${a[0]}`, a[1] === 0 ? "C" : "D");
        break;
      case 128:
        put(`armor:${a[0]}`, a[1] === 0 ? "C" : "D");
        break;
      case 129:
        put(`actor:${a[0]}`, a[1] === 0 ? "C" : "D");
        break;
      case 302:
      case 605:
        if (kKind[Number(a[0])]) put(`${kKind[Number(a[0])]}:${a[1]}`, "C", true);
        break;
      case 117:
        if (!calls.includes(Number(a[0]))) calls.push(Number(a[0]));
        break;
    }
  }
  return { blackBox, calls };
}
function buildCrud(inp2) {
  const uses = [], seen = /* @__PURE__ */ new Set(), places = [];
  const add = (u) => {
    const k = `${u.flag}|${u.place}|${u.op}|${u.where}`;
    if (!seen.has(k)) {
      seen.add(k);
      uses.push(u);
    }
  };
  if (inp2.partyMembers.length) {
    places.push({ id: "start", mapId: null, label: "\u521D\u3081\u306E\u4EF2\u9593", blackBox: false, calls: [] });
    for (const a of inp2.partyMembers) add({ flag: `actor:${a}`, place: "start", op: "C", where: "\u521D\u3081\u306E\u4EF2\u9593" });
  }
  for (const id of [...inp2.maps.keys()].sort((a, b) => a - b)) {
    const m = inp2.maps.get(id);
    for (const e of m.events) {
      if (!e) continue;
      const col = { id: `${id}:${e.id}`, mapId: id, label: eventLabel(e.name, e.pages[0]?.list ?? []), blackBox: false, calls: [] };
      e.pages.forEach((pg, i) => {
        const where = `Map${pad3(id)}\uFF08${m.name}\uFF09\u306E ${e.name} \u306E ${i + 1} \u30DA\u30FC\u30B8`;
        const put = (flag, op, shop) => add({ flag, place: col.id, op, where: shop ? `${where}\uFF08\u5E97\uFF09` : where, ...shop ? { shop } : {} });
        const c = pg.conditions;
        if (c.switch1Valid) put(`s${c.switch1Id}`, "R");
        if (c.switch2Valid) put(`s${c.switch2Id}`, "R");
        if (c.variableValid) put(`v${c.variableId}`, "R");
        if (c.selfSwitchValid) put(`self:${id}:${e.id}:${c.selfSwitchCh ?? "A"}`, "R");
        if (c.itemValid) put(`item:${c.itemId}`, "R");
        if (c.actorValid) put(`actor:${c.actorId}`, "R");
        const r = scanUses(pg.list, `${id}:${e.id}`, put);
        col.blackBox ||= r.blackBox;
        for (const n of r.calls) if (!col.calls.includes(n)) col.calls.push(n);
      });
      if (uses.some((u) => u.place === col.id) || col.calls.length || col.blackBox) places.push(col);
    }
  }
  for (const ce of inp2.commonEvents) {
    if (!ce) continue;
    const col = { id: `c:${ce.id}`, mapId: null, label: `\u30B3\u30E2\u30F3 ${ce.id}\uFF08${ce.name}\uFF09`, blackBox: false, calls: [] };
    const put = (flag, op, shop) => add({ flag, place: col.id, op, where: shop ? `${col.label}\uFF08\u5E97\uFF09` : col.label, ...shop ? { shop } : {} });
    if (ce.trigger === 1 || ce.trigger === 2) put(`s${ce.switchId}`, "R");
    const r = scanUses(ce.list, "0:0", put);
    col.blackBox = r.blackBox;
    col.calls = r.calls;
    if (uses.some((u) => u.place === col.id) || col.calls.length || col.blackBox) places.push(col);
  }
  const rows = /* @__PURE__ */ new Map();
  for (const u of uses) {
    let f = rows.get(u.flag);
    if (!f) {
      f = { key: u.flag, label: flagLabel(u.flag, inp2), counts: { C: 0, R: 0, U: 0, D: 0 }, round: inp2.rounds?.get(u.flag), marks: [] };
      rows.set(u.flag, f);
    }
    f.counts[u.op] += 1;
  }
  for (const f of rows.values()) {
    const set = f.counts.C + f.counts.U > 0;
    if (f.counts.R && !set) f.marks.push("readNeverSet");
    if (set && !f.counts.R && /^(s|v)\d|^self:/.test(f.key)) f.marks.push("setNeverRead");
    if (inp2.rounds && set && f.counts.R && f.round === null) f.marks.push("notSetInTime");
  }
  return { flags: [...rows.values()].sort((a, b) => a.key.localeCompare(b.key, "en", { numeric: true })), places, uses };
}
var mermaidText = (s) => s.replace(/"/g, "#quot;").replace(/</g, "#lt;").replace(/>/g, "#gt;");
var mm = mermaidText;
var cell = (s) => s.replace(/\|/g, "\\|");
function mermaidOf(nodes, edges, groups) {
  const L = ["```mermaid", "flowchart LR"];
  const nodeLine = (n, ind) => L.push(`${ind}${n.id}["${mm(`${n.marks.includes("blackBox") ? "\u2699 " : ""}${n.label}`)}"]`);
  const inGroup = (g) => nodes.filter((n) => n.group === g);
  const writeGroup = (g, ind) => {
    L.push(`${ind}subgraph ${g.id}["${mm(g.label)}"]`);
    for (const n of inGroup(g.id)) nodeLine(n, `${ind}    `);
    for (const k of groups.filter((x) => x.parent === g.id)) writeGroup(k, `${ind}    `);
    L.push(`${ind}end`);
  };
  const ids = new Set(groups.map((g) => g.id));
  for (const g of groups) if (!g.parent || !ids.has(g.parent)) writeGroup(g, "    ");
  for (const n of nodes) if (!n.group || !ids.has(n.group)) nodeLine(n, "    ");
  const red = [];
  edges.forEach((e, i) => {
    const t = mm(e.label);
    L.push(e.marks.includes("conditional") ? `    ${e.from} -. "${t}" .-> ${e.to}` : `    ${e.from} -- "${t}" --> ${e.to}`);
    if (e.marks.includes("missing")) red.push(i);
  });
  L.push("    classDef start stroke-width:4px", "    classDef unreached stroke-dasharray:4 3,fill:#8883,stroke:#888,color:#888", "    classDef noExit stroke:#d00", "    classDef missing fill:#d003,stroke:#d00");
  for (const k of ["start", "unreached", "noExit", "missing"]) {
    const has = nodes.filter((n) => n.marks.includes(k)).map((n) => n.id);
    if (has.length) L.push(`    class ${has.join(",")} ${k}`);
  }
  if (red.length) L.push(`    linkStyle ${red.join(",")} stroke:#d00`);
  L.push("```");
  return L.join("\n");
}
function mapsMarkdown(g, limit = 150) {
  const head = [
    "# \u30DE\u30C3\u30D7\u306E\u9077\u79FB\u56F3",
    "",
    "\u5B9F\u7DDA: \u5834\u6240\u79FB\u52D5\u3002\u7834\u7DDA: \u51FA\u308B\u6761\u4EF6\u306E\u4ED8\u3044\u305F\u30DA\u30FC\u30B8\u304B\u3089\u306E\u5834\u6240\u79FB\u52D5\u3002\u2699: \u30B9\u30AF\u30EA\u30D7\u30C8\u304B\u30D7\u30E9\u30B0\u30A4\u30F3\u30B3\u30DE\u30F3\u30C9\u304C\u3042\u308B\uFF08\u4E2D\u306F\u898B\u306A\u3044\uFF09\u3002",
    "\u592A\u3044\u67A0: \u59CB\u307E\u308A\u3002\u7070\u8272\u306E\u7834\u7DDA\u306E\u67A0: \u59CB\u307E\u308A\u304B\u3089\u5C4A\u304B\u306A\u3044\u3002\u8D64\u3044\u67A0: \u51FA\u3066\u3044\u304F\u5834\u6240\u79FB\u52D5\u304C\u7121\u3044\u3002\u672D\u306E\u300C\u63A5\u300D\u300C\u81EA\u300D\u300C\u4E26\u300D\u306F\u8D77\u52D5\u306E\u4ED5\u65B9\uFF08\u63A5\u89E6\u30FB\u81EA\u52D5\u5B9F\u884C\u30FB\u4E26\u5217\u51E6\u7406\uFF09\u3002",
    ""
  ];
  const same = Object.entries(g.sameMap).map(([id, n]) => `\u30DE\u30C3\u30D7 ${id}: ${n}`);
  const foot = same.length ? ["", `\u540C\u3058\u30DE\u30C3\u30D7\u306E\u4E2D\u3078\u306E\u5834\u6240\u79FB\u52D5\uFF08\u63CF\u3044\u3066\u3044\u306A\u3044\uFF09: ${same.join("\u30FB")}`] : [];
  if (g.nodes.length <= limit) return [...head, mermaidOf(g.nodes, g.edges, g.groups), ...foot, ""].join("\n");
  const gp = new Map(g.groups.map((x) => [x.id, x]));
  const top = (n) => {
    let id = n.group;
    if (!id) return n.id;
    while (gp.get(id)?.parent) id = gp.get(id).parent;
    return id;
  };
  const topOf = new Map(g.nodes.map((n) => [n.id, top(n)]));
  const tops = [...new Set(topOf.values())];
  const label = (t) => gp.get(t)?.label ?? g.nodes.find((n) => n.id === t).label;
  const agg = /* @__PURE__ */ new Map();
  for (const e of g.edges) {
    const a = topOf.get(e.from), b = topOf.get(e.to);
    if (a === b) continue;
    const x = agg.get(`${a}>${b}`) ?? { from: a, to: b, label: "", count: 0, marks: [] };
    x.count += e.count;
    x.label = `${x.count} \u672C`;
    agg.set(`${a}>${b}`, x);
  }
  const overview = tops.map((t) => ({ id: t, label: label(t), marks: [] }));
  const parts = [...head, "## \u5168\u4F53", "", mermaidOf(overview, [...agg.values()], [])];
  for (const t of tops) {
    const inside = g.nodes.filter((n) => topOf.get(n.id) === t), ids = new Set(inside.map((n) => n.id));
    const es = g.edges.filter((e) => ids.has(e.from) || ids.has(e.to));
    const outside = [...new Set(es.flatMap((e) => [e.from, e.to]).filter((id) => !ids.has(id)))].map((id) => ({ ...g.nodes.find((n) => n.id === id), group: void 0, marks: [] }));
    const subGroups = g.groups.filter((x) => {
      let id = x.id;
      while (id && gp.get(id)?.parent) id = gp.get(id).parent;
      return id === t;
    });
    parts.push("", `## ${label(t)}`, "", mermaidOf([...inside, ...outside], es, subGroups));
  }
  return [...parts, ...foot, ""].join("\n");
}
var kMarkText = { readNeverSet: "\u8AAD\u3080\u306E\u306B\u7ACB\u305F\u306A\u3044", setNeverRead: "\u7ACB\u3066\u308B\u306E\u306B\u8AAD\u307E\u306A\u3044", notSetInTime: "\u7ACB\u3064\u524D\u306B\u8AAD\u3080" };
function flagsMarkdown(t, maps2, cols = 20) {
  const L = [
    "# \u65D7\u306E CRUD \u8868",
    "",
    "C \u7ACB\u3066\u308B\uFF08ON\u30FB\u5897\u3084\u3059\u30FB\u52A0\u3048\u308B\u30FB\u4EE3\u5165\uFF09\u30FBR \u8AAD\u3080\uFF08\u51FA\u308B\u6761\u4EF6\u30FB\u6761\u4EF6\u5206\u5C90\uFF09\u30FBU \u5909\u3048\u308B\uFF08\u5909\u6570\u306E\u52A0\u6E1B\u4E57\u9664\uFF09\u30FBD \u5012\u3059\uFF08OFF\u30FB\u6E1B\u3089\u3059\u30FB\u5916\u3059\uFF09\u3002\u2699: \u30B9\u30AF\u30EA\u30D7\u30C8\u304B\u30D7\u30E9\u30B0\u30A4\u30F3\u30B3\u30DE\u30F3\u30C9\u304C\u3042\u308B\uFF08\u4E2D\u306F\u898B\u306A\u3044\uFF09\u3002",
    "",
    "## \u65D7\u306E\u4E00\u89A7",
    "",
    "| \u65D7 | C | R | U | D | \u7ACB\u3064\u5468\u76EE | \u5370 |",
    "|---|---|---|---|---|---|---|"
  ];
  for (const f of t.flags) {
    const round = f.round === void 0 ? "\u2014" : f.round === null ? "\u7ACB\u305F\u306A\u3044" : f.round === 0 ? "\u521D\u3081" : String(f.round);
    L.push(`| ${cell(f.label)} | ${kOps.map((o) => f.counts[o] || "").join(" | ")} | ${round} | ${f.marks.map((m) => kMarkText[m]).join("\u30FB")} |`);
  }
  const label = new Map(t.flags.map((f) => [f.key, f.label]));
  const table = (title, places) => {
    for (let i = 0; i < places.length; i += cols) {
      const ps = places.slice(i, i + cols), ids = new Set(ps.map((p) => p.id));
      const flags = [...new Set(t.uses.filter((u) => ids.has(u.place)).map((u) => u.flag))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
      L.push("", `## ${title}${places.length > cols ? `\uFF08${i / cols + 1}\uFF09` : ""}`, "");
      if (!flags.length) L.push(`\u65D7\u3092\u4F7F\u3063\u3066\u3044\u306A\u3044${ps.some((p) => p.blackBox) ? `\uFF08\u2699 ${ps.filter((p) => p.blackBox).map((p) => p.label).join("\u30FB")}\uFF09` : ""}\u3002`);
      else {
        L.push(`| \u65D7 | ${ps.map((p) => cell(`${p.blackBox ? "\u2699 " : ""}${p.label}`)).join(" | ")} |`, `|---|${ps.map(() => "---").join("|")}|`);
        for (const k of flags) L.push(`| ${cell(label.get(k) ?? k)} | ${ps.map((p) => kOps.filter((o) => t.uses.some((u) => u.flag === k && u.place === p.id && u.op === o)).join("")).join(" | ")} |`);
      }
      const calls = ps.filter((p) => p.calls.length).map((p) => `${p.label} \u306F\u30B3\u30E2\u30F3 ${p.calls.join("\u30FB")} \u3092\u547C\u3076`);
      if (calls.length) L.push("", calls.join("\u3002"));
    }
  };
  for (const id of [...new Set(t.places.map((p) => p.mapId).filter((x) => x !== null))]) table(`Map${pad3(id)}\uFF08${maps2.get(id)?.name ?? ""}\uFF09`, t.places.filter((p) => p.mapId === id));
  const commons = t.places.filter((p) => p.id.startsWith("c:"));
  if (commons.length) table("\u30B3\u30E2\u30F3\u30A4\u30D9\u30F3\u30C8", commons);
  return [...L, ""].join("\n");
}

// packages/mz-ai-kit/common/core/MzStory.ts
var kStoryNote = "kaede:story";
var kLineChars = 26;
var kLineCharsFace = 20;

// packages/mz-ai-kit/common/core/MzFlags.ts
var sw = (id) => `s${id}`;
var self = (m, e, ch) => `self:${m}:${e}:${ch}`;
function pageNeeds(mapId, evId, pg) {
  const c = pg.conditions, n = [];
  if (c.switch1Valid) n.push(sw(c.switch1Id));
  if (c.switch2Valid) n.push(sw(c.switch2Id));
  if (c.variableValid) n.push(`v${c.variableId}`);
  if (c.selfSwitchValid) n.push(self(mapId, evId, c.selfSwitchCh ?? "A"));
  if (c.itemValid) n.push(`item:${c.itemId}`);
  if (c.actorValid) n.push(`actor:${c.actorId}`);
  return n;
}
function listSets(mapId, evId, list, commons, depth = 0) {
  const sets = [], review = [];
  const stack = [];
  for (const c of list) {
    while (stack.length && c.indent <= stack[stack.length - 1].indent && !(c.code === 411 && c.indent === stack[stack.length - 1].indent)) stack.pop();
    const a = c.parameters;
    if (c.code === 411 && stack.length && stack[stack.length - 1].indent === c.indent) {
      stack[stack.length - 1].need = null;
      continue;
    }
    const needs = stack.map((x) => x.need).filter((x) => !!x);
    if (c.code === 111) {
      const t = Number(a[0]);
      const need = t === 0 && a[2] === 0 ? sw(Number(a[1])) : t === 2 && a[2] === 0 ? self(mapId, evId, String(a[1])) : t === 8 ? `item:${a[1]}` : t === 4 ? `actor:${a[1]}` : null;
      if (t === 1) review.push(`\u5909\u6570 ${a[1]} \u306E\u5927\u5C0F\u3067\u5206\u304B\u308C\u308B`);
      stack.push({ indent: c.indent, need });
      continue;
    }
    const put = (key) => sets.push({ key, needs });
    if (c.code === 121) {
      for (let s = Number(a[0]); s <= Number(a[1]); ++s) if (a[2] === 0) put(sw(s));
      else review.push(`\u30B9\u30A4\u30C3\u30C1 ${s} \u3092 OFF \u306B\u3059\u308B`);
    }
    if (c.code === 122) for (let v = Number(a[0]); v <= Number(a[1]); ++v) put(`v${v}`);
    if (c.code === 123) {
      if (a[1] === 0) put(self(mapId, evId, String(a[0])));
      else review.push(`\u30BB\u30EB\u30D5\u30B9\u30A4\u30C3\u30C1 ${a[0]} \u3092 OFF \u306B\u3059\u308B`);
    }
    if (c.code === 126) {
      if (a[1] === 0) put(`item:${a[0]}`);
      else review.push(`\u30A2\u30A4\u30C6\u30E0 ${a[0]} \u3092\u6E1B\u3089\u3059`);
    }
    if (c.code === 129 && a[1] === 0) put(`actor:${a[0]}`);
    if (c.code === 302 || c.code === 605) {
      if (a[0] === 0) put(`item:${a[1]}`);
    }
    if (c.code === 117 && depth < 5) {
      const ce = commons[Number(a[0])];
      if (ce) {
        const r = listSets(mapId, evId, ce.list, commons, depth + 1);
        for (const s of r.sets) sets.push({ key: s.key, needs: [...needs, ...s.needs] });
        review.push(...r.review);
      }
    }
  }
  return { sets, review };
}
function analyzeFlags(p, goalName) {
  const label = (k) => {
    if (k.startsWith("self:")) {
      const [, m, e, ch] = k.split(":");
      return `\u30BB\u30EB\u30D5\u30B9\u30A4\u30C3\u30C1 ${ch}\uFF08Map${m.padStart(3, "0")} \u306E\u30A4\u30D9\u30F3\u30C8 ${e}\uFF09`;
    }
    if (k.startsWith("s")) return `\u30B9\u30A4\u30C3\u30C1 ${k.slice(1)}${p.switchNames[Number(k.slice(1))] ? `\u300C${p.switchNames[Number(k.slice(1))]}\u300D` : ""}`;
    if (k.startsWith("v")) return `\u5909\u6570 ${k.slice(1)}${p.variableNames[Number(k.slice(1))] ? `\u300C${p.variableNames[Number(k.slice(1))]}\u300D` : ""}`;
    if (k.startsWith("item:")) return `\u30A2\u30A4\u30C6\u30E0 ${k.slice(5)}`;
    return `\u4EF2\u9593 ${k.slice(6)}`;
  };
  const pages2 = [], review = [];
  for (const m of p.maps.values())
    for (const e of m.events) {
      if (!e) continue;
      const reached = p.reachedEventIds.has(`${m.id}:${e.id}`);
      e.pages.forEach((pg, i) => {
        const where = `Map${String(m.id).padStart(3, "0")}\uFF08${m.name}\uFF09\u306E ${e.name} \u306E ${i + 1} \u30DA\u30FC\u30B8`;
        const r = listSets(m.id, e.id, pg.list, p.commonEvents);
        for (const msg of new Set(r.review)) review.push({ where, message: msg });
        if (pg.conditions.variableValid) review.push({ where, message: `\u5909\u6570 ${pg.conditions.variableId} \u304C ${pg.conditions.variableValue} \u4EE5\u4E0A\u306E\u3068\u304D\u958B\u304F\uFF08\u5024\u306F\u89E3\u304B\u306A\u3044\uFF09` });
        pages2.push({ where, mapId: m.id, evId: e.id, evName: e.name, story: e.note === kStoryNote, needs: pageNeeds(m.id, e.id, pg), sets: r.sets, reached, open: null });
      });
    }
  const have = /* @__PURE__ */ new Map();
  for (const a of p.partyMembers) have.set(`actor:${a}`, 0);
  for (let round = 1; ; ++round) {
    let changed = false;
    for (const pg of pages2) {
      if (pg.open !== null || !pg.reached || !pg.needs.every((k) => have.has(k))) continue;
      pg.open = round;
      changed = true;
    }
    for (const pg of pages2) if (pg.open !== null) {
      for (const s of pg.sets) if (!have.has(s.key) && s.needs.every((k) => have.has(k))) {
        have.set(s.key, round);
        changed = true;
      }
    }
    if (!changed || round > 1e3) break;
  }
  const flags = /* @__PURE__ */ new Map();
  const info = (k) => {
    let f = flags.get(k);
    if (!f) {
      f = { key: k, label: label(k), setBy: [], readBy: [], round: have.get(k) ?? null };
      flags.set(k, f);
    }
    return f;
  };
  for (const pg of pages2) {
    for (const k of pg.needs) info(k).readBy.push(pg.where);
    for (const s of pg.sets) {
      const f = info(s.key);
      if (!f.setBy.includes(pg.where)) f.setBy.push(pg.where);
    }
  }
  for (const a of p.partyMembers) info(`actor:${a}`).setBy.push("\u521D\u3081\u306E\u4EF2\u9593");
  for (const pg of pages2) if (!pg.reached && pg.sets.length) review.push({ where: pg.where, message: "\u59CB\u307E\u308A\u304B\u3089\u5C4A\u304B\u306A\u3044\u30A4\u30D9\u30F3\u30C8\u306E\u4E2D\u3067\u65D7\u3092\u7ACB\u3066\u3066\u3044\u308B" });
  const pageInfo = pages2.map((pg) => ({ where: pg.where, story: pg.story, open: pg.open, missing: pg.needs.filter((k) => !have.has(k)).map(label) }));
  let goal = null;
  if (goalName) {
    const gs = pages2.filter((pg) => pg.evName === goalName);
    const best = gs[gs.length - 1];
    goal = { name: goalName, open: best?.open ?? null, missing: best ? best.needs.filter((k) => !have.has(k)).map(label) : ["\u305D\u306E\u30A4\u30D9\u30F3\u30C8\u304C\u7121\u3044"] };
  }
  return { flags: [...flags.values()].sort((a, b) => a.key.localeCompare(b.key, "en", { numeric: true })), pages: pageInfo, review, goal };
}

// packages/mz-ai-kit/common/core/MzLint.ts
var kDirs = [2, 4, 6, 8];
var dx = (d) => d === 6 ? 1 : d === 4 ? -1 : 0;
var dy = (d) => d === 2 ? 1 : d === 8 ? -1 : 0;
var rev = (d) => 10 - d;
function mzPassable(m, flags, x, y, d) {
  if (x < 0 || y < 0 || x >= m.width || y >= m.height) return false;
  const bit = 1 << d / 2 - 1 & 15, N = m.width * m.height, i = y * m.width + x;
  for (let z = 3; z >= 0; --z) {
    const f = flags[m.data[z * N + i] ?? 0] ?? 0;
    if (f & 16) continue;
    if ((f & bit) === 0) return true;
    if ((f & bit) === bit) return false;
  }
  return false;
}
function mzCanMove(m, flags, x, y, d, blocked) {
  const x2 = x + dx(d), y2 = y + dy(d);
  if (x2 < 0 || y2 < 0 || x2 >= m.width || y2 >= m.height) return false;
  if (blocked?.has(y2 * m.width + x2)) return false;
  return mzPassable(m, flags, x, y, d) && mzPassable(m, flags, x2, y2, rev(d));
}
function mzStandable(m, flags, x, y) {
  return kDirs.some((d) => mzPassable(m, flags, x, y, d));
}
var isBlocking = (p) => !p.through && p.priorityType === 1;
var startsBy = (p) => p.trigger;
function blockedCells(m) {
  const s = /* @__PURE__ */ new Set();
  for (const e of m.events) if (e && e.pages.some(isBlocking)) s.add(e.y * m.width + e.x);
  return s;
}
function lintMzProject(p) {
  const errors = [], warnings = [];
  const mapName = (id) => `Map${String(id).padStart(3, "0")}\uFF08${p.maps.get(id)?.name ?? "?"}\uFF09`;
  const flagsOf = (m) => p.flags.get(m.tilesetId) ?? [];
  const switchOn = /* @__PURE__ */ new Set(), switchUsed = /* @__PURE__ */ new Map();
  const transfers2 = [];
  const needFile = (kind, name, where) => {
    if (name && !p.files.has(`${kind}/${name}`)) errors.push({ rule: "L-FILE", message: `${kind}/${name} \u304C\u7121\u3044`, where });
  };
  let storyEvents = 0;
  for (const m of p.maps.values()) {
    const seen = /* @__PURE__ */ new Map();
    for (const e of m.events) {
      if (!e) continue;
      const where = `${mapName(m.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09`;
      if (e.note === kStoryNote) storyEvents++;
      if (e.x < 0 || e.y < 0 || e.x >= m.width || e.y >= m.height) errors.push({ rule: "L-POS", message: "\u30DE\u30C3\u30D7\u306E\u5916\u306B\u3042\u308B", where });
      const k = e.y * m.width + e.x;
      if (seen.has(k)) errors.push({ rule: "L-POS", message: `${seen.get(k)} \u3068\u540C\u3058\u30DE\u30B9\u306B\u3042\u308B`, where });
      seen.set(k, e.name);
      for (const pg of e.pages) {
        needFile("img/characters", pg.image.characterName, where);
        if (pg.conditions.switch1Valid) switchUsed.set(pg.conditions.switch1Id, where);
        if (pg.conditions.switch2Valid) switchUsed.set(pg.conditions.switch2Id, where);
        for (let i = 0; i < pg.list.length; ++i) {
          const c = pg.list[i], a = c.parameters;
          if (c.code === 101) {
            needFile("img/faces", String(a[0] ?? ""), where);
            const limit = a[0] ? kLineCharsFace : kLineChars;
            for (let j = i + 1; pg.list[j]?.code === 401; ++j) {
              const t = String(pg.list[j].parameters[0]).replace(/\\[A-Za-z]+\[[^\]]*\]/g, "");
              if ([...t].length > limit) warnings.push({ rule: "L-TEXT", message: `1 \u884C\u304C ${limit} \u5B57\u3092\u8D85\u3048\u3066\u7A93\u304B\u3089\u306F\u307F\u51FA\u3059: ${t}`, where });
            }
          }
          if (c.code === 121 && a[2] === 0) for (let s = Number(a[0]); s <= Number(a[1]); ++s) switchOn.add(s);
          if (c.code === 111 && a[0] === 0) switchUsed.set(Number(a[1]), where);
          if (c.code === 201 && a[0] === 0) transfers2.push({ from: where, map: Number(a[1]), x: Number(a[2]), y: Number(a[3]) });
          if (c.code === 301 && a[0] === 0 && !p.troops.has(Number(a[1]))) errors.push({ rule: "L-DB", message: `\u6575\u306E\u7FA4\u308C ${a[1]} \u304C\u7121\u3044`, where });
          if (c.code === 241 || c.code === 245 || c.code === 249 || c.code === 250) {
            const dir2 = { 241: "audio/bgm", 245: "audio/bgs", 249: "audio/me", 250: "audio/se" }[c.code];
            needFile(dir2, String(a[0]?.name ?? ""), where);
          }
        }
      }
    }
  }
  for (const [s, where] of switchUsed) if (!switchOn.has(s)) warnings.push({ rule: "L-SWITCH", message: `\u30B9\u30A4\u30C3\u30C1 ${s} \u3092\u898B\u3066\u3044\u308B\u304C\u3001\u3069\u3053\u3067\u3082 ON \u306B\u3057\u3066\u3044\u306A\u3044`, where });
  for (const t of transfers2) {
    const m = p.maps.get(t.map);
    if (!m) {
      errors.push({ rule: "L-TRANSFER", message: `\u884C\u304D\u5148\u306E\u30DE\u30C3\u30D7 ${t.map} \u304C\u7121\u3044`, where: t.from });
      continue;
    }
    if (t.x < 0 || t.y < 0 || t.x >= m.width || t.y >= m.height) errors.push({ rule: "L-TRANSFER", message: `\u884C\u304D\u5148 (${t.x}, ${t.y}) \u304C ${mapName(m.id)} \u306E\u5916`, where: t.from });
    else if (!mzStandable(m, flagsOf(m), t.x, t.y)) errors.push({ rule: "L-TRANSFER", message: `\u884C\u304D\u5148 (${t.x}, ${t.y}) \u306F\u901A\u308C\u306A\u3044\u30DE\u30B9\uFF08\u58C1\u30FB\u6C34\u306A\u3069\uFF09`, where: t.from });
  }
  for (const m of p.maps.values()) {
    const N = m.width * m.height, regions = /* @__PURE__ */ new Set();
    for (let i = 0; i < N; ++i) regions.add(m.data[5 * N + i] ?? 0);
    for (const enc of m.encounterList ?? []) {
      if (!p.troops.has(enc.troopId)) errors.push({ rule: "L-DB", message: `\u30A8\u30F3\u30AB\u30A6\u30F3\u30C8\u306E\u6575\u306E\u7FA4\u308C ${enc.troopId} \u304C\u7121\u3044`, where: mapName(m.id) });
      const missing = enc.regionSet.filter((r) => !regions.has(r));
      if (enc.regionSet.length && missing.length === enc.regionSet.length) warnings.push({ rule: "L-ENC", message: `\u7FA4\u308C ${enc.troopId} \u306F\u30EA\u30FC\u30B8\u30E7\u30F3 ${missing.join("\u30FB")} \u306B\u51FA\u308B\u304C\u3001\u30DE\u30C3\u30D7\u306B\u305D\u306E\u30EA\u30FC\u30B8\u30E7\u30F3\u304C\u5857\u3089\u308C\u3066\u3044\u306A\u3044\uFF08\u51FA\u306A\u3044\uFF09`, where: mapName(m.id) });
    }
  }
  const links = /* @__PURE__ */ new Set();
  for (const m of p.maps.values()) for (const e of m.events) if (e) {
    for (const pg of e.pages) for (const c of pg.list)
      if (c.code === 201 && c.parameters[0] === 0) links.add(`${m.id}>${c.parameters[1]}`);
  }
  for (const l of links) {
    const [a, b] = l.split(">");
    if (a !== b && !links.has(`${b}>${a}`) && p.maps.has(Number(b))) warnings.push({ rule: "L-PAIR", message: `${mapName(Number(b))} \u3078\u884C\u3051\u308B\u304C\u3001\u305D\u3053\u304B\u3089\u623B\u308B\u5834\u6240\u79FB\u52D5\u304C\u7121\u3044\uFF08\u4E00\u65B9\u901A\u884C\u306A\u3089\u3001\u305D\u308C\u3067\u3088\u3044\u304B\u4EBA\u304C\u898B\u308B\uFF09`, where: mapName(Number(a)) });
  }
  const reached = /* @__PURE__ */ new Map();
  const reachedEv = /* @__PURE__ */ new Set();
  const sm = p.maps.get(p.start.mapId);
  if (!sm) errors.push({ rule: "L-START", message: `\u59CB\u307E\u308A\u306E\u30DE\u30C3\u30D7 ${p.start.mapId} \u304C\u7121\u3044`, where: "System.json" });
  else if (!mzStandable(sm, flagsOf(sm), p.start.x, p.start.y)) errors.push({ rule: "L-START", message: `\u59CB\u307E\u308A\u306E\u5834\u6240 (${p.start.x}, ${p.start.y}) \u306F\u901A\u308C\u306A\u3044\u30DE\u30B9`, where: "System.json" });
  const queue = sm ? [[sm.id, p.start.x, p.start.y]] : [];
  const blockedOf = /* @__PURE__ */ new Map();
  while (queue.length) {
    const [mid, x, y] = queue.shift();
    const m = p.maps.get(mid);
    if (!m) continue;
    const seen = reached.get(mid) ?? /* @__PURE__ */ new Set();
    reached.set(mid, seen);
    if (seen.has(y * m.width + x)) continue;
    seen.add(y * m.width + x);
    const blocked = blockedOf.get(mid) ?? blockedCells(m);
    blockedOf.set(mid, blocked);
    const flags = flagsOf(m);
    for (const e of m.events) {
      if (!e) continue;
      const here = e.x === x && e.y === y;
      const front = kDirs.some((d) => e.x === x + dx(d) && e.y === y + dy(d));
      if (!here && !front) continue;
      const ok = e.pages.some((pg) => startsBy(pg) <= 2 && (here ? pg.priorityType !== 1 : pg.priorityType === 1));
      if (!ok && !e.pages.some((pg) => startsBy(pg) >= 3)) continue;
      reachedEv.add(`${mid}:${e.id}`);
      for (const pg of e.pages) for (const c of pg.list) if (c.code === 201 && c.parameters[0] === 0) queue.push([Number(c.parameters[1]), Number(c.parameters[2]), Number(c.parameters[3])]);
    }
    for (const e of m.events) if (e && e.pages.some((pg) => startsBy(pg) >= 3) && !reachedEv.has(`${mid}:${e.id}`)) {
      reachedEv.add(`${mid}:${e.id}`);
      for (const pg of e.pages) for (const c of pg.list) if (c.code === 201 && c.parameters[0] === 0) queue.push([Number(c.parameters[1]), Number(c.parameters[2]), Number(c.parameters[3])]);
    }
    for (const d of kDirs) if (mzCanMove(m, flags, x, y, d, blocked)) queue.push([mid, x + dx(d), y + dy(d)]);
  }
  let reachedEvents = 0;
  for (const m of p.maps.values())
    for (const e of m.events) {
      if (!e) continue;
      if (e.note !== kStoryNote) {
        const has = e.pages.some((pg) => pg.list.some((c) => c.code !== 0) || pg.image.characterName);
        if (has && !reachedEv.has(`${m.id}:${e.id}`) && reached.has(m.id)) warnings.push({ rule: "L-REACH", message: "\u59CB\u307E\u308A\u306E\u5834\u6240\u304B\u3089\u6B69\u3044\u3066\u5C4A\u304B\u306A\u3044\uFF08\u4EBA\u304C\u7F6E\u3044\u305F\u30A4\u30D9\u30F3\u30C8\uFF09", where: `${mapName(m.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09` });
        continue;
      }
      if (reachedEv.has(`${m.id}:${e.id}`)) reachedEvents++;
      else errors.push({ rule: "L-REACH", message: "\u59CB\u307E\u308A\u306E\u5834\u6240\u304B\u3089\u6B69\u3044\u3066\u5C4A\u304B\u306A\u3044\uFF08\u58C1\u306B\u56F2\u307E\u308C\u3066\u3044\u308B\u30FB\u5834\u6240\u79FB\u52D5\u304C\u3064\u306A\u304C\u3063\u3066\u3044\u306A\u3044\uFF09", where: `${mapName(m.id)} \u306E ${e.name}\uFF08${e.x}, ${e.y}\uFF09` });
    }
  return { errors, warnings, reached, storyEvents, reachedEvents, reachedEventIds: reachedEv };
}

// packages/mz-ai-kit/common/core/MzDiagramInput.ts
var mapDataName = (id) => `Map${String(id).padStart(3, "0")}`;
function diagramInput(read) {
  const need = (name) => {
    const v = read(name);
    if (v === null) throw new Error(`data/${name}.json \u304C\u7121\u3044`);
    return v;
  };
  const sys = need("System"), infos = need("MapInfos"), commons = read("CommonEvents") ?? [];
  const maps2 = /* @__PURE__ */ new Map();
  for (const i of infos) {
    if (!i) continue;
    const m = read(mapDataName(i.id));
    if (m) maps2.set(i.id, { id: i.id, name: i.name, width: m.width, height: m.height, data: m.data, tilesetId: m.tilesetId, events: m.events ?? [], encounterList: m.encounterList ?? [] });
  }
  const flags = /* @__PURE__ */ new Map();
  for (const t of read("Tilesets") ?? []) if (t) flags.set(t.id, t.flags);
  const troops = new Set((read("Troops") ?? []).filter((t) => t && t.members?.length).map((t) => t.id));
  const lint = lintMzProject({ maps: maps2, flags, start: { mapId: sys.startMapId, x: sys.startX, y: sys.startY }, troops, files: /* @__PURE__ */ new Set() });
  const names = { partyMembers: sys.partyMembers ?? [], switchNames: sys.switches ?? [], variableNames: sys.variables ?? [] };
  const report = analyzeFlags({ maps: maps2, reachedEventIds: lint.reachedEventIds, commonEvents: commons, ...names });
  return {
    maps: maps2,
    mapInfos: infos,
    startMapId: sys.startMapId,
    reached: new Set(lint.reached.keys()),
    commonEvents: commons,
    ...names,
    rounds: new Map(report.flags.map((f) => [f.key, f.round]))
  };
}

// packages/mz-ai-kit/common/core/FlowChart.ts
var kFlowLines = 6;
function flowGraph(items, startText = "\u958B\u59CB") {
  const nodes = [], edges = [];
  const labels = /* @__PURE__ */ new Map(), placed = /* @__PURE__ */ new Set();
  let seq = 0;
  const node = (shape, label, marks = []) => {
    const id = `n${seq++}`;
    nodes.push({ id, label, shape, marks });
    return id;
  };
  const link = (ps, to) => {
    for (const p of ps) edges.push({ from: p.from, to, label: p.label, count: 1, marks: [] });
  };
  const labelNode = (name) => {
    let id = labels.get(name);
    if (!id) {
      id = node("label", `\u30E9\u30D9\u30EB ${name}`);
      labels.set(name, id);
    }
    return id;
  };
  const start = node("start", startText);
  let end = null;
  const endNode = () => end ??= node("end", "\u7D42\u308F\u308A");
  const walk = (list, pending, breaks) => {
    let ps = pending;
    let lines = [], black = false;
    const flush = () => {
      if (!lines.length) return;
      const shown = lines.length > kFlowLines ? [...lines.slice(0, kFlowLines - 1), `\u307B\u304B ${lines.length - kFlowLines + 1} \u884C`] : lines;
      const id = node("do", shown.join("\n"), black ? ["blackBox"] : []);
      link(ps, id);
      ps = [{ from: id, label: "" }];
      lines = [];
      black = false;
    };
    for (const it of list) {
      if (it.kind === "do") {
        lines.push(it.text);
        black ||= !!it.blackBox;
        continue;
      }
      flush();
      switch (it.kind) {
        case "call": {
          const id = node("call", it.text);
          link(ps, id);
          ps = [{ from: id, label: "" }];
          break;
        }
        case "branch": {
          const id = node("branch", it.text);
          link(ps, id);
          ps = it.arms.flatMap((a) => walk(a.body, [{ from: id, label: a.label }], breaks));
          break;
        }
        case "loop": {
          const id = node("loop", it.text);
          link(ps, id);
          const out2 = [];
          link(walk(it.body, [{ from: id, label: "" }], out2).map((p) => ({ ...p, label: p.label || "\u7E70\u308A\u8FD4\u3059" })), id);
          ps = out2;
          break;
        }
        case "break":
          if (breaks) breaks.push(...ps.map((p) => ({ ...p, label: p.label || "\u629C\u3051\u308B" })));
          ps = [];
          break;
        case "exit":
          link(ps.map((p) => ({ ...p, label: p.label || "\u4E2D\u65AD" })), endNode());
          ps = [];
          break;
        case "label": {
          const id = labelNode(it.name);
          placed.add(it.name);
          link(ps, id);
          ps = [{ from: id, label: "" }];
          break;
        }
        case "jump":
          link(ps.map((p) => ({ ...p, label: p.label || "\u30B8\u30E3\u30F3\u30D7" })), labelNode(it.name));
          ps = [];
          break;
      }
    }
    flush();
    return ps;
  };
  link(walk(items, [{ from: start, label: "" }], null), endNode());
  for (const [name, id] of labels) if (!placed.has(name)) {
    const n = nodes.find((x) => x.id === id);
    n.label = `\u7121\u3044\u30E9\u30D9\u30EB ${name}`;
    n.marks.push("missing");
  }
  const into = new Set(edges.map((e) => e.to));
  for (const n of nodes) if (n.shape !== "start" && !into.has(n.id)) n.marks.push("unreached");
  return { nodes, edges, groups: [] };
}

// packages/mz-ai-kit/common/core/MzFlow.ts
var kName = {
  103: "\u6570\u5024\u5165\u529B",
  104: "\u30A2\u30A4\u30C6\u30E0\u9078\u629E",
  105: "\u6587\u7AE0\u306E\u30B9\u30AF\u30ED\u30FC\u30EB",
  109: "\u30B9\u30AD\u30C3\u30D7",
  124: "\u30BF\u30A4\u30DE\u30FC",
  132: "\u6226\u95D8 BGM",
  134: "\u30BB\u30FC\u30D6\u7981\u6B62",
  135: "\u30E1\u30CB\u30E5\u30FC\u7981\u6B62",
  136: "\u30A8\u30F3\u30AB\u30A6\u30F3\u30C8\u7981\u6B62",
  202: "\u4E57\u308A\u7269\u306E\u4F4D\u7F6E",
  203: "\u30A4\u30D9\u30F3\u30C8\u306E\u4F4D\u7F6E",
  204: "\u30B9\u30AF\u30ED\u30FC\u30EB",
  205: "\u79FB\u52D5\u30EB\u30FC\u30C8",
  206: "\u4E57\u308A\u7269\u306E\u4E57\u964D",
  211: "\u900F\u660E\u72B6\u614B",
  212: "\u30A2\u30CB\u30E1\u30FC\u30B7\u30E7\u30F3",
  213: "\u30D5\u30AD\u30C0\u30B7",
  214: "\u30A4\u30D9\u30F3\u30C8\u306E\u4E00\u6642\u6D88\u53BB",
  216: "\u968A\u5217\u6B69\u884C",
  217: "\u968A\u5217\u306E\u96C6\u5408",
  221: "\u30D5\u30A7\u30FC\u30C9\u30A2\u30A6\u30C8",
  222: "\u30D5\u30A7\u30FC\u30C9\u30A4\u30F3",
  223: "\u753B\u9762\u306E\u8272\u8ABF",
  224: "\u30D5\u30E9\u30C3\u30B7\u30E5",
  225: "\u30B7\u30A7\u30A4\u30AF",
  231: "\u30D4\u30AF\u30C1\u30E3\u306E\u8868\u793A",
  232: "\u30D4\u30AF\u30C1\u30E3\u306E\u79FB\u52D5",
  235: "\u30D4\u30AF\u30C1\u30E3\u306E\u6D88\u53BB",
  236: "\u5929\u5019",
  241: "BGM",
  242: "BGM \u306E\u30D5\u30A7\u30FC\u30C9\u30A2\u30A6\u30C8",
  245: "BGS",
  249: "ME",
  250: "SE",
  261: "\u30E0\u30FC\u30D3\u30FC",
  281: "\u30DE\u30C3\u30D7\u540D\u306E\u8868\u793A",
  283: "\u6226\u95D8\u80CC\u666F",
  284: "\u9060\u666F",
  303: "\u540D\u524D\u5165\u529B",
  311: "HP",
  312: "MP",
  313: "\u30B9\u30C6\u30FC\u30C8",
  314: "\u5168\u56DE\u5FA9",
  315: "\u7D4C\u9A13\u5024",
  316: "\u30EC\u30D9\u30EB",
  317: "\u80FD\u529B\u5024",
  318: "\u30B9\u30AD\u30EB",
  319: "\u88C5\u5099",
  320: "\u540D\u524D",
  321: "\u8077\u696D",
  322: "\u30A2\u30AF\u30BF\u30FC\u306E\u753B\u50CF",
  331: "\u6575\u306E HP",
  333: "\u6575\u306E\u30B9\u30C6\u30FC\u30C8",
  334: "\u6575\u306E\u5168\u56DE\u5FA9",
  335: "\u6575\u306E\u51FA\u73FE",
  336: "\u6575\u306E\u5909\u8EAB",
  337: "\u6226\u95D8\u30A2\u30CB\u30E1\u30FC\u30B7\u30E7\u30F3",
  339: "\u6226\u95D8\u884C\u52D5\u306E\u5F37\u5236",
  340: "\u30D0\u30C8\u30EB\u306E\u4E2D\u65AD",
  351: "\u30E1\u30CB\u30E5\u30FC\u753B\u9762",
  352: "\u30BB\u30FC\u30D6\u753B\u9762",
  353: "\u30B2\u30FC\u30E0\u30AA\u30FC\u30D0\u30FC",
  354: "\u30BF\u30A4\u30C8\u30EB\u3078"
};
var kContinue = { 101: 401, 105: 405, 108: 408, 205: 505, 302: 605, 355: 655, 357: 657 };
var kOp = ["\uFF1D", "\uFF0B\uFF1D", "\uFF0D\uFF1D", "\xD7\uFF1D", "\xF7\uFF1D", "\uFF05\uFF1D"];
var kCmp = ["\uFF1D", "\u2265", "\u2264", "\uFF1E", "\uFF1C", "\u2260"];
var short = (s, n = 24) => {
  const a = [...s.replace(/\s+/g, " ").trim()];
  return a.length > n ? `${a.slice(0, n).join("")}\u2026` : a.join("");
};
var range = (a, b) => a === b ? `${a}` : `${a}\u301C${b}`;
function describe(c, names) {
  const a = c.parameters;
  const sw2 = (id) => `s${id}${names.switchNames[Number(id)] ? `\u300C${names.switchNames[Number(id)]}\u300D` : ""}`;
  const va = (id) => `v${id}${names.variableNames[Number(id)] ? `\u300C${names.variableNames[Number(id)]}\u300D` : ""}`;
  const val = (type, v) => type === 1 ? va(v) : String(v);
  const pm = (op) => op === 0 ? "\uFF0B" : "\uFF0D";
  switch (c.code) {
    case 121:
      return `${a[0] === a[1] ? sw2(a[0]) : `s${range(a[0], a[1])}`} \u3092 ${a[2] === 0 ? "ON" : "OFF"}`;
    case 122: {
      const operand = a[3] === 0 ? String(a[4]) : a[3] === 1 ? va(a[4]) : a[3] === 2 ? `\u4E71\u6570 ${a[4]}\u301C${a[5]}` : a[3] === 3 ? "\u30B2\u30FC\u30E0\u30C7\u30FC\u30BF" : "\u2699 \u30B9\u30AF\u30EA\u30D7\u30C8";
      return `${a[0] === a[1] ? va(a[0]) : `v${range(a[0], a[1])}`} ${kOp[Number(a[2])] ?? "\uFF1F"} ${operand}`;
    }
    case 123:
      return `\u30BB\u30EB\u30D5\u30B9\u30A4\u30C3\u30C1 ${a[0]} \u3092 ${a[1] === 0 ? "ON" : "OFF"}`;
    case 125:
      return `\u304A\u91D1 ${pm(a[0])}${val(a[1], a[2])}`;
    case 126:
      return `\u30A2\u30A4\u30C6\u30E0 ${a[0]} ${pm(a[1])}${val(a[2], a[3])}`;
    case 127:
      return `\u6B66\u5668 ${a[0]} ${pm(a[1])}${val(a[2], a[3])}`;
    case 128:
      return `\u9632\u5177 ${a[0]} ${pm(a[1])}${val(a[2], a[3])}`;
    case 129:
      return `\u4EF2\u9593 ${a[0]} \u3092${a[1] === 0 ? "\u52A0\u3048\u308B" : "\u5916\u3059"}`;
    case 201:
      return a[0] === 1 ? `\u5834\u6240\u79FB\u52D5 \u2192 \u5909\u6570 ${a[1]} \u306E\u30DE\u30C3\u30D7` : `\u5834\u6240\u79FB\u52D5 \u2192 \u30DE\u30C3\u30D7 ${a[1]}\uFF08${a[2]}, ${a[3]}\uFF09`;
    case 230:
      return `\u30A6\u30A7\u30A4\u30C8 ${a[0]}`;
    case 241:
    case 245:
    case 249:
    case 250: {
      const n = a[0]?.name;
      return `${kName[c.code]} ${n || "\u306A\u3057"}`;
    }
    case 301:
      return battleText(a);
    case 302:
      return "\u30B7\u30E7\u30C3\u30D7";
    case 355:
      return "\u2699 \u30B9\u30AF\u30EA\u30D7\u30C8";
    case 356:
      return `\u2699 \u30D7\u30E9\u30B0\u30A4\u30F3\u30B3\u30DE\u30F3\u30C9 ${short(String(a[0] ?? ""), 16)}`;
    case 357:
      return `\u2699 ${a[0]}: ${a[2] || a[1]}`;
    case 108:
      return `\u6CE8: ${short(String(a[0] ?? ""))}`;
    default:
      return kName[c.code] ?? `\u547D\u4EE4 ${c.code}`;
  }
}
var battleText = (a) => `\u6226\u95D8 ${a[0] === 0 ? `\u6575\u30B0\u30EB\u30FC\u30D7 ${a[1]}` : a[0] === 1 ? `\u5909\u6570 ${a[1]} \u306E\u6575\u30B0\u30EB\u30FC\u30D7` : "\u30A8\u30F3\u30AB\u30A6\u30F3\u30C8\u3068\u540C\u3058\u6575"}`;
function condText(a, names) {
  const sw2 = (id) => `s${id}${names.switchNames[Number(id)] ? `\u300C${names.switchNames[Number(id)]}\u300D` : ""}`;
  const va = (id) => `v${id}${names.variableNames[Number(id)] ? `\u300C${names.variableNames[Number(id)]}\u300D` : ""}`;
  switch (Number(a[0])) {
    case 0:
      return `${sw2(a[1])} \u304C ${a[2] === 0 ? "ON" : "OFF"}`;
    case 1:
      return `${va(a[1])} ${kCmp[Number(a[4])] ?? "\uFF1F"} ${a[2] === 1 ? va(a[3]) : a[3]}`;
    case 2:
      return `\u30BB\u30EB\u30D5\u30B9\u30A4\u30C3\u30C1 ${a[1]} \u304C ${a[2] === 0 ? "ON" : "OFF"}`;
    case 3:
      return `\u30BF\u30A4\u30DE\u30FC ${a[2] === 0 ? "\u2265" : "\u2264"} ${a[1]} \u79D2`;
    case 4:
      return `\u30A2\u30AF\u30BF\u30FC ${a[1]} ${["\u304C\u30D1\u30FC\u30C6\u30A3\u306B\u3044\u308B", "\u306E\u540D\u524D", "\u306E\u8077\u696D", "\u306E\u30B9\u30AD\u30EB", "\u306E\u6B66\u5668", "\u306E\u9632\u5177", "\u306E\u30B9\u30C6\u30FC\u30C8"][Number(a[2])] ?? "\u306E\u6761\u4EF6"}${Number(a[2]) > 0 ? ` ${a[3]}` : ""}`;
    case 5:
      return `\u6575 ${Number(a[1]) + 1} ${a[2] === 0 ? "\u304C\u51FA\u3066\u3044\u308B" : `\u304C\u30B9\u30C6\u30FC\u30C8 ${a[3]}`}`;
    case 6:
      return `\u30AD\u30E3\u30E9 ${a[1]} \u306E\u5411\u304D\u304C ${a[2]}`;
    case 7:
      return `\u304A\u91D1 ${["\u2265", "\u2264", "\uFF1C"][Number(a[2])] ?? "\uFF1F"} ${a[1]}`;
    case 8:
      return `\u30A2\u30A4\u30C6\u30E0 ${a[1]} \u3092\u6301\u3064`;
    case 9:
      return `\u6B66\u5668 ${a[1]} \u3092\u6301\u3064`;
    case 10:
      return `\u9632\u5177 ${a[1]} \u3092\u6301\u3064`;
    case 11:
      return `\u30DC\u30BF\u30F3 ${a[1]}`;
    case 12:
      return "\u2699 \u30B9\u30AF\u30EA\u30D7\u30C8";
    case 13:
      return `\u4E57\u308A\u7269 ${a[1]} \u306B\u4E57\u3063\u3066\u3044\u308B`;
    default:
      return `\u6761\u4EF6 ${a[0]}`;
  }
}
var messageText = (head, lines) => {
  const who = String(head.parameters[4] ?? "").trim();
  const body = short(lines.map((l) => String(l.parameters[0] ?? "").trim()).reduce((s, t) => s && /[\x21-\x7e]$/.test(s) ? `${s} ${t}` : s + t, ""));
  return who ? `${who}\u300C${body}\u300D` : `\u300C${body}\u300D`;
};
function mzFlowItems(list, names) {
  let i = 0;
  const at = (code, indent) => i < list.length && list[i].code === code && list[i].indent === indent;
  const block = (indent) => {
    const out2 = [];
    while (i < list.length && list[i].indent >= indent) {
      const c = list[i], a = c.parameters;
      if (c.indent > indent) {
        ++i;
        continue;
      }
      if (c.code === 0) {
        ++i;
        break;
      }
      ++i;
      const cont = kContinue[c.code], extra = [];
      if (cont) while (at(cont, indent)) extra.push(list[i++]);
      switch (c.code) {
        case 101:
          out2.push({ kind: "do", text: messageText(c, extra) });
          break;
        case 102: {
          const arms = [];
          while (at(402, indent) || at(403, indent)) {
            const w = list[i++];
            arms.push({ label: w.code === 402 ? short(String(w.parameters[1] ?? ""), 16) : "\u30AD\u30E3\u30F3\u30BB\u30EB", body: block(indent + 1) });
          }
          if (at(404, indent)) ++i;
          out2.push({ kind: "branch", text: "\u9078\u629E\u80A2", arms });
          break;
        }
        case 111: {
          const yes = block(indent + 1);
          const arms = [{ label: "\u306F\u3044", body: yes }];
          if (at(411, indent)) {
            ++i;
            arms.push({ label: "\u3044\u3044\u3048", body: block(indent + 1) });
          } else arms.push({ label: "\u3044\u3044\u3048", body: [] });
          if (at(412, indent)) ++i;
          out2.push({ kind: "branch", text: condText(a, names), arms });
          break;
        }
        case 112: {
          const body = block(indent + 1);
          if (at(413, indent)) ++i;
          out2.push({ kind: "loop", text: "\u30EB\u30FC\u30D7", body });
          break;
        }
        case 113:
          out2.push({ kind: "break" });
          break;
        case 115:
          out2.push({ kind: "exit" });
          break;
        case 117:
          out2.push({ kind: "call", text: `\u30B3\u30E2\u30F3 ${a[0]}${names.commonNames[Number(a[0])] ? `\uFF08${names.commonNames[Number(a[0])]}\uFF09` : ""}` });
          break;
        case 118:
          out2.push({ kind: "label", name: String(a[0]) });
          break;
        case 119:
          out2.push({ kind: "jump", name: String(a[0]) });
          break;
        case 301: {
          if (!(at(601, indent) || at(602, indent) || at(603, indent))) {
            out2.push({ kind: "do", text: battleText(a) });
            break;
          }
          const arms = [];
          while (at(601, indent) || at(602, indent) || at(603, indent)) {
            const w = list[i++];
            arms.push({ label: w.code === 601 ? "\u52DD\u3061" : w.code === 602 ? "\u9003\u3052\u305F" : "\u8CA0\u3051", body: block(indent + 1) });
          }
          if (at(604, indent)) ++i;
          out2.push({ kind: "branch", text: battleText(a), arms });
          break;
        }
        case 401:
        case 402:
        case 403:
        case 404:
        case 405:
        case 408:
        case 411:
        case 412:
        case 413:
        case 505:
        case 601:
        case 602:
        case 603:
        case 604:
        case 605:
        case 655:
        case 657:
          break;
        // 親の無い続きの行・終わりの印（崩れたデータ）
        default: {
          const blackBox = c.code === 355 || c.code === 356 || c.code === 357 || c.code === 122 && a[3] === 4;
          out2.push({ kind: "do", text: c.code === 302 ? `\u30B7\u30E7\u30C3\u30D7\uFF08${extra.length + 1} \u54C1\uFF09` : describe(c, names), ...blackBox ? { blackBox } : {} });
        }
      }
    }
    return out2;
  };
  return block(0);
}
var kTriggerName = ["\u6C7A\u5B9A\u30DC\u30BF\u30F3", "\u30D7\u30EC\u30A4\u30E4\u30FC\u304B\u3089\u63A5\u89E6", "\u30A4\u30D9\u30F3\u30C8\u304B\u3089\u63A5\u89E6", "\u81EA\u52D5\u5B9F\u884C", "\u4E26\u5217\u51E6\u7406"];
var kCommonTrigger = ["\u547C\u3070\u308C\u305F\u3068\u304D", "\u81EA\u52D5\u5B9F\u884C", "\u4E26\u5217\u51E6\u7406"];
function flowMermaid(g) {
  const shape = { start: ['(["', '"])'], end: ['(["', '"])'], do: ['["', '"]'], branch: ['{"', '"}'], loop: ['{{"', '"}}'], label: ['>"', '"]'], call: ['[["', '"]]'] };
  const L = ["```mermaid", "flowchart TD"];
  for (const n of g.nodes) L.push(`    ${n.id}${shape[n.shape][0]}${mermaidText(n.label).replace(/\n/g, "<br/>")}${shape[n.shape][1]}`);
  for (const e of g.edges) L.push(e.label ? `    ${e.from} -- "${mermaidText(e.label)}" --> ${e.to}` : `    ${e.from} --> ${e.to}`);
  L.push("    classDef unreached stroke-dasharray:4 3,fill:#8883,stroke:#888,color:#888", "    classDef missing fill:#d003,stroke:#d00");
  for (const k of ["unreached", "missing"]) {
    const ids = g.nodes.filter((n) => n.marks.includes(k)).map((n) => n.id);
    if (ids.length) L.push(`    class ${ids.join(",")} ${k}`);
  }
  L.push("```");
  return L.join("\n");
}
var kHead = [
  "\u3072\u3057\u5F62: \u5206\u5C90\uFF08\u6761\u4EF6\u5206\u5C90\u30FB\u9078\u629E\u80A2\u30FB\u6226\u95D8\uFF09\u3002\u516D\u89D2\u5F62: \u30EB\u30FC\u30D7\u3002\u4E8C\u91CD\u306E\u67A0: \u30B3\u30E2\u30F3\u30A4\u30D9\u30F3\u30C8\u3092\u547C\u3076\u3002\u65D7\u306E\u5F62: \u30E9\u30D9\u30EB\u3002\u2699: \u30B9\u30AF\u30EA\u30D7\u30C8\u304B\u30D7\u30E9\u30B0\u30A4\u30F3\u30B3\u30DE\u30F3\u30C9\uFF08\u4E2D\u306F\u898B\u306A\u3044\uFF09\u3002",
  "\u7070\u8272\u306E\u7834\u7DDA\u306E\u67A0: \u3069\u3053\u304B\u3089\u3082\u6765\u306A\u3044\u547D\u4EE4\uFF08\u30B8\u30E3\u30F3\u30D7\u3084\u4E2D\u65AD\u306E\u5F8C\uFF09\u3002\u8D64\u3044\u5857\u308A: \u7F6E\u304B\u308C\u3066\u3044\u306A\u3044\u30E9\u30D9\u30EB\u3002",
  ""
];
var hasBody = (list) => list.some((c) => c.code !== 0);
function pageFlowMermaid(pg, names) {
  const c = pg.conditions, cond = [];
  if (c.switch1Valid) cond.push(`s${c.switch1Id}`);
  if (c.switch2Valid) cond.push(`s${c.switch2Id}`);
  if (c.variableValid) cond.push(`v${c.variableId} \u2265 ${c.variableValue}`);
  if (c.selfSwitchValid) cond.push(`\u30BB\u30EB\u30D5\u30B9\u30A4\u30C3\u30C1 ${c.selfSwitchCh ?? "A"}`);
  if (c.itemValid) cond.push(`\u30A2\u30A4\u30C6\u30E0 ${c.itemId}`);
  if (c.actorValid) cond.push(`\u30A2\u30AF\u30BF\u30FC ${c.actorId}`);
  const start = `\u958B\u59CB\uFF08${kTriggerName[pg.trigger] ?? pg.trigger}\uFF09${cond.length ? `
\u51FA\u308B\u6761\u4EF6: ${cond.join("\u30FB")}` : ""}`;
  return flowMermaid(flowGraph(mzFlowItems(pg.list, names), start));
}
function commonFlowMermaid(ce, names) {
  const start = `\u958B\u59CB\uFF08${kCommonTrigger[ce.trigger] ?? ce.trigger}\uFF09${ce.trigger ? `
\u51FA\u308B\u6761\u4EF6: s${ce.switchId}` : ""}`;
  return flowMermaid(flowGraph(mzFlowItems(ce.list, names), start));
}
function mapFlowMarkdown(m, names) {
  const L = [`# Map${String(m.id).padStart(3, "0")}\uFF08${m.name}\uFF09\u306E\u30A4\u30D9\u30F3\u30C8`, "", ...kHead];
  for (const e of m.events) {
    if (!e) continue;
    e.pages.forEach((pg, k) => {
      if (!hasBody(pg.list)) return;
      L.push(`## EV${String(e.id).padStart(3, "0")} ${e.name} \u306E ${k + 1} \u30DA\u30FC\u30B8`, "", pageFlowMermaid(pg, names), "");
    });
  }
  return L.join("\n");
}
function commonFlowMarkdown(commons, names) {
  const L = ["# \u30B3\u30E2\u30F3\u30A4\u30D9\u30F3\u30C8", "", ...kHead];
  for (const ce of commons) {
    if (!ce || !hasBody(ce.list)) continue;
    L.push(`## \u30B3\u30E2\u30F3 ${ce.id} ${ce.name}`, "", commonFlowMermaid(ce, names), "");
  }
  return L.join("\n");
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

// packages/mz-ai-kit/check/mz-diagram.mts
var { pos, opt } = parseArgs(process.argv.slice(2));
var [dir] = pos;
var out = opt("--out");
var only = opt("--only");
if (!dir || !isMzProject(dir) || !out || only && !["maps", "flags", "events"].includes(only)) {
  console.log("\u4F7F\u3044\u65B9: node bin/mz-diagram.mjs <MZ \u306E\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8> --out <\u6240> [--only maps|flags|events]");
  console.log("Result: FAIL");
  process.exit(1);
}
var rel = relative2(resolve2(dir), resolve2(out));
if (!rel || !rel.startsWith("..") && !isAbsolute2(rel)) {
  console.log(`\u8AA4\u308A --out \u304C\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306E\u4E2D\u3092\u6307\u3057\u3066\u3044\u308B\uFF08${out}\uFF09\u3002\u30D7\u30ED\u30B8\u30A7\u30AF\u30C8\u306E\u5916\u306E\u4F5C\u696D\u306E\u30D5\u30A9\u30EB\u30C0\u3092\u6307\u3059`);
  console.log("Result: FAIL");
  process.exit(1);
}
var inp;
var skipped;
try {
  inp = diagramInput((name) => existsSync2(join2(dir, "data", `${name}.json`)) ? readData(dir, name) : null);
  const listed = new Set(inp.mapInfos.filter(Boolean).map((i) => i.id));
  skipped = readdirSync2(join2(dir, "data")).filter((f) => /^Map\d{3,}\.json$/.test(f) && !listed.has(Number(f.slice(3, -5))));
} catch (e) {
  console.log(`\u8AA4\u308A \u30C7\u30FC\u30BF\u3092\u8AAD\u3081\u306A\u3044: ${e.message}`);
  console.log("Result: FAIL");
  process.exit(1);
}
var want = (k) => !only || only === k;
var maps = want("maps") ? buildMapGraph(inp) : null;
var crud = want("flags") ? buildCrud(inp) : null;
if (maps) {
  writeOut(join2(out, "maps.md"), mapsMarkdown(maps));
  const n = (m) => maps.nodes.filter((x) => x.marks.includes(m)).length;
  console.log(`\u30DE\u30C3\u30D7\u306E\u9077\u79FB\u56F3: \u70B9 ${maps.nodes.length}\u30FB\u77E2\u5370 ${maps.edges.length}\uFF08\u5C4A\u304B\u306A\u3044 ${n("unreached")}\u30FB\u51FA\u53E3\u306A\u3057 ${n("noExit")}\u30FB\u7121\u3044\u30DE\u30C3\u30D7 ${n("missing")}\uFF09`);
}
if (crud) {
  writeOut(join2(out, "flags.md"), flagsMarkdown(crud, inp.maps));
  const n = (m) => crud.flags.filter((f) => f.marks.includes(m)).length;
  console.log(`\u65D7\u306E CRUD \u8868: \u65D7 ${crud.flags.length}\u30FB\u5834\u6240 ${crud.places.length}\uFF08\u8AAD\u3080\u306E\u306B\u7ACB\u305F\u306A\u3044 ${n("readNeverSet")}\u30FB\u7ACB\u3066\u308B\u306E\u306B\u8AAD\u307E\u306A\u3044 ${n("setNeverRead")}\u30FB\u7ACB\u3064\u524D\u306B\u8AAD\u3080 ${n("notSetInTime")}\uFF09`);
}
var pages = 0;
if (want("events")) {
  const names = { switchNames: inp.switchNames, variableNames: inp.variableNames, commonNames: inp.commonEvents.map((c) => c?.name) };
  for (const m of inp.maps.values()) {
    const n = m.events.reduce((s, e) => s + (e?.pages.filter((p) => p.list.some((c) => c.code !== 0)).length ?? 0), 0);
    if (!n) continue;
    pages += n;
    writeOut(join2(out, "events", `Map${String(m.id).padStart(3, "0")}.md`), mapFlowMarkdown(m, names));
  }
  const commons = inp.commonEvents.filter((c) => c && c.list.some((x) => x.code !== 0)).length;
  if (commons) writeOut(join2(out, "events", "common.md"), commonFlowMarkdown(inp.commonEvents, names));
  console.log(`\u30A4\u30D9\u30F3\u30C8\u306E\u30D5\u30ED\u30FC\u30C1\u30E3\u30FC\u30C8: \u30DA\u30FC\u30B8 ${pages}\u30FB\u30B3\u30E2\u30F3\u30A4\u30D9\u30F3\u30C8 ${commons}`);
}
if (skipped.length) console.log(`\u63CF\u304B\u306A\u3044\uFF08MapInfos \u306B\u7121\u3044\uFF09: ${skipped.join("\u30FB")}`);
writeOut(join2(out, "diagram.json"), JSON.stringify({ maps, crud, skipped }, null, 2));
console.log(`\u66F8\u3044\u305F: ${[maps && "maps.md", crud && "flags.md", want("events") && "events/", "diagram.json"].filter(Boolean).join("\u30FB")}\uFF08${out}\uFF09`);
console.log(existsSync2(join2(out, "diagram.json")) ? "Result: PASS" : "Result: FAIL");
