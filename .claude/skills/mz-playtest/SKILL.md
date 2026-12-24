---
name: mz-playtest
description: Use when the user asks to check that an RPG Maker MZ game made with this kit can be played to the end, or to record its screens and video. Triggers on "通しで遊んで", "最後まで遊べるか見て", "テストプレイして", "動画を撮って", "mz-playtest", "/mz-playtest".
---

# MZ のゲームを最後まで自動で遊ぶ

`bin/mz-playtest.mjs` が MZ のプロジェクトをその場の http で出し、ブラウザ（Playwright の Chromium）で MZ の本体を動かす。
タイトルからニューゲームで始め、story.json の `playtest` の手順どおりに歩いて話し、戦う。

## 手順

1. 初めてのときだけ、ブラウザを入れる: `npx playwright install chromium`
2. 遊ぶ

   ```sh
   node bin/mz-playtest.mjs <MZ のプロジェクト> <story.json> --out <結果の所>
   ```

   `--speed 4` で 1 こまに MZ の更新を 4 回回す（短編で 3 分ほど。付けないと 8〜10 分）。10 分の待ちを超えたら、裏で流して出力の最後の行を待つ

   | 付ける物 | すること |
   |---|---|
   | `--save-test` | 半分を過ぎた所で MZ のセーブ（枠 1）とロードをして、場所・お金・旗・持ち物が同じかを見る |
   | `--explore` | 通った地図の、旗を変えない人（会話だけのページ）に全部話しかける |
   | `--checkpoints` | 手順ごとのセーブの中身を `<結果の所>/checkpoints/NN.json` に書く |
   | `--resume <NN.json> --from <n>` | そのセーブから、n 番目の手順だけを遊ぶ（長編で章ごとに区切る） |
3. 出力を読む
   - 手順ごとに `OK` か `NG`。`戦い <群れ>: 勝ち（HP）` は戦いごとの結果
   - `NG … 歩ける道が無い` は、壁か人にふさがれている。`mz-view` で座標を見直す
   - `NG … 話しかけても何も始まらない` は、そのページの条件（スイッチ）がまだ合っていない。手順の順番か、スイッチを入れる所を見直す
   - 戦いで負けると `Scene_Gameover になった`。仲間のレベル（story.json の `actors`）か敵の群れを直す
   - 最後の行が `Result: PASS n/n`
4. `<結果の所>/sheet.png`（手順ごとの画面の一覧）を読んで、人の絵・向き・宝箱の絵・文の窓がおかしくないかを見る。動画は `play.mp4`（ffmpeg が無ければ `play.webm`）
5. 人に結果と sheet.png の道を伝える

## 知っておくこと

- 戦いは絵と待ちを飛ばし、MZ の決まりだけで決着まで回す（1 回 1〜7 秒）。`--battle-screen` で画面で回す
- 最後まで進めるか（道・旗・イベント）を見るときは `--battle win`（必ず勝つ。経験値とお金は MZ の勝ちの処理のまま）。勝てるか（強さ）は `mz-battle-sim` で見る。2 つを 1 回の通しの遊びで見ない（負けるたびに 10 分の通しをやり直すことになる）
- `--battle auto`（既定）は MZ の自動戦闘の考えで技と回復も使う。`--battle attack` は攻撃だけ

- 自動の遊び手は、選択肢は 1 番目、戦闘は「戦う → 攻撃 → 1 体目」しか選ばない。回復は宿だけ。人より弱いので、これで勝てれば人も勝てる
- 手順の `talk` は、話しかけてイベントが始まらなければ失敗にする（条件の合っていない人に話しかけても通らない）
