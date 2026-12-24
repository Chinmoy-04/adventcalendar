# Games and media guide

This guide explains how to put games, photos and audio on your calendar days, how to change them, and how to get them live.

You never edit the app's code for any of this. Everything is done in two places:

- **the day files**, `content/private/days/01.md` to `24.md`, which say what each day shows,
- **the media folder**, `content/private/media/`, which holds your photos and audio.

It assumes you've finished the setup guide (`docs/SETUP-GUIDE.md`) up to Step 6, so `content/private/` exists and publishing works.

---

## Part 1. How a day file is built

Every day file has two parts:

```md
---
day: 6
id: day-06
status: ready
title: "A little game"
media:
  ...photo or audio settings go here...
game:
  ...game settings go here...
---
The message goes here, below the second --- line.

It shows after the game is finished or skipped.
```

| Part | What it is |
|---|---|
| Between the two `---` lines | The **settings** (called "front matter"). This is where `media:` and `game:` go. |
| Below the second `---` | The **message**, written as normal paragraphs. |

The settings you'll always have:

| Setting | Meaning |
|---|---|
| `day` | The file's number: `06.md` has `day: 6`. |
| `id` | `day-06` for `06.md`. **Never change it after publishing**: your partner's progress is linked to it. |
| `status` | `draft` while you're working on it. `ready` when it may be shown. Only `ready` days are uploaded. |
| `title` | Optional heading for the day. Delete the line for no title. |
| `media` | Optional photo and/or audio shown with the message (Part 3). |
| `game` | Optional game played before the message (Part 4). |

A day can have:

- **just a message** (no `media:` and no `game:`),
- **a message with a photo and/or audio** (`media:`),
- **a game, then the message** (`game:`),
- **a game, then the message with a photo and/or audio** (both).

Only **one** game per day.

---

## Part 2. Writing the settings without mistakes

The settings use a format called YAML. It's strict about a few things.

### Indentation

Each level is indented with **2 spaces**. Never use the Tab key.

```yaml
game:                 # no spaces
  type: trivia        # 2 spaces
  questions:          # 2 spaces
    - question: "…"   # 4 spaces
      options: […]    # 6 spaces (lined up with "question")
```

If the lines don't line up exactly, validation reports an error.

### Quote marks

Put text inside double quotes `"…"` when it contains any of these: `:` `#` `[` `]` `{` `}` `,` or starts with a special character. To be safe, quote all text.

```yaml
title: "Day 6: a surprise"        # quotes needed because of the ":"
hint: "It's sweet."               # apostrophes are fine inside double quotes
```

If your text itself contains a double quote, use single quotes around it instead: `'She said "yes"'`.

### Optional settings in templates

In the templates, lines that start with `#` are **switched off**. To use one, delete the `#` and the space after it, and make sure the line is indented like its neighbours.

```yaml
  # seconds: 60      ← off
  seconds: 60        ← on
```

Anything after a `#` on a line is a comment and is ignored.

### Placeholders

Templates contain `[[...]]` placeholders. Replace **every one**, or delete the line if it's optional. A `ready` day that still contains `[[` can't be published.

---

## Part 3. Adding photos and audio

### Step 1: put the file in the media folder

Copy your file into `content/private/media/`. You can make sub-folders to stay organised, for example `content/private/media/day-06/beach.jpg`.

**File names:**

- Use only letters, numbers, dots `.`, dashes `-`, underscores `_` and `/` for folders.
- **No spaces.** Rename `Beach Day 1.jpg` to `beach-day-1.jpg`.
- The name must start with a letter or number.
- Write the name in the day file exactly as it is, including capital letters.

**File types:**

| Kind | Allowed endings |
|---|---|
| Photos | `.jpg`, `.jpeg`, `.png`, `.webp`, `.avif` |
| Audio | `.mp3`, `.m4a`, `.ogg` |

iPhone photos are often `.heic`, and voice memos are often `.m4a`. `.heic` doesn't work: export or convert the photo to `.jpg` first. `.m4a` voice memos work as they are.

**File sizes:**

- Photos: about 2000 pixels on the longest side is plenty. Big phone photos (5–10 MB) work but load slowly on a phone; shrink them if you can.
- Audio: a few minutes of `.mp3` or `.m4a` is usually 2–10 MB, which is fine. Supabase's free plan refuses single files over 50 MB.

### Step 2: refer to the file in the day file

Write the path **from inside the media folder**, without `content/private/media/` in front:

| File on your computer | What you write |
|---|---|
| `content/private/media/beach.jpg` | `file: "beach.jpg"` |
| `content/private/media/day-06/beach.jpg` | `file: "day-06/beach.jpg"` |

### A photo with the message

```yaml
media:
  photo:
    file: "beach.jpg"
    alt: "Us on the beach at sunset"
    caption: "Goa, last March"
```

| Setting | Required? | Meaning |
|---|---|---|
| `file` | yes | The file name, as above. |
| `alt` | yes | A short description of the photo, read aloud by screen readers. |
| `caption` | no | A line shown under the photo. Delete it for no caption. |

### Audio with the message

```yaml
media:
  audio:
    file: "voice-note.m4a"
    label: "A little voice note from me"
```

| Setting | Required? | Meaning |
|---|---|---|
| `file` | yes | The file name. |
| `label` | yes | Shown next to the play button. |

Audio only plays when your partner presses play. The calendar's background music keeps going, so a quiet voice note may be hard to hear; for a song or voice note that should take centre stage, use the **cassette** game instead (Part 4), which fades the music out while it plays.

### A photo and audio together

```yaml
media:
  photo:
    file: "beach.jpg"
    alt: "Us on the beach at sunset"
  audio:
    file: "voice-note.m4a"
    label: "A little voice note from me"
```

### Where the media shows

`media:` is always shown **with the message**, under the text. If the day also has a game, your partner sees the game first, then the message with the photo and audio.

Some games have their **own** photo or audio inside the `game:` block (memory, photo memory, picture, jigsaw, cassette, newspaper, whack-a-mole, decode my thoughts, flip book). That media is part of the game itself. See each game in Part 4.

### Changing or removing media

- **Replace a photo:** save the new file with the **same name** over the old one, then publish again. The new version is uploaded.
- **Use a different file:** change the `file:` name in the day file, then publish.
- **Remove a photo or audio:** delete its lines from `media:` (or the whole `media:` block), then publish.

