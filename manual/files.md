# 配布物のファイルの説明書（Kaede MZ キット）

このキットのフォルダに入っているファイルの全部と、それぞれが何か・何を読み何を書くかを説明する。
**表に無いファイルは配布物に入っていない。** 組み立ての台本（`mz-kit-build`）が、この表と実際のファイルを突き合わせ、ずれていれば組み立てを止める。

## 1. 要る物

| 物 | 版 | 何に使う | 入れ方 |
|---|---|---|---|
| Node.js | 22 以上 | `bin/` の台本を動かす | 公式の入れ物 |
| Playwright と Chromium | 1.63.0 | `mz-playtest`・`mz-battle-sim` が MZ の本体をブラウザで動かす | このフォルダで `npm install` の後、`npx playwright install chromium` |
| RPG ツクール MZ | 1.10.0 で確かめた | 作品のプロジェクトを作る・開く・書き出す | 作者が持つ（このキットには入っていない） |
| ffmpeg | どれでも | 自動の遊びの動画を mp4 に縮める。無ければ webm のまま | 任意 |
| Claude Code | 2.1.358・モデル Claude Fable 5.2 で確かめた | このフォルダを開いて、`CLAUDE.md` とスキルで作業する。はじめて起動したときにログインする | 任意（台本だけでも使える） |

## 2. フォルダの形

```text
kaede-mz-ai-kit/
  README.md  CLAUDE.md  VERSION.txt  package.json  LICENSE  .gitignore
  .claude/            Claude Code の設定とスキル
  bin/                台本（Node.js でそのまま動く .mjs）と、絵に字を書くフォントの絵
  manual/             設計図の書き方とこの説明書（作者の工程の md は mz-init が作る docs/ に置き、ここには混ぜない）
  samples/            見本の作品「森の灯り」「月あかりの薬草」の設計図
```

## 3. ファイルごとの説明

「MZ へ書く」は、MZ のプロジェクトの `data/` などを書き替えるか。書く台本は、MZ のエディタが開いていれば止まり、書く前に `data/` を作業のフォルダの `backup/` へ控える。

### 3.1 フォルダの頭

| ファイル | 何か | 人が直すか |
|---|---|---|
| `README.md` | キットの紹介・入れ方・最初の使い方 | 直さない |
| `CLAUDE.md` | Claude Code が守る決まりと台本の一覧（このフォルダを開くと Claude Code が読む） | 作品に合わせて足してよい |
| `VERSION.txt` | キットの版と、組み立てた元のコミット | 直さない |
| `LICENSE` | キットの使用許諾（MIT） | 直さない |
| `LICENSE-acorn.txt` | 台本に固めてある acorn の使用許諾（MIT） | 直さない |
| `package.json` | `npm install` で Playwright を入れるための定め | 直さない |
| `.gitignore` | git に入れない物の一覧（作品のフォルダ・MZ のデータの控え・確かめの結果・`node_modules/`） | 直してよい |

### 3.2 Claude Code の設定とスキル（`.claude/`）

| ファイル | 何か |
|---|---|
| `.claude/settings.json` | `bin/` の台本を聞かずに回してよい許し（allow）と、MZ の `data/*.json`・`js/` を Claude Code が手で直すのを止める決まり・Claude Code が見張り `mz-guard` を自分で回すのを止める決まり（deny）・ファイルを消す・外へ送るコマンドは毎回たずねる決まり（ask）・キットのフォルダの外を手で書く道具を止める見張りの hook（`bin/mz-guard.mjs`） |
| `.claude/rules/story-design.md` | 設計図（`projects/` の中の `design/*.json`）を触るときだけ読む決まり |
| `.claude/skills/mz-start/SKILL.md` | はじめての人と話しながら始める手順（1 つずつ聞く → 話の骨を見せる → mz-short-rpg で作る → 遊び方を伝える）。「作品づくりを始めます」と頼むと使う |
| `.claude/skills/mz-short-rpg/SKILL.md` | 短編を作る手順（マップを入れる → 物語の設計図 → 点検 → 自動の遊び） |
| `.claude/skills/mz-playtest/SKILL.md` | 自動の遊びの回し方と出力の読み方 |
| `.claude/skills/mz-long-rpg/SKILL.md` | 長編を工程ごとに進める手順（工程と台本と md の表） |
| `.claude/skills/mz-balance/SKILL.md` | データベースと釣り合い（模擬戦・経済）の手順 |
| `.claude/skills/mz-release/SKILL.md` | 文・素材・プラグイン・出す前の点検・ストアの下書きの手順 |

### 3.3 台本（`bin/`）

回し方は `node bin/<名前>.mjs …`。引数を付けずに回すと使い方を出す。どの台本も最後の行が `Result: PASS` か `Result: FAIL`。

