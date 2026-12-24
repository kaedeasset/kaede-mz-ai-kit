# 命令（CLI）で使う人向けの説明書（kaede-mz-ai-kit）

道具の命令を、自分でターミナルに打って使う方法です。Claude Codeがなくても使えます。

**Claude Codeに頼んで作る人は、この説明書を読まなくて大丈夫です。** [はじめての人向けの説明書](guide.md)を見てください。

2026年12月に書いた時点の方法で、無保証です。始める前に、プロジェクトをフォルダーごとコピーしてください。

## 見本のRPG「森の灯り」を作る

[はじめての人向けの説明書](guide.md)の準備2・3・4・6を済ませてから始めます。命令は、**準備3で開いたターミナル**に打ちます。Claude Codeの中ではありません。

先に、MZで新しいプロジェクトを作り、**MZを閉じます。** 開いたままだと、MZで保存したときに書き込みが消えるからです。

下の`C:/MyRPG`は、あなたのプロジェクトの場所に変えてください。

### 1. マップを足す

MZに付いてくる見本マップから、村と森を選びます。

```sh
node bin/mz-samplemap.mjs C:/MyRPG --add 11 --name はじまりの村
node bin/mz-samplemap.mjs C:/MyRPG --add 23 --name 迷いの森
```

「2 番『はじまりの村』」のように、マップの番号が出ます。

### 2. 物語を書き込む

```sh
node bin/mz-story.mjs C:/MyRPG samples/forest-lamp/story.json
```

人・会話・宝箱・ボスなど、7つのイベントが入ります。歩いて行けない場所に置いていないかも、ここで調べます。

### 3. 自動で遊ばせる

```sh
node bin/mz-playtest.mjs C:/MyRPG samples/forest-lamp/story.json --out out/playtest
```

村長と話し、森でボスを倒し、村へもどるまでを道具が遊びます。`out/playtest/sheet.png`に、場面の絵が並びます。

### 4. まとめて確かめる

```sh
node bin/mz-playkit.mjs all C:/MyRPG samples/forest-lamp/playkit.json --out out/all
```

歩いて通れるか、戦って勝てるかを調べ、`out/all/report.md`に書きます。

**どの道具も、最後の行が`Result: PASS`なら合格です。** `FAIL`なら、その上の行に理由が出ます。

### 5. MZで遊ぶ

MZでプロジェクトを開き、テストプレイしてください。迷うか、楽しいかは、あなたが遊ばないと分かりません。

## あなたの話に変える

`samples/forest-lamp/story.json`をコピーして、中を書き換えます。たとえば、村の子はこの1行です。

```json
{ "map": "はじまりの村", "x": 14, "y": 25, "name": "村の子", "kind": "npc", "image": { "sheet": "People2", "index": 0 }, "say": "村長さんは、北の広場だよ。", "speaker": "村の子" }
```

`say`を変えて、手順2をもう一度実行すると、会話が変わります。

置く場所の`x`と`y`は、目盛りの入ったマップの絵で決めます。赤いマスは通れません。

```sh
node bin/mz-view.mjs C:/MyRPG はじまりの村 --png village.png
```

設計図の書き方は[story-format.md](story-format.md)にあります。

## くわしい使い方（長編を作る）

MZ のエディタを**閉じてから**書く。開いたまま書くと、MZ の保存で消える（台本は MZ が動いていると止まる）。

```sh
# 0. 作業のフォルダ（docs・images・design・out・backup と、工程ごとの md のひな形）を作る。このフォルダで回す
node bin/mz-init.mjs . --mz <MZ のプロジェクト>

# 1. MZ に付いてくる見本のマップの絵を見て、使う物を足す
node bin/mz-samplemap.mjs <MZ のプロジェクト> --list --sheet out/samplemap
node bin/mz-samplemap.mjs <MZ のプロジェクト> --add <番号> --name <マップの名前>

# 2. マップを見て座標を決める（赤いマスは通れない）
node bin/mz-view.mjs <MZ のプロジェクト>
node bin/mz-view.mjs <MZ のプロジェクト> <マップの名前> --png village.png

# 3. 物語の設計図を書き込み、点検する
node bin/mz-story.mjs <MZ のプロジェクト> design/story.json

# 4. MZ の本体で最後まで自動で遊ぶ
node bin/mz-playtest.mjs <MZ のプロジェクト> design/story.json --out out/playtest

# 5. 工程の md の状態と、古くなった md・プロジェクトの中に控えが無いかを見る
node bin/mz-docs.mjs . --mz <MZ のプロジェクト>
```

長編では、ほかに `mz-flags`（旗の詰み）・`mz-db`（データベース）・`mz-battle-sim` と `mz-economy`（釣り合い）・`mz-text`（文と翻訳）・`mz-assets`（素材の帳面）・`mz-plugins`・`mz-plugin`（入れる・設定・戻す）・`mz-shelf`（買ったプラグインの棚）・`mz-boot`（起動の確かめ）・`mz-release`（出す前の点検表）・`mz-store`・`mz-progress` を使う。使い方は `CLAUDE.md` の表と[design-formats.md](design-formats.md)。

どの台本も、最後の行が `Result: PASS` か `Result: FAIL`。

## うまくいかないとき

- **「MZ が動いている」と止まる:** MZを閉じて、もう一度実行する
- **マップが見つからない:** `--name`で付けた名前と、設計図の`map`が同じかを見る
- **手順4だけFAILになる:** `playkit.json`はマップを番号で指しています。見本は2番と3番です。手順1で出た番号に合わせて直す
- **ボスに勝てない:** `mz-battle-sim`で勝率を調べ、敵か仲間のレベルを変える

## よく使う道具

- **作る:** `mz-samplemap`（マップを足す）・`mz-story`（物語）・`mz-db`（職業・技・敵）
- **確かめる:** `mz-lint`（置き場所の点検）・`mz-flags`（話の詰み）・`mz-playtest`（最後まで遊ぶ）・`mz-battle-sim`（勝率）
- **プラグイン:** `mz-plugins`（ぶつかりを探す）・`mz-plugin`（入れる・外す・もどす）
- **出す:** `mz-assets`（素材の出どころ）・`mz-release`（出す前の点検表）

全部の道具と、それぞれが何を書き換えるかは[files.md](files.md)にあります。引数を付けずに実行すると、使い方が出ます。