Old files stay in storage after you stop using them, but your partner can't see them: only files a day refers to are shown.

---

## Part 4. The games

### Adding a game to a day

**The easy way: start from a template.**

1. Pick a game from the list below.
2. Copy its template over the day's file:

   Windows:
   ```
   Copy-Item content/templates/activities/trivia.md content/private/days/06.md
   ```
   Mac:
   ```
   cp content/templates/activities/trivia.md content/private/days/06.md
   ```

3. In `content/private/days/06.md`, set `day: 6` and `id: day-06`. (The templates all say day 1, 2 or 24.)
4. Fill in the settings and replace every `[[...]]`.
5. Write the message under the second `---`.
6. Add any photos or audio to `content/private/media/`.
7. Set `status: ready`, then check and publish (Part 6).

**The other way: add a `game:` block yourself.** Copy just the `game:` part from a template or from the examples below into the day's settings, above the second `---`.

### Settings every game can have

| Setting | Meaning |
|---|---|
| `type` | **Required.** Which game it is: `memory`, `trivia`, `word`, `hidden`, `picture`, `tree`, `letter`, `cassette`, `jigsaw`, `photo-memory`, `loves-me`, `love-calculator`, `spin-wheel`, `love-quiz`, `newspaper`, `escape-room`, `tarot`, `bouquet`, `crossword`, `fortune-cookies`, `whack-a-mole`, `password-vault`, `guess-word`, `word-search`, `decode-thoughts`, `wish-stars`, `constellations`, `maze`, `flip-book` or `find-it`. |
| `title` | Optional heading for the game, e.g. `"How well do you know us?"`. |
| `intro` | Optional instructions shown above the game. Leave it out for the default wording. |

### All the games at a glance

| Game | `type:` | Template | Your own files |
|---|---|---|---|
| Memory matching | `memory` | `memory.md` | Up to 4 photos (or built-in pictures) |
| Trivia | `trivia` | `trivia.md` | None |
| Word puzzle | `word` | `word.md` | None |
| Hidden objects | `hidden` | `hidden.md` | None |
| Picture puzzle | `picture` | `picture.md` | 1 photo (optional) |
| Decorate the tree | `tree` | `tree.md` | None |
| Letter | `letter` | `letter-game.md` | None |
| Cassette | `cassette` | `cassette-game.md` | 1 audio file |
| Jigsaw | `jigsaw` | `jigsaw-game.md` | 1 photo |
| Photo memory | `photo-memory` | `photo-memory-game.md` | 4 to 8 photos |
| Loves me / loves me not | `loves-me` | `loves-me-game.md` | None |
| Love calculator | `love-calculator` | `love-calculator-game.md` | None |
| Spin the wheel | `spin-wheel` | `spin-wheel-game.md` | None |
| Love quiz | `love-quiz` | `love-quiz-game.md` | None |
| Newspaper | `newspaper` | `newspaper-game.md` | 1 photo (optional) |
| Escape room | `escape-room` | `escape-room-game.md` | None |
| Tarot | `tarot` | `tarot-game.md` | None |
| Bouquet | `bouquet` | `bouquet-game.md` | None |
| Crossword | `crossword` | `crossword-game.md` | None |
| Fortune cookies | `fortune-cookies` | `fortune-cookies-game.md` | None |
| Whack-a-mole | `whack-a-mole` | `whack-a-mole-game.md` | 3 to 9 photos |
| Password vault | `password-vault` | `password-vault-game.md` | None |
| Guess my word | `guess-word` | `guess-word-game.md` | None |
| Word search | `word-search` | `word-search-game.md` | None |
| Decode my thoughts | `decode-thoughts` | `decode-thoughts-game.md` | None |
| Make a wish | `wish-stars` | `wish-stars-game.md` | None |
| Connect our stars | `constellations` | `constellations-game.md` | None |
| Find your way to me | `maze` | `maze-game.md` | None |
| Flip book | `flip-book` | `flip-book-game.md` | 2 to 16 photos |
| Find it (bedroom or Christmas room) | `find-it` | `find-it-game.md` | None |

**Built-in pictures** (no files needed), for memory and picture puzzle:
`heart-ornament`, `candle`, `gift`, `snowflake`, `dove`, `heart-tree`, `bell`, `mistletoe`, `winter-village`.

**Built-in drawings** (no files needed), for letter and cassette: `cow`, `sweater`, `capybara`. They're drawn by the app itself, so there's no image file. You can't swap them for your own picture; to show your own photo, add it under `media:` so it appears with the message.

---

### Memory matching (`memory`)

Your partner turns over cards to find matching pairs. There are **exactly 4 cards**, and each one appears twice on the board (8 cards in total). There's no move limit.

Each card is either your photo or a built-in picture:

```yaml
game:
  type: memory
  title: "Our little memories"
  cards:
    - file: "memory-paris.jpg"
      alt: "The two of us in Paris"
    - file: "memory-dog.jpg"
      alt: "Our dog in the snow"
    - illustration: heart-ornament
    - illustration: candle
```

| Setting | Rules |
|---|---|
| `cards` | Exactly 4. |
| A photo card | `file` and `alt`, both required. |
| A built-in card | `illustration:` with one of the built-in picture names. |

Tip: square-ish photos look best, because cards are square.

---

### Trivia (`trivia`)

Three multiple-choice questions. Wrong answers fade out and your partner can try again.

```yaml
game:
  type: trivia
  title: "How well do you know us?"
  questions:
    - question: "Where did we first meet?"
      options: ["At a café", "At university", "At a party"]
      answer: 1
      hint: "Think lectures."
    - question: "What was our first film together?"
      options: ["Elf", "Love Actually"]
      answer: 0
    - question: "What's my favourite Christmas food?"
      options: ["Mince pies", "Roast potatoes", "Chocolate", "Turkey"]
      answer: 2
```

| Setting | Rules |
|---|---|
| `questions` | Exactly 3. |
| `question` | The question text. |
| `options` | 2 to 4 choices, in square brackets, each in quotes, separated by commas. |
| `answer` | The **position** of the right option, **counting from 0**: `0` = first, `1` = second, `2` = third, `3` = fourth. |
| `hint` | Optional. A hint button appears if you add one. |
| `skippable` | Optional. `skippable: false` removes the Skip button, so the message opens only when all three answers are right. Put it at the same indent as `type:`. |

