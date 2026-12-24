---
paths:
  - "projects/**/design/*.json"
---

# 設計図を書くとき

- 書き方は `manual/story-format.md`（物語）と `manual/design-formats.md`（データベースなど）。無い項目を作らない
- 台詞は 1 行 26 字まで
- 座標は、`node bin/mz-view.mjs <MZ> <マップ> --png <絵>` の絵を見て決める。勘で書かない
- 直したら `node bin/mz-story.mjs <MZ> <設計図> --dry` で確かめてから書き込む
