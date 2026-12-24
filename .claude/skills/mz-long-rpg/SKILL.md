---
name: mz-long-rpg
description: Use when the user asks to make, continue or check a full-length (commercial, Steam-level) RPG Maker MZ game with this kit — planning, story, maps, database, events, balance, text, assets, release. Triggers on "長編を作って", "製品にしたい", "Steamで売りたい", "続きを進めて", "どこまでできた", "進み具合", "/mz-long-rpg".
---

# 長編の MZ の RPG を工程ごとに進める

作業のフォルダ（このキットを置いた所）で働く。工程ごとに、決まった md と設計図（JSON）を残し、台本で確かめる。
面白さ・絵と音・物語の声・最後の判断・Steam のアカウントとお金は人が持つ。Claude Code は量が多く、決まりで確かめられる仕事をする。

## 始める時

1. `docs/` が無ければ `node bin/mz-init.mjs . --mz <MZ のプロジェクト>`
2. `docs/00-progress/progress.md` と、触る工程の md を読む。頭の `状態` が `決まり` の md は、人に聞かずに変えない
3. `node bin/mz-progress.mjs . --mz <MZ のプロジェクト>` で今の数と最後の結果を見る

## 工程と台本

| 工程 | 設計図 | 台本 | md |
|---|---|---|---|
| 02 物語 | `design/story.json` | `mz-story`・`mz-flags`（旗の詰み） | `docs/02-story/` |
| 03 マップ | — | `mz-samplemap --list --sheet`・`--add`（MZ の見本のマップ。絵の一覧を見て選び、名前を付けて足す）・`mz-view --png`・`mz-lint` | `docs/03-maps/<ID>.md` |
| 04 データベース | `design/db.json` | `mz-db` | `docs/04-db/db-plan.md` |
| 05 イベント | `design/story.json` | `mz-story`・`mz-lint`・`mz-flags` | `docs/05-events/events.md` |
| 06 釣り合い | `design/balance.json` | `mz-battle-sim`・`mz-economy` | `docs/06-balance/balance.md` |
| 08 素材 | `design/assets-ledger.json` | `mz-assets` | `docs/08-assets/` |
| 09・10 文と翻訳 | `design/glossary.json`・`design/text-<言葉>.json` | `mz-text` | `docs/09-text/`・`docs/10-translation/` |
| 11 試し | `design/story.json` の `playtest` | `mz-playtest --speed 4 --save-test --explore` | `docs/11-test/runs.md`・`bugs.md` |
| 12 プラグイン | — | `mz-plugins --md` | `docs/12-plugins/plugins.md` |
| 13 出す準備 | — | `mz-release --md`・`mz-store` | `docs/13-release/` |

設計図の形は `manual/story-format.md` と `manual/design-formats.md`。

## 決まり

- 台本の出力は `--out out/<YYYYMMDD-HHMMSS>-<台本>` に置き、md には道と数だけ書く
- 台本の最後の行が `Result: PASS` になるまで、設計図を直して回し直す。MZ のデータは手で直さない
- 作業の終わりに、触った md の `確かめ` と `見直しの記録` に 1 行ずつ足し、中身を変えたら `版` を上げる。最後に `node bin/mz-docs.mjs . --mz <MZ のプロジェクト>`
- 台詞・ストアの文は下書き。人が直す前提で、`状態: 下書き` のままにする
- MZ のエディタが開いていたら書かない（台本が止まる）。人に閉じてもらう
