# Day templates

Copy the template you want into `content/private/days/NN.md` (replacing the
blank file for that day), then:

1. Set `day:` to the file's number and `id:` to `day-NN` (keep the id forever
   once published: progress is linked to it).
2. Replace every `[[...]]` placeholder. A day still containing `[[` cannot be
   published as ready.
3. Write the message under the second `---` line as ordinary paragraphs.
4. Change `status: draft` to `status: ready` when the day is finished.

| Template | What the day shows |
|---|---|
| `message.md` | A message only (optionally with a title) |
| `message-photo.md` | A message with one photo and an optional caption |
| `message-audio.md` | A message with a short audio clip (a voice note or song) |
| `letter.md` | A long letter with headings, e.g. Christmas Eve |
| `memory.md` | Memory matching: four pairs from photos or built-in illustrations |
| `trivia.md` | Three multiple-choice questions with optional hints |
| `word.md` | Arrange the words of a short phrase |
| `hidden.md` | Find six things hidden in the built-in village picture |
| `picture.md` | A 3×3 sliding-swap picture puzzle (photo or illustration) |
| `tree.md` | Decorate a tree with five heart ornaments |
| `letter-game.md` | A sealed envelope that opens to a short letter (optional cow drawing), then the message |
| `cassette-game.md` | A retro tape player for one recording (optional sweater drawing), then the message |
| `jigsaw-game.md` | A photo cut into jigsaw pieces to put back together, then the message |
| `photo-memory-game.md` | Memory matching with 4–8 of your photos (8–16 cards), then the message |
| `loves-me-game.md` | Pick daisy petals; the last always says "loves me", then the message |
| `love-calculator-game.md` | Two names and some very serious "science" that lands on your score, then the message |
| `spin-wheel-game.md` | A "random" wheel that lands on your slices in order, then the message |
| `love-quiz-game.md` | Funny and romantic questions where "No" can't be chosen, then the message |
| `newspaper-game.md` | A special-edition newspaper with a stop-press note inside (optional photo), then the message |
| `escape-room-game.md` | A love-themed room of puzzles (answers, dials, orders, choices) with things to pocket and use; then the message |
| `tarot-game.md` | A fortune-teller who draws a random flirty reading from a built-in deck, then the message |
| `bouquet-game.md` | A bouquet where each flower's tag has your message, then the day's message |
| `crossword-game.md` | A crossword built from your answers, which make a sentence, then the message |
| `fortune-cookies-game.md` | A jar of cookies with your fortunes in order, the last one golden, then the message |
| `whack-a-mole-game.md` | Your photos pop up, round after round, faster each time; points, coal decoys and hearts; then the day's message |
| `password-vault-game.md` | Answer each lock and a password to open a vault; wrong answers add penalty locks and cost hearts; then the message |
| `guess-word-game.md` | Guess a 4–9 letter word, then the message |
| `word-search-game.md` | Find your words in a letter grid; the leftover letters spell a secret, then the message |
| `decode-thoughts-game.md` | A thought bubble of scrambled words and picture clues that decode into a sentence, then the message |
| `wish-stars-game.md` | Tap stars to send them shooting, each with a wish; planes and satellites are fakes; then the message |
| `constellations-game.md` | Join the stars into built-in constellations, each revealing a message, then the day's message |
| `maze-game.md` | A maze to reach you, with unavoidable objects that change it and hidden traps, then the message |
| `flip-book-game.md` | A memory book of your photos with captions and a sealed last page, then the message |
| `find-it-game.md` | Find things in a busy love-themed bedroom; nothing is highlighted; then the message |

Games are always followed by the day's message, and can be skipped. See
`docs/CREATOR-GUIDE.md` for every field.
