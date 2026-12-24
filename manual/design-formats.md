# 設計図の書き方（db.json・balance.json・glossary.json・assets-ledger.json）

物語の設計図（story.json）のほかに、長編で使う 4 つの設計図の形を説明する。どれも作業のフォルダの `design/` に置き、台本が読む。
人が書いても、Claude Code に書かせてもよい。見本は `samples/moonlight-herb/` にある。

## 1. データベース（db.json → `bin/mz-db.mjs`）

```json
{
  "skills": [{ "id": 236, "name": "月光斬", "mp": 6, "scope": "enemy", "damage": "hp-damage", "formula": "a.atk * 4 - b.def * 2", "element": 1, "hit": "physical", "occasion": "battle", "stype": 1 }],
  "items": [{ "id": 31, "name": "月見草の実", "price": 40, "scope": "ally", "recoverHp": { "rate": 0, "flat": 300 } }],
  "weapons": [{ "id": 51, "name": "月の短剣", "price": 900, "wtype": 1, "etype": 1, "params": { "atk": 18 } }],
  "enemies": [{ "id": 6, "name": "洞窟コウモリ", "battler": "Crow", "params": { "mhp": 160, "atk": 22 }, "exp": 12, "gold": 8, "actions": [{ "skill": 1 }], "drops": [{ "kind": "item", "id": 31, "denominator": 4 }] }],
  "troops": [{ "id": 6, "name": "洞窟コウモリ*3", "members": [6, 6, 6] }],
  "classes": [{ "id": 9, "name": "月の剣士", "exp": [30, 20, 30, 30], "params": { "mhp": [450, 6000], "atk": [20, 400, 1.1] }, "learnings": [{ "level": 3, "skill": 236 }] }]
}
```

| 決まり | 中身 |
|---|---|
| 番号 | 書いた番号の項目だけを書く。今ある項目があれば、それを写して書いた欄だけ替える。無ければ同じ表の 1 番を写す |
| 印 | 台本が書いた項目のメモ欄の最後の行に `kaede:db` が付く。印の無い、名前のある項目を替えるときは `"take": true` が要る（人が MZ で作った項目を消さないため） |
| `scope` | `enemy`・`enemies`・`random-enemy`・`ally`・`allies`・`dead-ally`・`dead-allies`・`user`・`none` |
| `damage` | `hp-damage`・`mp-damage`・`hp-recover`・`mp-recover`・`hp-drain`・`mp-drain`・`none`。`formula` は MZ と同じ JavaScript の式で、台本が見本の戦う者で 1 度評価する |
| `hit`・`occasion` | `certain`・`physical`・`magical` / `always`・`battle`・`menu`・`never` |
| 職業の `params` | 能力ごとに `[レベル 1 の値, レベル 99 の値, 曲がり具合（1 で直線。省くと 1）]` |
| `raw` | 扱っていない欄を MZ の形のまま重ねる（例 `"raw": { "speed": 100 }`） |

`--out <所>` で、職業ごとのレベル・経験値・能力の表（classes.csv）を書く。

## 2. 釣り合い（balance.json → `bin/mz-battle-sim.mjs`・`bin/mz-economy.mjs`）

```json
{
  "party": [1, 2],
  "runs": 200,
  "cases": [{ "name": "ボス 魔獣", "troops": [5], "levels": [3, 4, 5], "min": 0.6, "maxTurns": 10, "strategies": ["auto", "attack"], "items": [{ "id": 7, "count": 3 }], "equip": { "1": [51] } }],
  "route": [{ "map": "kaede:world", "battles": 4 }, { "map": "kaede:dungeon_cave", "battles": 6, "minLevel": 3, "maxLevel": 8 }]
}
```

| 欄 | 中身 |
|---|---|
| `cases` | 模擬戦。群れ × レベル × 作戦ごとに `runs` 回回す。決まり（`min` 勝率の下限・`maxTurns` 平均ターンの上限）は 1 番目の作戦にだけ当てる |
| 作戦 | `auto`（MZ の自動戦闘。行動を評価して選ぶ）・`attack`（通常攻撃だけ） |
| `equip` | アクターごとの装備。武器は番号、防具は負の番号（`-3` は防具 3）。持ち物に無くても着ける。職業の決まりで着けられない物・無い番号は誤り `B-EQUIP` |
| `route` | 道筋。場所ごとの戦いの数（エンカウントの重みで平らにした 1 戦 × 数）。固定の戦い（イベントの戦闘）と宝箱のお金は全部数える。`minLevel`・`maxLevel` は出る時のレベルの決まり |

## 3. 用語集（glossary.json → `bin/mz-text.mjs`）

```json
{ "terms": [{ "word": "ミモザの村", "variants": ["ミモザ村"] }], "rules": [{ "pattern": "ﾞ|ﾟ", "message": "半角カナの濁点" }] }
```

`terms` の `variants` が文にあれば誤り（T-TERM）。`rules` は正規表現に当たれば注意（T-RULE）。

## 4. 素材の帳面（assets-ledger.json → `bin/mz-assets.mjs`）

```json
{
  "rules": [{ "match": "img/tilesets/My_*", "source": "自分で描いた", "license": "自分の物", "credit": "" }],
  "files": { "audio/bgm/Battle_Night.ogg": { "source": "買った（店と品の名前）", "license": "商用可・改変可", "url": "https://…", "credit": "作曲: …", "used": true } }
}
```

| 欄 | 中身 |
|---|---|
| `rules` | `*` を使える道の型。上から順に最初に当たった物 |
| `files` | 1 ファイルごと。`rules` より強い |
| `used: true` | プラグインが名前で読むなど、データに出ない素材を「使っている」にする |
| `credit` | 書いた物がクレジットの下書き（`--out` の credits.md）に並ぶ |

`--init <帳面>` で、使っている素材だけを並べた雛形を書く（今ある中身は残す）。出どころと使用許諾は人が確かめて埋める。
