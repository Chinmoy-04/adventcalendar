---
day: 1
id: day-01
status: draft
title: "[[Optional title]]"
game:
  # Find your way to me — 1 to 4 objects stand in the maze's gates; you can't avoid them.
  # Objects: cat, snowman, laundry, puppy, reindeer, mistletoe, cake, gift.
  # effect: shuffle (the rest of the maze rearranges), flip (it mirrors), fog (the lights go out).
  # Leave out `line` and `effect` for the built-in ones. Hidden traps in dead ends have funny lines.
  # size: small, medium, large or xl. traps: 0–4 per section.
  # The end is a walled chamber: every door looks blocked, one gives way (finale: false to leave it out;
  # finaleBlockers: 2–4 doors). style: classic makes a big traditional maze instead, with no gates.
  # Optional pictures (in media/): start is the piece you move (a round photo), end is the goal
  # (shown whole, so a drawing or a cut-out PNG works):
  #   start: { file: "her.jpg", alt: "..." }   end: { file: "me.jpg", alt: "..." }
  type: maze
  title: "Find your way to me"
  size: medium
  traps: 2
  gates:
    - object: cat
    - object: mistletoe
      line: "[[Optional funny line]]"
    - object: snowman
      effect: flip
  ending: "[[What you say when they reach you]]"
---
[[The message shown after the game.]]
