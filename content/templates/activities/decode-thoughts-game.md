---
day: 1
id: day-01
status: draft
title: "[[Optional title]]"
game:
  # Decode my thoughts — a sentence, one thought at a time (3 to 14).
  # A thought is a plain word (shown), `scramble: true` (3–10 letters, tapped back into order),
  # or `picture:` 1–3 pictures that sound like the word (picture sums: [bee, leaf] = "believe").
  # Pictures: eye, ewe, bee, tea, sea, pear, knot, deer, heart, leaf, can, log, moon, ring, sun, rose,
  # or your own image in media/: picture: [eye, { file: "[[lamb.jpg]]", alt: "[[A lamb]]" }]
  # `also` lists other accepted answers; `wrong` is a funny line for a wrong decode. Wrong decodes get a funny line.
  # `after` adds a comma or a dot after a word. The last word is shown biggest at the end.
  type: decode-thoughts
  title: "Decode my thoughts"
  thoughts:
    - word: "I"
      picture: [eye]
    - word: "[[word]]"
      scramble: true
    - word: "you"
      picture: [ewe]
      also: ["u"]
    - word: "[[plain word]]"
  reveal: "[[What you say once it's decoded]]"
---
[[The message shown after the game.]]