The most common mistake is `answer` counting from 1. If the right option is the first one, write `answer: 0`.

---

### Word puzzle (`word`)

The words of a short phrase are shuffled, and your partner puts them back in order.

```yaml
game:
  type: word
  title: "Unscramble this"
  phrase: "you are my favourite person"
  hint: "It starts with 'you'."
```

| Setting | Rules |
|---|---|
| `phrase` | 3 to 10 words. |
| `hint` | Optional. |

---

### Hidden objects (`hidden`)

Your partner finds six things hidden in the app's built-in snowy village picture. You can't change the picture or the hidden things.

```yaml
game:
  type: hidden
  title: "Can you find them all?"
```

`scene: winter-village` is optional; it's the only picture available.

---

### Picture puzzle (`picture`)

A 3×3 picture is shuffled, and your partner swaps tiles until it's right. It uses your photo, or a built-in picture if you don't give one.

With your photo:

```yaml
game:
  type: picture
  title: "Put us back together"
  photo:
    file: "puzzle-us.jpg"
    alt: "The two of us at the Christmas market"
```

With a built-in picture:

```yaml
game:
  type: picture
  illustration: mistletoe
```

| Setting | Rules |
|---|---|
| `photo` | Optional: `file` and `alt`. A square-ish photo works best. |
| `illustration` | Used when there's no `photo`. Default `heart-tree`. |

---

### Decorate the tree (`tree`)

Your partner places five heart ornaments on a tree. Any arrangement completes it, and their tree is saved, so it looks the same when they come back or open it on another device.

```yaml
game:
  type: tree
  title: "Decorate our tree"
```

There are no other settings.

---

### Letter (`letter`)

A sealed envelope opens to a short letter. After the letter, the day's message shows.

```yaml
game:
  type: letter
  greeting: "Dear Sam,"
  body: |
    I wanted to write you something you could open on a cold morning.

    Thank you for this year.
  signature: "Alex"
  drawing: cow
```

| Setting | Rules |
|---|---|
| `body` | **Required.** The letter. Start it with `body: |`, then write the text on the following lines, indented by 4 spaces. A blank line starts a new paragraph. Up to 6000 characters. |
| `greeting` | Optional, e.g. `"Dear Sam,"`. |
| `signature` | Optional, e.g. `"Alex"`. |
| `drawing` | Optional: `cow`, `sweater` or `capybara`, a small drawing under the letter. Leave it out for none. |

Not to be confused with `letter.md`, which is a long letter written as the day's **message** (with headings and lists), with no envelope. That's a good choice for Christmas Eve.

---

### Cassette (`cassette`)

A retro tape player plays one recording: a song, a voice note, or a mixtape. The calendar's music fades out while it plays. After the tape, the day's message shows.

```yaml
game:
  type: cassette
  audio:
    file: "our-song.mp3"
    label: "Our song"
  tapeLabel: "For Sam"
  side: "Side A"
  note: "Press play and close your eyes."
  drawing: sweater
  seconds: 90
```

| Setting | Rules |
|---|---|
| `audio` | **Required.** `file` (`.mp3`, `.m4a` or `.ogg` in the media folder) and `label` (a description for screen readers). |
| `tapeLabel` | Optional. Written on the tape, up to 40 characters. Default "Mixtape". `""` leaves it blank. |
| `side` | Optional, up to 12 characters, e.g. `"Side A"`. |
| `note` | Optional line under the tape. |
| `drawing` | Optional: `sweater`, `cow` or `capybara`. |
| `seconds` | Optional. Plays only the first that many seconds, then fades out. At least 5. |
| `intro` | Optional instructions above the tape. `""` shows none. |

---

### Jigsaw (`jigsaw`)

Your photo is cut into jigsaw pieces, and your partner puts it back together.

```yaml
game:
  type: jigsaw
  title: "One piece at a time"
  photo:
    file: "jigsaw-us.jpg"
    alt: "Us on our first trip together"
  cols: 4
  rows: 3
  rotate: false
```

| Setting | Rules |
|---|---|
| `photo` | **Required.** `file` and `alt`. |
| `cols` | Optional. Pieces across, 2 to 6. Default 4. |
| `rows` | Optional. Pieces down, 2 to 6. Default 4. |
| `rotate` | Optional. Default `true`: pieces start turned, and tapping a picked-up piece turns it. `false` keeps every piece upright, which is easier. |

For an easier puzzle use fewer pieces (`cols: 3`, `rows: 3`). For a harder one use more (`cols: 6`, `rows: 5`). Match the shape to the photo: a wide photo suits more columns than rows.

---

### Photo memory (`photo-memory`)

Memory matching with only your own photos, and more of them: 4 to 8 photos, each appearing twice, so **6 photos make 12 cards** and 8 make 16. Turns are counted, with no limit. You can add a short caption that appears when a pair is found.

```yaml
game:
  type: photo-memory
  pairs:
    - file: "memory-1.jpg"
      alt: "Us at the Christmas market"
      caption: "Best mulled wine ever"
    - file: "memory-2.jpg"
      alt: "Our first snowman"
    - file: "memory-3.jpg"
      alt: "Sunset at the lake"
    - file: "memory-4.jpg"
      alt: "Dinner on your birthday"
```

| Setting | Rules |
|---|---|
| `pairs` | **Required.** 4 to 8 photos, each used once. |
| A pair | `file` and `alt`, both required, and an optional `caption`. |

Tip: square-ish or portrait photos look best, because cards are square.

---

### Loves me / loves me not (`loves-me`)

Your partner picks the petals off a daisy. The last petal always lands on "loves me".

```yaml
game:
  type: loves-me
  petals: 11
  lovesMe: "Loves me…"
  lovesMeNot: "Loves me not…"
  final: "Loves you, always!"
```

| Setting | Rules |
|---|---|
| `petals` | Optional, 5 to 15. Default 9. |
| `lovesMe` | Optional wording. Default "Loves me…". |
| `lovesMeNot` | Optional wording. Default "Loves me not…". |
| `final` | Optional wording for the last petal. Default "Loves me!". |