| ファイル | すること | MZ へ書く | ほかに書く物 |
|---|---|---|---|
| `bin/mz-init.mjs` | 作業のフォルダ（`docs/`・`images/`・`design/`・`out/`・`backup/`）と工程ごとの md のひな形を作る。今ある md は書き替えない | 書かない | 作業のフォルダ |
| `bin/mz-docs.mjs` | 工程の md の状態（下書き・人が見た・決まり）の一覧・形の抜け・古くなった md | 書かない | 書かない |
| `bin/mz-view.mjs` | マップの一覧・字の格子・座標の目盛りの入った絵 | 書かない | `--png` の絵 |
| `bin/mz-story.mjs` | 物語の設計図（story.json）をイベント・System・アクターへ書き、点検する | **書く**（印 `kaede:story` のイベントなど） | 控え |
| `bin/mz-lint.mjs` | マップとイベントの点検（通行・届くか・場所移動・素材・一方通行など） | 書かない | 書かない |
| `bin/mz-flags.mjs` | 旗（スイッチなど）の詰みの点検 | 書かない | `--out` の flags.json |
| `bin/mz-diagram.mjs` | マップの遷移図・旗の CRUD 表・イベントのフローチャート | 書かない | `--out` の maps.md・flags.md・events/・diagram.json |
| `bin/mz-playtest.mjs` | MZ の本体をブラウザで動かして最後まで遊ぶ（速回し・セーブとロード・区切り・話しかけ回り。戦いは絵を出さずに決着まで回す。`--battle win` は必ず勝つ・`auto` は自動戦闘の考え・`attack` は攻撃だけ） | 書かない（セーブはブラウザの中だけ） | `--out` の画面・一覧・動画・result.json |
| `bin/mz-db.mjs` | データベースの設計図（db.json）を書く | **書く**（印 `kaede:db` の項目） | 控え・`--out` の表 |
| `bin/mz-playkit.mjs` | 設計図の無い作品も確かめる。点検・通し遊び・模擬戦を同時に回し、報告書を書く。見本の RPG も組める | 書かない（見本は新しいフォルダに作る） | `--out` の report.md・report.json・場面の絵 |
| `bin/mz-battle-sim.mjs` | MZ の本体の戦いを絵なしで何度も回す | 書かない | `--out` の battle-sim.json と csv |
| `bin/mz-economy.mjs` | 道筋の場所ごとの経験値・お金・レベル・財布 | 書かない | `--out` の economy.json |
| `bin/mz-text.mjs` | 文を全部抜き出して点検する。翻訳の表の雛形と点検 | 書かない | `--out` の表・`--to` の翻訳の表 |
| `bin/mz-assets.mjs` | 素材の出どころ・無いファイル・使っていない物・クレジットの下書き | 書かない | `--init` の帳面・`--out` の結果 |
| `bin/mz-plugins.mjs` | プラグインの順番・要る物・抜け。`--hooks` で差し込みの競合 | 書かない | `--md` の表 |
| `bin/mz-plugin.mjs` | プラグインを棚から入れる・更新・外す・設定・並び・戻す（書く前に差分を見せる） | **書く**（`js/plugins.js`・`js/plugins/`） | 控え（作業のフォルダの `backup/`） |
| `bin/mz-shelf.mjs` | 買ったプラグインの棚（zip・JS を足す・一覧） | 書かない | キットの `shelf/` |
| `bin/mz-boot.mjs` | MZ の本体をブラウザで起動して誤りを集め、タイトルと場面を撮る | 書かない | `--out` の絵と boot.json |
| `bin/mz-release.mjs` | 出す前の点検表（台本で見る物と人が見る物） | 書かない | `--md` の表 |
| `bin/mz-store.mjs` | ストアの文の下書きと画面の候補 | 書かない | 作業のフォルダの `out/` |
| `bin/mz-progress.mjs` | 進み具合を 1 枚の絵と JSON に | 書かない | 作業のフォルダの `out/` |
| `bin/mz-preflight.mjs` | 頼む前・MZ に書く前の確かめを 1 度に見る（Claude Code があるか・ログイン・作業のフォルダの信頼・MZ のエディタが閉じているか・回っている頼み）。`--for write` は MZ に書く前。 | 書かない | 無し |
| `bin/mz-find.mjs` | この PC の MZ のプロジェクトを探して新しい順に並べる（ドキュメント・デスクトップ・ドライブの頭から深さ 4 まで。`--list`）。`--pick` でフォルダを選ぶ窓を開く。人に場所を打たせない・貼らせないため | 書かない | 無し |
| `bin/mz-samplemap.mjs` | MZ に付いてくる見本のマップ（MZ の入れ物の `samplemaps/`）の一覧・絵の一覧（`--sheet`）と、名前を付けてプロジェクトへ足す（`--add`。メモ欄に印 `kaede:sample NNN`、見本のイベントは既定で外す。同じ名前で足し直すと同じ番号へ） | **書く**（`--add` のときマップと MapInfos） | 控え・`--sheet` の絵 |
| `bin/mz-guard.mjs` | Claude Code の見張り（`.claude/settings.json` の hook が、道具を使う前に呼ぶ）。キットを開いた最初から効き、設定は要らない。キットのフォルダの外を、編集の道具で直す・シェルのコマンドで触る（台本でない物）を止める。MZ のプロジェクトへ書けるのは台本だけになる。コマンドの字を見るだけなので、全部を止められるとは限らない | 書かない | 無し |
| `bin/fonts/misaki/misaki_gothic.png` | 絵に字を書くフォント（全角 8×8） | — | — |
| `bin/fonts/misaki/misaki_4x8.png` | 絵に字を書くフォント（半角 4×8） | — | — |
| `bin/fonts/misaki/LICENSE-misaki.txt` | 美咲フォントの出どころと使用許諾 | — | — |

