# 物語の設計図（story.json）の書き方

`bin/mz-story.mjs` が読んで、RPG ツクール MZ のイベント・System・Actors に書き込む JSON の形を説明する。
人が書いても、Claude Code に書かせてもよい。見本は `samples/moonlight-herb/story.json`。

## 1. 全体

```json
{
  "title": "ゲームの題",
  "start": { "map": "kaede:inside_house", "x": 4, "y": 6, "dir": "up" },
  "party": [1, 2],
  "actors": { "1": { "level": 3 } },
  "maps": { "kaede:world": { "bgm": "Field1", "encounters": [{ "troop": 1 }] } },
  "events": [],
  "playtest": []
}
```

| 欄 | 意味 |
|---|---|
| `title` | タイトル画面とウィンドウの題（System の gameTitle） |
| `start` | 始まる場所。`dir` は `down`・`left`・`right`・`up` |
| `party` | 最初の仲間。データベースのアクターの番号 |
| `actors` | アクターの直し。`level`（初めのレベル）・`name` |
| `maps` | マップごとの設定（§3） |
| `events` | イベントの並び（§4） |
| `playtest` | 自動で遊ぶ手順（§6）。`bin/mz-playtest.mjs` が使う |

## 2. マップの指し方

`map` には 2 つの書き方がある。

| 書き方 | 例 | 引き方 |
|---|---|---|
| 番号 | `14` | MZ のマップ番号（Map014） |
| 名前 | `"見本の村"` | マップの一覧の名前と同じ物。番号が変わっても指し先が変わらないので、これを勧める |

座標は、`bin/mz-view.mjs <プロジェクト> <マップ> --png <絵>` で描いた絵の目盛りで決める。

## 3. マップの設定（maps）

| 欄 | 意味 |
|---|---|
| `bgm` | 入ったときの BGM（audio/bgm の名前）。`null` で止める |
| `displayName` | 入ったときに出るマップの名前。`""` で出さない |
| `encounters` | 出る敵の群れ。`{ "troop": 番号, "weight": 重み }` |
| `encounterStep` | 敵が出るまでの歩数のめやす |
| `battleback` | 戦闘の背景 `[img/battlebacks1 の名前, img/battlebacks2 の名前]` |

## 4. イベント（events）

どれも `map`・`x`・`y`・`name` を持つ。`name` は playtest と点検の表示で使うので、1 つのマップの中で重ねない。
`kind` で、よくある形を短く書ける。

| kind | 書く欄 | できる物 |
|---|---|---|
| `npc` | `image`・`say`・`speaker`・`walk`（`fixed` / `random`）・`pages`（後ろに足すページ） | 話しかけると話す人 |
| `door` | `to`（行き先）・`by`（`touch` / `action`）・`image`・`se` | 踏むと場所を移す入口・出口 |
| `chest` | `gain`（§5.3） | 開けると物が手に入り、開いた絵のまま残る宝箱 |
| `inn` | `image`・`price`・`speaker` | 泊まると全快する宿（お金が足りなければ断る） |
| `shop` | `image`・`goods`（`{ "item": 7 }` の並び）・`say` | 店 |
| `once` | `do` | マップに入ったとき 1 度だけ自動で動く場面 |
| なし | `pages` | ページを全部自分で書く |

`image` は `{ "sheet": "People1", "index": 0, "dir": "down" }`。`sheet` は img/characters の名前、`index` は 8 人並びの何人目（左上から 0〜3、下の段 4〜7）。

### 4.1 ページ（pages）

```json
{ "when": { "switch": "boss" }, "image": { "sheet": "!Crystal" }, "trigger": "action", "priority": "same", "do": [] }
```