---

### Love calculator (`love-calculator`)

Your partner types two names, the calculator does some very serious "science", and the gauge lands on **your** score, whatever names are typed.

```yaml
game:
  type: love-calculator
  names: ["Sam", "Alex"]
  score: 101
  steps:
    - "Counting shared snacks…"
    - "Consulting the mistletoe…"
    - "Measuring hug duration…"
  verdict: "Certified. Officially. Scientifically."
```

| Setting | Rules |
|---|---|
| `names` | Optional. Two names that fill in the boxes in advance. |
| `score` | Optional, 0 to 999. Default 100. Anything above 100 breaks the scale. |
| `steps` | Optional. 1 to 8 funny "calculation" lines, shown one after another. |
| `verdict` | Optional line under the result. |

---

### Spin the wheel (`spin-wheel`)

A "random" wheel that is completely rigged: it lands on your slices **in the order you list them**, one per spin, and each slice disappears once it has landed. Put funny ones first and the romantic one last.

```yaml
game:
  type: spin-wheel
  title: "Spin for your present"
  slices:
    - label: "Socks"
      result: "Very fluffy socks. You're welcome."
    - label: "A song"
      result: "I'll sing you a carol. Badly."
    - label: "A date"
      result: "Dinner on me, anywhere you like."
  decoys: ["A pony", "Nothing", "A yacht"]
```

| Setting | Rules |
|---|---|
| `slices` | **Required.** 1 to 10 (at least 3 together with the decoys); one slice means one spin. Each has a `label` (on the wheel, up to 24 characters) and a `result` (shown when it lands). |
| `decoys` | Optional. Up to 6 extra labels that fill the wheel so it looks random, but never win. |
| `suspense` | Optional, default `false`. `true` makes each spin nearly stop on the slice before the winner, then just creep onto it. |

---

### Love quiz (`love-quiz`)

Funny and romantic questions, one at a time. On yes/no questions, "No" can never be chosen: it runs away, pleads, shrinks, or does nothing.

```yaml
game:
  type: love-quiz
  title: "A very serious quiz"
  questions:
    - kind: choice
      question: "Who steals the blanket?"
      options:
        - label: "Me"
          reply: "Lies."
        - label: "You"
          reply: "Correct."
      correct: 1
    - kind: yes-no
      question: "Do you love me?"
      no: run
    - kind: yes-no
      question: "Will you be my Valentine too?"
      no: plead
      yesReply: "Good answer."
  final:
    title: "Quiz complete"
    message: "You passed. You always do."
```

| Setting | Rules |
|---|---|
| `questions` | **Required.** 3 to 12, asked in order. Each is either `kind: choice` or `kind: yes-no`. |
| `kind: choice` | `question`, and 2 to 4 `options`, each with a `label` (up to 60 characters) and an optional `reply`. Optional `correct`: the right option, **counting from 0**; other options then say "try again". |
| `kind: yes-no` | `question`, and `no`: what the No button does: `run` (runs away, the default), `plead`, `shrink` or `same`. Optional `pleas` (the lines `plead` shows, 1 to 8) and `yesReply`. |
| `final` | **Required.** `title` and `message`, shown after the last question. |

---

### Newspaper (`newspaper`)

A special edition spins in like an old film: masthead, headline, stories, an optional photo, and a romantic **stop-press note** tucked inside. The game is done when the note is opened.

```yaml
game:
  type: newspaper
  masthead: "The Daily Mistletoe"
  date: "6 December 2026"
  headline: "Local man still not over girlfriend"
  subhead: "Experts baffled. Hearts everywhere."
  articles:
    - headline: "Scientists confirm she is the best"
      body: |
        After years of research, the results are in.

        It's her. It was always her.
  photo:
    file: "newspaper-us.jpg"
    alt: "The two of us laughing"
    caption: "The couple, pictured yesterday"
  stopPress:
    message: "I love you. That's the whole story."
```

| Setting | Rules |
|---|---|
| `headline` | **Required.** Up to 80 characters. |
| `articles` | **Required.** 1 to 3, each with a `headline` and a `body` (a blank line starts a new paragraph). |
| `stopPress` | **Required.** `message`, and an optional `title` (default "Stop press"). |
| `masthead`, `edition`, `price` | Optional. The paper's name (default "The Daily Mistletoe"), edition line and price (default "Priceless"). |
| `date`, `subhead` | Optional. |
| `photo` | Optional. `file`, `alt`, and an optional `caption`. The file goes in the media folder. |

---

### Hearts and Skip in the newer games

Whack-a-mole and the password vault come with **hearts** (`lives:`, 1 to 9). A mistake costs one heart, with a funny line. With no hearts left, **Try again** restarts that game; nothing is lost from the calendar. The other newer games have no hearts: a mistake just gets a funny line. In all twelve newer or reworked games (the escape room, tarot, whack-a-mole, the password vault and the eight below them), **Skip to message** appears only after 3 minutes of play, so the game gets a fair go first.

### Escape room (`escape-room`)

One love-themed room. Each puzzle sits on an object. Some give a reward (one character of the door code) or an item for the pocket; some stay padlocked until the right item is used on them. The door opens on your message.

```yaml
game:
  type: escape-room
  title: "Escape the room"
  locks:
    - object: photo-frame
      kind: answer
      prompt: "Where did we have our first date?"
      answers: ["Luigi's", "luigis"]
      clue: "Pizza was involved."
      reward: "2"
      gives: tiny-key
    - object: ring-box
      kind: dial
      needs: tiny-key
      prompt: "The day we met, as day and month."
      code: "1402"
      clue: "Mid-February."
      reward: "1"
    - object: record-player
      kind: order
      prompt: "Put our firsts in order."
      steps: ["First text", "First date", "First kiss"]
      clue: "Phones come before lips."
      reward: "4"
    - object: roses
      kind: choice
      prompt: "Which flower did I bring you first?"
      options: ["Red roses", "A cactus", "A sad dandelion"]
      correct: 0
      clue: "Classic."
      gives: key
  door:
    needs: key
    title: "You escaped!"
    message: "The code was our anniversary. Happy December."
```