### 3.4 説明書（`manual/`）

| ファイル | 何か |
|---|---|
| `manual/guide.md` | はじめての人向けの説明書（準備から、Claude Code に頼んで作り、MZ で遊ぶまで） |
| `manual/cli.md` | 命令（CLI）を自分で打って使う人向けの説明書（見本の RPG「森の灯り」を作る手順と、よく使う道具） |
| `manual/images/project-path.png` | 説明書の図（プロジェクトの場所を伝えて、道具が書き込むまで） |
| `manual/files.md` | この説明書 |
| `manual/story-format.md` | 物語の設計図（story.json）の書き方 |
| `manual/design-formats.md` | データベース（db.json）・釣り合い（balance.json）・用語集（glossary.json）・素材の帳面（assets-ledger.json）の書き方 |

### 3.5 見本（`samples/moonlight-herb/`）

「月あかりの薬草」（家・村・宿・店・世界地図・洞窟の 6 マップ、イベント 22、ボス戦 1）の設計図。**書き方を読むための見本。** 使っているマップ（`kaede:…`）はこのキットに入っていないので、そのままでは書き込めない。書き込んで試すのは「森の灯り」（`samples/forest-lamp/`）。

| ファイル | 何か | 読む台本 |
|---|---|---|
| `samples/forest-lamp/story.json` | 見本マップ 2 枚で作る、短い物語の設計図（イベント 7） | `mz-story`・`mz-playtest`・`mz-flags` |
| `samples/forest-lamp/playkit.json` | 同じ作品を、まとめて確かめる設定 | `mz-playkit` |
| `samples/forest-lamp/balance.json` | 同じ作品のボスの模擬戦 | `mz-battle-sim` |
| `samples/moonlight-herb/story.json` | 物語の設計図（イベント 22 と自動の遊びの手順 11） | `mz-story`・`mz-playtest`・`mz-flags` |
| `samples/moonlight-herb/db.json` | データベースの設計図の見本（スキル 2・アイテム 1・武器 1・敵 1・群れ 1） | `mz-db` |
| `samples/moonlight-herb/balance.json` | 模擬戦の決まり 3 つと道筋 3 段 | `mz-battle-sim`・`mz-economy` |
| `samples/moonlight-herb/glossary.json` | 用語集の見本（地名 3） | `mz-text`・`mz-release` |
| `samples/moonlight-herb/assets-ledger.json` | 素材の帳面の見本（型ごとの出どころ。MZ の素材の行は「人が確かめる」と書いてある） | `mz-assets`・`mz-release` |

## 4. 使うと増える物

| 物 | 作る物 | 置き場 |
|---|---|---|
| `node_modules/` | `npm install`（全部入りの形の配布物には初めから入っている） | このフォルダ |
| `bin/node/` | 全部入りの形の配布物に初めから入っている Node.js（`node.exe`）。 | このフォルダ |
| 作業のフォルダ（`docs/`・`images/`・`design/`・`out/`・`backup/`） | `mz-init` | 台本を回した所（ふつうはこのフォルダ）。`docs/` は作者の工程の md の置き場で、キットの説明書（`manual/`）とは分けてある |
| MZ の `data/` の控え | `mz-story`・`mz-db`・`mz-samplemap --add` | `backup/<日時>-<プロジェクトの名前>/`（MZ のプロジェクトの中には置かない） |
| 台本の結果 | 各台本の `--out` | `out/<日時>-<台本>/` を勧める |

MZ のプロジェクトの中に増える物は、`mz-samplemap --add` が足すマップ（`data/MapNNN.json`）と、`mz-plugin` で入れたプラグインだけ。

## 5. 入っていない物

- RPG ツクール MZ の本体・素材（`js/`・`img/`・`audio/`）。台本は作者のプロジェクトにある物を読むだけで、写さない
- Playwright とブラウザ（`npm install` と `npx playwright install chromium` で入る）

## 6. 中に入っているコードと使用許諾

- `bin/*.mjs` は、このキットの作者の TypeScript を 1 本ずつに固めた物。ほかの人のコードは acorn（MIT。`LICENSE-acorn.txt`）だけが入っている（Playwright は外にあり `npm install` で入る。Apache License 2.0）
- 美咲フォントは作者の Num Kadoma さんの使用許諾に従う（`bin/fonts/misaki/LICENSE-misaki.txt`）
- キットは MIT License（`LICENSE`）。美咲フォントと、`npm install` で入る物は、それぞれの使用許諾に従う
- 「RPG ツクール」の名前の使い方は、配る人が確かめる