| 欄 | 意味 |
|---|---|
| `when` | 出る条件。`switch`・`switch2`（ON のとき）・`selfSwitch`（`A`〜`D`）・`item`・`actor` |
| `image` | 絵。`null` で見えない |
| `trigger` | `action`（話しかける）・`touch`（触れる）・`auto`（自動）・`parallel`（並列） |
| `priority` | `below`（下・通れる）・`same`（ぶつかる）・`above`（上）。絵があれば既定は `same` |
| `walk`・`dirFix`・`through` | 動き方・向き固定・すり抜け |
| `do` | 命令の並び（§5） |

MZ と同じく、**後ろのページほど強い**。条件の合う一番後ろのページが出る。

## 5. 命令（do）

### 5.1 文と選択

| 命令 | 例 |
|---|---|
| 文 | `{ "say": "1 行目\n2 行目", "name": "長老" }`。並びにすると窓を分ける。4 行を超えると窓を分ける |
| 選択肢 | `{ "choice": ["はい", "いいえ"], "cancel": 1, "then": [[…], […]] }` |
| 条件 | `{ "if": { "switch": "boss" }, "then": […], "else": […] }`。`if` は `switch`・`selfSwitch`（`off` で OFF のとき）・`gold`（以上）・`item`（持っている） |
| メモ | `{ "note": "ここは後で直す" }`（注釈。動きはない） |

1 行は顔なしで 26 字、顔ありで 20 字まで（超えると点検が注意を出す）。

### 5.2 スイッチ

| 命令 | 例 |
|---|---|
| スイッチ | `{ "switch": "boss" }`（ON）・`{ "switch": "boss", "on": false }` |
| セルフスイッチ | `{ "selfSwitch": "A" }` |

スイッチは名前で書く。1 番から順に割り当て、System の名前の欄に `story:<名前>` と書く。

### 5.3 物とお金・仲間

| 命令 | 例 |
|---|---|
| 増やす | `{ "gain": { "item": 7, "count": 3 } }`・`{ "gain": { "weapon": 2 } }`・`{ "gain": { "armor": 3 } }`・`{ "gain": { "gold": 200 } }` |
| 減らす | `{ "take": { "gold": 10 } }`（形は gain と同じ） |
| 仲間 | `{ "join": 3 }`・`{ "leave": 3 }` |
| 全快 | `{ "recover": true }` |
| 店 | `{ "shop": [{ "item": 7 }, { "weapon": 2, "price": 500 }] }` |

### 5.4 場所と戦闘

| 命令 | 例 |
|---|---|
| 場所移動 | `{ "transfer": { "map": "kaede:world", "x": 30, "y": 14, "dir": "down" } }` |
| 戦闘 | `{ "battle": { "troop": 5, "escape": false }, "win": […], "lose": […] }`。`lose` を書くと負けても続く（書かなければゲームオーバー） |
| 歩かせる | `{ "move": ["up", "up"], "who": "player" }`（`who` は `player` か `this`） |

### 5.5 演出

`{ "se": "Item3" }`・`{ "me": "Inn1" }`・`{ "bgm": "Battle1" }`・`{ "bgm": null }`・`{ "wait": 60 }`・`{ "fadeout": true }`・`{ "fadein": true }`・
`{ "flash": [255, 255, 200, 160], "frames": 40 }`・`{ "shake": 5, "frames": 30 }`・`{ "erase": true }`・`{ "gameover": true }`・`{ "title": true }`

## 6. 自動で遊ぶ手順（playtest）

| 手順 | 意味 |
|---|---|
| `{ "talk": "名前" }` | 今のマップの、その名前のイベントの隣まで歩いて話しかける。何も始まらなければ失敗 |
| `{ "touch": "名前" }` | そのイベントの上まで歩く（入口・出口）。別のマップへ移ったら次へ |
| `{ "expect": "title" }` | 今の場面を見る（`title`・`gameover`・`Scene_Map` など） |

会話・選択肢・戦闘は決定キーで進める（選択肢は 1 番目、戦闘は「戦う → 攻撃」）。負けたら失敗になる。
