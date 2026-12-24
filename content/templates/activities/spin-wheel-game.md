---
day: 1
id: day-01
status: draft
title: "[[Optional title]]"
game:
  # Spin the wheel — rigged. Slices land in the order listed, one per spin,
  # and each slice is removed once it lands. Make the first few funny and the last one romantic.
  # 1 to 10 slices (at least 3 together with the decoys); labels up to 24 characters.
  # suspense: true makes each spin nearly stop on the slice before the winner, then just creep onto it.
  # Optional decoys (up to 6) fill the wheel so it looks random, but never win. Delete the decoys list if you don't want any.
  type: spin-wheel
  title: "Spin the wheel"
  slices:
    - label: "[[Short label]]"
      result: "[[Funny result]]"
    - label: "[[Short label]]"
      result: "[[Funny result]]"
    - label: "[[Short label]]"
      result: "[[Another funny result]]"
    - label: "[[Short label]]"
      result: "[[The romantic last result]]"
  decoys:
    - "[[Decoy label, e.g. A pony]]"
    - "[[Decoy label, e.g. Nothing]]"
    - "[[Decoy label, e.g. A yacht]]"
---
[[The message shown after the game.]]
