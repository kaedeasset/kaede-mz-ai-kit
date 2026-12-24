---
name: mz-release
description: Use when the user asks to check text, assets, plugins or overall release readiness of an RPG Maker MZ game made with this kit, or to draft store text. Triggers on "誤字を見て", "文を点検して", "翻訳の準備", "素材の権利", "クレジット", "プラグインを見て", "出す前の点検", "リリース前", "ストアの文", "/mz-release".
---

# 文・素材・プラグイン・出す前の点検

| すること | 台本 |
|---|---|
| 文を全部抜き出して、はみ出し・用語のゆれ・表記の混ざりを見る | `node bin/mz-text.mjs <MZ> --glossary design/glossary.json --out out/<日時>-mz-text` |
| 翻訳の表の雛形を作る・訳を点検する | `mz-text <MZ> --template en --to design/text-en.json`・`mz-text <MZ> --translation design/text-en.json` |
| 素材の出どころ・無いファイル・使っていない物・クレジット | `node bin/mz-assets.mjs <MZ> design/assets-ledger.json --out out/<日時>-mz-assets`（初めは `--init design/assets-ledger.json`） |
| プラグインの順番・要る物・抜け | `node bin/mz-plugins.mjs <MZ> --md docs/12-plugins/plugins-table.md` |
| 出す前の点検表 | `node bin/mz-release.mjs <MZ> --goal <最後のイベント> --glossary design/glossary.json --ledger design/assets-ledger.json --md docs/13-release/checklist-auto.md` |
| ストアの文の下書きと画面の候補 | `node bin/mz-store.mjs . --mz <MZ> --playtest out/<日時>-mz-playtest` |

## 決まり

- 文を直すのは story.json か MZ のエディタ（データを手で直さない）。データベースの文は db.json
- 素材の出どころと使用許諾は、人が確かめて帳面に書く。Claude Code は空いている所を数えて伝えるだけで、出どころを推し量って埋めない
- `mz-release` の「人」の行（Steam の設定・年齢と AI の申告・値段・人の通し）は、人がするか決める。Claude Code は Steamworks に触らない
- 点検表の `プロジェクトの中に控え・設計図・記録が無い` が NG なら、MZ のプロジェクトの中の `kaede-backup/` などを外へ移すよう人に伝える（消さない）
