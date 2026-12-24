---
name: mz-short-rpg
description: Use when the user asks to make, extend or fix a short RPG in an RPG Maker MZ project with this kit — writing story.json (events, NPCs, doors, chests, inn, shop, battles, switches), writing it into the project and checking it. Triggers on "短編RPGを作って", "MZでRPGを作って", "イベントを置いて", "物語を足して", "story.json", "/mz-short-rpg".
---

# MZ の短編 RPG を作る

物語の設計図（story.json）を書き、`bin/mz-story.mjs` で MZ のプロジェクトへ書き込み、`bin/mz-playtest.mjs` で最後まで遊べるかを確かめる。
決まりは `CLAUDE.md` の「守ること」、設計図の形は `manual/story-format.md`。

## 手順

1. **MZ のプロジェクトを決める。** 人に道を聞く。`node bin/mz-view.mjs <プロジェクト>` でマップの一覧を出す。マップが足りなければ `node bin/mz-samplemap.mjs <プロジェクト> --list --sheet <所>` で見本の絵を見て、`--add` で足す
2. **話の骨を決める。** 始まり・目的・行く場所・ボス・終わりを 5〜8 行で書いて、人に見せる。人が「任せる」と言ったら、そのまま進める
3. **座標を決める。** 使うマップごとに `node bin/mz-view.mjs <プロジェクト> <マップ> --png <作業の所>/<マップ>.png` で絵を作って読む。
   入口（家の戸口・町の出口・洞窟の口）と、人を置く床のマスを目盛りで読む。赤みのあるマスは通れない
4. **データベースを読む。** `data/Actors.json`・`Items.json`・`Weapons.json`・`Armors.json`・`Troops.json` の番号と名前。人の絵は `img/characters` の絵を読んで、役に合う人（老人・女性など）の `index` を選ぶ
5. **story.json を書く。** 行き来は必ず往復で置く（入口と出口の door を対にする）。行き先は戸口の 1 歩手前の床。1 行は 26 字まで。最後に `playtest` の手順を、始まりから終わりまで書く
6. **書き込んで点検する。**

   ```sh
   node bin/mz-story.mjs <プロジェクト> <story.json> --dry
   node bin/mz-story.mjs <プロジェクト> <story.json>
   ```

   `Result: PASS` になるまで直す。L-TRANSFER は行き先が壁、L-REACH は届かない（座標か door の対が違う）、L-FILE は絵や音の名前違い
7. **遊ぶ。** スキル mz-playtest をする。`Result: PASS n/n` まで直す。戦いで負けるなら `actors` のレベルか敵の群れを直す
8. **報告する。** 置いたイベントの数・手順の結果・`sheet.png` の道・人に MZ のエディタで見てほしい所。MZ のエディタで開く前に、台本で書いた後なら MZ を開き直すよう書く

## してはいけないこと

- MZ のエディタが開いたまま書く（台本が止めたら、人に閉じてもらう）
- `data/*.json` を手で直す・`js/` を書き換える
- 点検や playtest が FAIL のまま「できた」と言う