| Setting | Rules |
|---|---|
| `locks` | **Required.** 2 to 9 puzzles, each on a different object. |
| `object` | `record-player`, `music-box`, `photo-frame`, `ring-box`, `perfume`, `diary`, `roses`, `letters` or `teddy`. |
| `kind` | `answer` (typed; give `answers`, 1 to 8), `dial` (give `code`, 3 or 4 digits), `order` (give `steps`, 3 to 6, in the right order; they're shown shuffled) or `choice` (give `options` and `correct`, counting from 0). |
| `prompt`, `clue` | The puzzle, and a hint your partner can ask for. |
| `reward` | Optional. **One** letter or digit. The rewards, in the order the locks are listed, make the door code. |
| `gives`, `needs` | Optional items: `key`, `tiny-key`, `record`, `love-note` or `gem`. A lock that `needs` an item stays padlocked until that item is used on it. Each item can be given only once, and the validator checks the room can be finished. |
| `door` | **Required.** `message`, optional `title`, and an optional `needs` item. |

---

### Tarot (`tarot`)

A candlelit fortune-teller deals one card per position from a built-in deck of 24 flirty cards, at random, sometimes reversed. The cards' leading theme (passion, comfort, mischief or destiny), or a special pair, decides the ending. Play again deals a new reading. Every setting is optional.

```yaml
game:
  type: tarot
  reader: "Madame Mistletoe"
  greeting: "Sit, darling. The cards are already blushing."
  positions: ["Past", "Present", "Future"]
  endings:
    destiny: "The cards agree with me: it was always you."
  closing: "The cards have spoken."
```

| Setting | Rules |
|---|---|
| `positions` | 1 to 5 names for the spread (up to 16 characters each). Default Past, Present, Future. |
| `endings` | Your own ending for a reading led by `passion`, `comfort`, `mischief` or `destiny`. Leave any out for the built-in ones. |
| `deck` | Your own deck instead of the built-in one: 6 to 30 cards, each with a `name`, a `symbol`, a `theme` and 1 to 5 `readings` (one is picked at random). |
| `symbol` | `heart`, `moon`, `sun`, `star`, `key`, `dove`, `candle`, `rose`, `ring` or `snowflake`. |
| `reader`, `greeting`, `closing` | The fortune-teller's name (default "Madame Mistletoe") and what she says first and last. |

---

### Bouquet (`bouquet`)

A wrapped bouquet. Tapping a flower swings out a tag with its meaning and your message. The game is done when every tag has been read.

```yaml
game:
  type: bouquet
  title: "For you"
  flowers:
    - flower: rose
      colour: red
      message: "For every day I didn't say it."
    - flower: sunflower
      message: "You make every room brighter."
    - flower: forget-me-not
      meaning: "Our first walk"
      message: "I still think about that afternoon."
  note: "All of these mean the same thing: I love you."
```

| Setting | Rules |
|---|---|
| `flowers` | **Required.** 3 to 9. Each has a `flower` and a `message`. |
| `flower` | `rose`, `tulip`, `sunflower`, `lily`, `daisy`, `peony`, `carnation`, `lavender` or `forget-me-not`. |
| `colour` | Optional: `red`, `pink`, `white`, `yellow`, `purple`, `blue` or `peach`. |
| `meaning` | Optional. Replaces the flower's built-in meaning (up to 80 characters). |
| `note` | Optional card in the wrapping, shown when every flower is read. |

---

### Crossword (`crossword`)

A crossword laid out automatically from your answers. The answers, in order, make a sentence.

```yaml
game:
  type: crossword
  words:
    - answer: "LOVE"
      clue: "What I feel for you"
    - answer: "YOU"
      clue: "The person reading this"
    - answer: "VERY"
      clue: "Extremely"
    - answer: "MUCH"
      clue: "A lot"
  sentence: "I {1} {2} {3} {4}."
  afterword: "Merry Christmas."
```

| Setting | Rules |
|---|---|
| `words` | **Required.** 4 to 12, each with an `answer` and a `clue`. |
| `answer` | 2 to 12 letters, no spaces, numbers or punctuation. |
| `sentence` | Optional. Write `{1}` for the first answer, `{2}` for the second, and so on, **each exactly once**. Put one-letter words like "I" here, since they can't go in the grid. |
| `afterword` | Optional text shown after the finished sentence. |

The answers must share letters so they can cross. If they can't all fit in one 12 × 12 grid, validation says so: swap in words with more letters in common.

---

### Fortune cookies (`fortune-cookies`)

A jar of cookies. Whichever cookie your partner cracks, the fortunes come out **in your order**. The last cookie is golden.

```yaml
game:
  type: fortune-cookies
  jarLabel: "Fortunes"
  fortunes:
    - text: "You will eat too many cookies today."
      lucky: "3, 7, 24"
    - text: "Someone nearby thinks you're wonderful."
    - text: "A kiss is in your very near future."
```

| Setting | Rules |
|---|---|
| `fortunes` | **Required.** 3 to 12, revealed in order. Each has a `text` (up to 200 characters) and optional `lucky` numbers. |
| `jarLabel` | Optional label on the jar. Default "Fortunes". |

---

### Whack-a-mole (`whack-a-mole`)

Your photos pop up from snowy burrows, round after round, each round faster. Bop each photo once a round; the points float up, along with its message if it has one. Streaks multiply the points, a golden photo is worth extra, and bopping a lump of coal or letting a photo escape costs a heart.

```yaml
game:
  type: whack-a-mole
  speed: gentle
  rounds: 3
  decoys: true
  lives: 5
  photos:
    - file: "whack-1.jpg"
      alt: "You in a reindeer jumper"
      message: "Gotcha!"
    - file: "whack-2.jpg"
      alt: "You asleep on the sofa"
      message: "Caught napping."
    - file: "whack-3.jpg"
      alt: "Us on the ferry"
      message: "My favourite photo of us."
  decoy:
    file: "whack-broccoli.jpg"
    alt: "A head of broccoli"
    lines:
      - "You bopped the broccoli. It's still healthier than you."
      - "That was broccoli! Not a face!"
```

| Setting | Rules |
|---|---|
| `photos` | **Required.** 3 to 9. Each has `file`, `alt` and an optional `message` (up to 160 characters). Without messages, a bop just shows its points. |
| `speed` | Optional: `gentle` (the default), `normal` or `lively`. Each round is quicker than the last. |
| `rounds` | Optional, 1 to 5 (default 3). |
| `decoys` | Optional, default `true`: lumps of coal pop up too, on their own and beside the photos, more each round. `false` leaves them out. |
| `decoy` | Optional. Your own picture in place of the coal (only when `decoys` is on): `file` (in `media/`), `alt`, and optional `lines`, 1 to 6 funny lines shown when it's bopped (otherwise the coal lines). It gets a sooty frame so it still reads as "don't bop". |
| `lives` | Optional, default 5. |

---

### Password vault (`password-vault`)

A vault door with a lock for each question, then a final password. Every wrong answer costs a heart **and** bolts on an extra penalty question. It swings open on a glowing heart and your message.

```yaml
game:
  type: password-vault
  title: "The vault"
  lives: 3
  layers:
    - question: "What's my middle name?"
      answers: ["James"]
      clue: "Same as my grandad."
    - question: "Which city did we first travel to?"
      answers: ["Lisbon"]
      clue: "Lots of hills and custard tarts."
  password:
    clue: "What you call me when you want something."
    answers: ["sweetheart", "sweet heart"]
  penalties:
    - question: "Penalty: who is the best cook in this house?"
      answers: ["you", "me"]
  message:
    title: "Unlocked"
    body: "Everything in here is yours. So am I."
```

| Setting | Rules |
|---|---|
| `layers` | **Required.** 1 to 6 questions, each with a `question`, its `answers` and a `clue`. |
| `password` | **Required.** A `clue` and its `answers`. |
| `answers` | Every answer you'd accept, 1 to 8. Capitals, spaces and punctuation are ignored. |
| `penalties` | Optional. Questions added one per wrong answer, each used once. Leave it out for five built-in funny ones, or write `penalties: []` for none. |
| `message` | **Required.** `body`, and an optional `title` (default "Unlocked"). |
| `lives` | Optional, default 3. |

---

### Guess my word (`guess-word`)

Guess a romantic word of 4 to 7 letters. Gold tiles are in the right spot, rose tiles are in the word but elsewhere. Guesses are unlimited.

```yaml
game:
  type: guess-word
  word: "CANDLE"
  clue: "It glows on our table."
  reveal: "Like you, it makes every evening warmer."
```

| Setting | Rules |
|---|---|
| `word` | **Required.** 4 to 7 letters. |
| `clue` | **Required.** Shown by Hint. |
| `reveal` | **Required.** What you say once it's guessed. |

---

### Word search (`word-search`)

Your words hidden in a letter grid, in any direction. Each found word can show a funny line, and the leftover letters spell a secret sentence. Marking a line that isn't a word gets a funny line.

```yaml
game:
  type: word-search
  words:
    - word: "MISTLETOE"
      line: "You owe me one under this."
    - word: "COCOA"
    - word: "SNOW"
    - word: "KISS"
  secret: "You are my favourite"
```

| Setting | Rules |
|---|---|
| `words` | **Required.** 4 to 10, each a `word` of 3 to 10 letters with an optional `line`. |
| `secret` | **Required.** Its letters fill the spare squares, in reading order. The validator says if it's too long for the grid. |
| `size` | Optional, 8 to 12. Left out, the smallest grid that fits is used. |

---

### Decode my thoughts (`decode-thoughts`)

A sentence, revealed one thought at a time. A thought is a plain word, a scrambled word to tap back into order, or 1 to 3 pictures that sound like the word ("picture sums": bee + leaf = believe). A wrong decode gets a funny line. At the end the whole sentence appears word by word, with the last word the biggest, so put your punchline there.

```yaml
game:
  type: decode-thoughts
  thoughts:
    - word: "I"
      picture: [eye]
    - word: "adore"
      scramble: true
    - word: "you"
      picture: [ewe]
      also: ["u"]
      wrong: "That's a sheep. Try again."
  reveal: "Decoded. It's been true since day one."
```

| Setting | Rules |
|---|---|
| `thoughts` | **Required.** 3 to 14, in sentence order. |
| `scramble` | `true` to shuffle the word's letters (3 to 10 letters). |
| `picture` | 1 to 3 pictures. Each is a built-in one (`eye`, `ewe`, `bee`, `tea`, `sea`, `pear`, `knot`, `deer`, `heart`, `leaf`, `can`, `log`, `moon`, `ring`, `sun`, `rose`) or your own image, `{ file: "us.jpg", alt: "Us" }` (in `media/`). Mix them freely: `[eye, { file: "lamb.jpg", alt: "A lamb" }]`. |
| `also` | Optional other answers you'd accept. |
| `wrong` | Optional funny line for a wrong decode. |
| `after` | Optional punctuation after the word, e.g. `","`. |
| `reveal` | **Required.** What you say once it's decoded. |

---

### Make a wish (`wish-stars`)

A night sky. Each real star holds a wish or compliment, revealed as it shoots away. Planes, satellites and fireflies are mixed in, and tapping one gets a funny line.

```yaml
game:
  type: wish-stars
  fakes: 3
  wishes:
    - "That you never stop laughing at my jokes."
    - "That your coffee is always the right temperature."
    - "That every December is ours."
  ending: "Every wish was about you anyway."
```

| Setting | Rules |
|---|---|
| `wishes` | **Required.** 3 to 12. |
| `fakes` | Optional, 0 to 4 (default 3). |
| `ending` | **Required.** What you say when every wish is made. |

---

### Connect our stars (`constellations`)

Join the stars to draw a built-in shape; once it's drawn, its message appears. Loose stars are mixed in, and a line that doesn't belong gets a funny line.

```yaml
game:
  type: constellations
  fillers: 4
  constellations:
    - shape: heart
      message: "This one has been there since we met."
    - shape: house
      name: "Our Someday"
      message: "One day, ours."
```

| Setting | Rules |
|---|---|
| `constellations` | **Required.** 1 to 4, one after another, each a `shape` and a `message`, with an optional `name`. |
| `shape` | `heart`, `ring`, `key`, `dove`, `crown`, `cup`, `house`, `arrow` or `duck` (a rubber duck, "Ducky Major"). |
| `fillers` | Optional, 0 to 6 loose stars (default 4). |

---

### Find your way to me (`maze`)

A maze to walk through to you. Objects stand in its gates and can't be avoided; each one says something funny and changes the maze: `shuffle` rearranges the rest, `flip` mirrors it, `fog` puts the lights out. Hidden traps in dead ends have funny lines of their own. The way through twists and turns, and gets more winding the further in you go.

At the end you are walled in a little chamber. Every door into it is blocked: a pile of gifts, a snowdrift, a sleeping cat, a brick wall. It looks impossible, but one of them gives way. They all have a tiny mark in the same corner; the passable one's mark is a heart. Bumping the others gets a funny line.

`style: classic` makes a traditional maze instead: big, dense and very winding, with no objects (leave `gates` out), and the same chamber at the end. On a phone it shows a zoomed-in window that follows you; **Zoom out** shows all of it, **Zoom in** goes back.

```yaml
game:
  type: maze
  size: medium
  traps: 2
  gates:
    - object: cat
    - object: mistletoe
      line: "Mistletoe. You know the rules. I'll collect later."
    - object: snowman
      effect: flip
  ending: "You found me. You always do."
```

| Setting | Rules |
|---|---|
| `style` | Optional: `gated` (the default, with objects) or `classic` (a traditional maze, no objects). |
| `gates` | **Required** for `gated`, left out for `classic`. 1 to 4 objects: `cat`, `snowman`, `laundry`, `puppy`, `reindeer`, `mistletoe`, `cake` or `gift`. Each has a built-in `line` and `effect`; give your own to replace them. |
| `size` | Optional: `small`, `medium` (default), `large` or `xl`. Gated mazes are 7, 9, 11 or 13 squares across; classic mazes 15, 21, 27 or 31. |
| `traps` | Optional, 0 to 4 per section (default 2). |
| `finale` | Optional, default `true`: the walled chamber at the end. `false` leaves it out. |
| `finaleBlockers` | Optional, 2 to 4 doors into the chamber (default 4), one of them passable. |
| `ending` | **Required.** What you say when they reach you. |

---

### Flip book (`flip-book`)

A scrapbook of you two. The cover opens onto two facing pages at a time. Each page holds one photo, or up to four things mixed together (photos, handwritten notes and songs), scattered, tilted and taped down like a real memory book. A page always looks the same each time it's turned to. Tapping a photo shows it larger. The last right-hand page is sealed with wax; breaking the seal shows your message. The pages can be leafed through again afterwards.

A **song** is a YouTube link. It shows as a little record sticker; tapping it opens a small YouTube player under the book and the piano music fades out until it's closed. Songs need an internet connection and play from YouTube (its privacy-enhanced `youtube-nocookie.com` player), so a video that's private, removed or blocked from embedding won't play.

```yaml
game:
  type: flip-book
  cover:
    title: "Our little book"
    subtitle: "Volume one"
  pages:
    - file: "book-1.jpg"
      alt: "Us at the market"
      caption: "Our first Christmas market."
      date: "December 2024"
    - items:
        - file: "book-2.jpg"
          alt: "The view from the hill"
          caption: "Worth the climb."
        - file: "book-3.jpg"
          alt: "Hot chocolate"
        - text: "You stole my marshmallow. I let you."
    - items:
        - song: "https://youtu.be/XXXXXXXXXXX"
          title: "Our song"
          start: 12
        - file: "book-4.jpg"
          alt: "Dancing in the kitchen"
          date: "March"
  seal:
    title: "Sealed until now"
    message: "Every page after this one, we write together."
```

| Setting | Rules |
|---|---|
| `cover` | **Required.** `title`, and an optional `subtitle`. |
| `music` | Optional audio file (`.mp3`, `.m4a` or `.ogg`, in `media/`). It plays on repeat from the moment the cover is opened, in place of the piano, with a small mute button on the corner of the book. It stays silent if sound is muted in Sound & settings. |
| `pages` | **Required.** 2 to 24 pages. A page is either one photo (`file`, `alt`, optional `caption` and `date`), or `items:` with 1 to 4 things on it. Put the photos in `media/`; each photo may appear only once in the book. |
| photo item | `file`, `alt`, optional `caption` (up to 200 characters) and `date`. |
| note item | `text`: up to 300 characters, written on a little lined card. |
| song item | `song`: a YouTube link (`youtube.com/watch?v=…`, `youtu.be/…`, `youtube.com/shorts/…` or `music.youtube.com/watch?v=…`), `title` (up to 80 characters), and optional `start` in seconds. |
| `seal` | **Required.** `message`, and an optional `title` (default "Sealed until now"). |

---

### Find it (`find-it`)

A busy, love-themed scene full of things. Your partner finds the ones on the list; nothing is highlighted, and Hint gives a clue. Tapping a look-alike gets a funny line.

There are two scenes:

- `bedroom` (the default): a cosy bedroom with about 50 things in it.
- `christmas`: a living room on Christmas Eve, drawn as a dense cartoon picture with around 180 things. It's meant to be **hard**: the things on the list are small, some are half under other things, many sit on something the same colour (a red mitten on a red quilt), and each one has two or three look-alikes nearby (three envelopes, only one sealed with a heart). **Zoom in** has two steps here, then **Zoom out**.

```yaml
game:
  type: find-it
  items:
    - item: love-letter
      line: "You found it. Yes, I rewrote it four times."
    - item: ring-box
    - item: heart-mug
    - item: polaroid
```

| Setting | Rules |
|---|---|
| `scene` | Optional: `bedroom` (the default) or `christmas`. |
| `items` | **Required.** Each an `item` with an optional `line` shown when it's found. 4 to 8 for the bedroom, 6 to 15 for the Christmas room. |
| `item` (bedroom) | `love-letter`, `ring-box`, `heart-mug`, `teddy`, `rose`, `perfume`, `polaroid`, `heart-sock`, `lipstick`, `chocolates`, `key`, `earring`, `headphones` or `cat`. |
| `item` (christmas) | `mistletoe`, `heart-wreath`, `perfume`, `heart-stocking`, `snow-globe-heart`, `lovebirds`, `gold-heart`, `heart-bell`, `ring-box`, `teddy`, `rose`, `candy-cane-heart`, `love-lock`, `heart-mug`, `heart-cookie`, `locket`, `kiss-card`, `love-letter`, `chocolates`, `gingerbread-couple`, `tickets`, `heart-sock`, `earring`, `polaroid-us`, `cat`, `lonely-mitten`, `our-record` or `key`. |

A Christmas example:

```yaml
game:
  type: find-it
  title: "Find it under the tree"
  scene: christmas
  items:
    - item: ring-box
      line: "Don't open it. (Yet.)"
    - item: gold-heart
    - item: earring
    - item: lonely-mitten
    - item: our-record
    - item: key
    - item: kiss-card
    - item: gingerbread-couple
```

---

## Part 5. Changing a game or media

### Changing a day that isn't published yet

Edit the file however you like, then check and publish (Part 6).

### Changing a day that's already published

You can still change it, and your partner's progress is kept.

1. Edit the day file: fix a question, change the wording, swap a photo, or even switch to a different game.
2. **Don't change** `day`, `id` or `status: ready`.
3. Check and publish (Part 6).

What your partner sees:

- If they **haven't opened** the day yet, they see the new version.
- If they **already finished** it, it stays finished. They see the new version if they press **Play again**, and the updated message straight away.

### Switching a day to a different game

Replace the whole `game:` block with the new one. Easiest: copy the new template's `game:` part over the old one, keeping your `day`, `id`, `status` and message.

### Removing a game

Delete the whole `game:` block (the `game:` line and every indented line under it). The day becomes message-only.

### Moving a game to another day

Copy the `game:` block (and any `media:` block) into the other day's file. Remember that a day only opens on its own date.

### Hiding a day you published by mistake

Setting it back to `draft` is refused, so you don't hide a day by accident. If you really mean to hide it, publish with:

```
npm run content:publish '--' --allow-unpublish
```

---

## Part 6. Check and publish your changes

Every change follows the same three steps.

1. **Check** the files:

   ```
   npm run content:validate
   ```

   Errors (✗) must be fixed. Each one shows the file, the day and the setting, for example:

   ```
   days/06.md › day 6 › game.questions.0.answer: answer must be the index (starting at 0) of one of the options
   ```

   Here `questions.0` means the **first** question (counting from 0 again).

2. **See** what would be uploaded, without changing anything:

   ```
   npm run content:publish '--' --dry-run
   ```

3. **Publish:**

   ```
   npm run content:publish
   ```

   This uploads the day settings and every photo and audio file the `ready` days use. Then reload the website to see the change. There's no need to redeploy on Vercel.

Publishing is safe to repeat. If there's any error, nothing is uploaded.

### See it before your partner does

- **Today's or a past day:** run the dev server (`npm run dev`, then http://localhost:3000) and sign in. See "Step 7b" in the setup guide.
- **A future day:** you need a separate test database to preview future dates. See "Optional: separate test and live databases" in the setup guide. With it:

  ```
  npm run content:preview '--' --day 12
  ```

- **What each game looks like with sample content:** run `npm run dev` and open http://localhost:3000/dev/fixtures or http://localhost:3000/dev/extra-games. No sign-in needed.

---

## Part 7. Formatting the message

The message (below the second `---`) can use a little formatting:

| You write | You get |
|---|---|
| an empty line | a new paragraph |
| a single line break | a line break (good for poems) |
| `**words**` | **bold** |
| `*words*` | *italic* |
| `# Heading` / `## Smaller heading` | a heading |
| `- item` or `1. item` | a list |
| `> words` | a quoted line |
| `---` on its own line | a small divider |

Images and links written in the message are shown as plain text. Use `media:` for photos.

---

## Part 8. Complete examples

### A message with a photo

`content/private/days/03.md`, with `content/private/media/first-snow.jpg`:

```md
---
day: 3
id: day-03
status: ready
title: "The first snow"
media:
  photo:
    file: "first-snow.jpg"
    alt: "Snow on our window last December"
    caption: "Last year's first snow"
---
Do you remember this morning?

You woke me up just to show me the snow.
```

### A jigsaw, then a message with a voice note

`content/private/days/08.md`, with `content/private/media/jigsaw-us.jpg` and `content/private/media/day-08-note.m4a`:

```md
---
day: 8
id: day-08
status: ready
title: "Piece by piece"
game:
  type: jigsaw
  photo:
    file: "jigsaw-us.jpg"
    alt: "Us on our first trip together"
  cols: 3
  rows: 3
media:
  audio:
    file: "day-08-note.m4a"
    label: "A voice note about this photo"
---
You did it!

Press play for a little story about that day.
```

### A cassette with your song

`content/private/days/14.md`, with `content/private/media/our-song.mp3`:

```md
---
day: 14
id: day-14
status: ready
title: "Our song"
game:
  type: cassette
  audio:
    file: "our-song.mp3"
    label: "The song from our first dance"
  tapeLabel: "Our first dance"
  drawing: sweater
---
I still can't hear this without smiling.
```

---

## Part 9. Common problems

| Message or problem | What to do |
|---|---|
| `Media file not found: media/…` | The file isn't in `content/private/media/`, or the name in the day file is different. Check spelling, capitals and the ending (`.jpg` vs `.jpeg`). |
| `Use letters, numbers, dots, dashes, underscores, and folders only` | The file name has a space or special character. Rename the file and update the day file. |
| `Must end with one of: …` | Wrong file type, e.g. `.heic` or `.wav`. Convert it to an allowed type. |
| `Describe the photo for screen readers` | Add an `alt:` line under the photo's `file:`. |
| `Memory matching needs exactly 4 cards` | Add or remove cards so there are exactly 4. |
| `Trivia needs exactly 3 questions` | Add or remove questions so there are exactly 3. |
| `answer must be the index (starting at 0)` | `answer` counts from 0, and must be less than the number of options. |
| `The phrase must have between 3 and 10 words` | Shorten or lengthen the word-puzzle phrase. |
| `Template placeholder [[...]] still needs replacing` | Replace or delete every `[[...]]`. |
| `Unrecognized key` | A setting name is misspelled, is in the wrong place (check its indentation), or doesn't exist for that game. |
| An error about indentation or "bad indentation" | A line isn't lined up with its neighbours, or a Tab was used. Use 2 spaces per level. |
| The photo doesn't change on the site after replacing it | Publish again, then reload the page. Your browser may show the old one for a moment. |
| The game didn't change for your partner | If they'd already finished it, it stays finished. They see the new version when they press **Play again**. |
