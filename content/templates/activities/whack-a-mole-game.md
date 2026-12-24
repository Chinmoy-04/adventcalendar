---
day: 1
id: day-01
status: draft
title: "[[Optional title]]"
game:
  # Whack-a-mole — 3 to 9 photos. Bop every photo once a round; each round is faster.
  # Each photo's message is optional: without one, a bop just shows its points.
  # Letting a photo escape or bopping a lump of coal costs a heart. Streaks multiply the points.
  # speed: gentle, normal or lively. rounds: 1 to 5. decoys: true or false.
  # Optional: your own picture instead of the coal, with its own lines when bopped:
  # decoy:
  #   file: "[[decoy.jpg]]"
  #   alt: "[[What the decoy shows]]"
  #   lines: ["[[Funny line when bopped]]"]
  type: whack-a-mole
  title: "Bop the faces"
  speed: gentle
  rounds: 3
  decoys: true
  lives: 5
  photos:
    - file: "[[photo-1.jpg]]"
      alt: "[[What the photo shows]]"
      message: "[[Message when bopped]]"
    - file: "[[photo-2.jpg]]"
      alt: "[[What the photo shows]]"
      message: "[[Message when bopped]]"
    - file: "[[photo-3.jpg]]"
      alt: "[[What the photo shows]]"
      message: "[[Message when bopped]]"
---
[[The message shown after the game.]]
