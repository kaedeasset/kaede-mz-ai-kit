---
name: mz-balance
description: Use when the user asks to build or change the RPG Maker MZ database (classes, skills, items, weapons, armors, enemies, troops) from a design, or to check or tune battle balance, levels and money with this kit. Triggers on "データベースを作って", "敵を足して", "バランスを見て", "ボスが強すぎ", "模擬戦", "レベルとお金", "/mz-balance".
---

# データベースと釣り合い

## データベース（db.json）

1. `docs/04-db/db-plan.md` の方針（レベルの上限・伸び方・装備の段・ボスの個性）を読む
2. 今の番号を MZ の `data/*.json` で見て、使う番号を決める（印 `kaede:db` の無い、名前のある項目は `take: true` が無いと替えない）
3. `design/db.json` を書く（形は `manual/design-formats.md` §1）
4. `node bin/mz-db.mjs <MZ> design/db.json --dry` で誤りを直し、`node bin/mz-db.mjs <MZ> design/db.json --out out/<日時>-mz-db` で書く

## 釣り合い（balance.json）

1. `design/balance.json` の `cases`（どの群れを・どのレベルで・勝率の下限）と `route`（場所ごとの戦いの数）を書く
2. `node bin/mz-economy.mjs <MZ> design/balance.json --out out/<日時>-mz-economy` で、着いた時のレベルと財布を見る。そのレベルを `cases` の `levels` に使う
3. `node bin/mz-battle-sim.mjs <MZ> design/balance.json --out out/<日時>-mz-battle-sim`（1 戦 1〜2 ミリ秒。200 回 × 20 通りで 1 分ほど）
4. `誤り B-RULE` が出たら、敵の能力・行動（db.json）か仲間のレベル（story.json の actors）か道筋を直して 3 へ
5. `docs/06-balance/balance.md` の「模擬戦の結果」に表を写し、`直した数` に前と後を書く

## 知っておくこと

- 模擬戦は MZ の本体の戦いをプラグイン込みでそのまま回す（式を作り直さない）。乱数は MZ のまま、回数で平らにする
- 作戦 `auto` は MZ の自動戦闘（人より賢いことがある）、`attack` は通常攻撃だけ（人より弱い）。下限は `attack` で満たせば、たいていの人は勝てる
- 手ざわり（気持ちよさ・緊張）は数で決まらない。最後は人が遊んで決める
