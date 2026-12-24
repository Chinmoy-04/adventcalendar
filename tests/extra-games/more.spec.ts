import { expect, test, type Page } from "@playwright/test";

// The eighteen later extra games, played in the /dev/extra-games preview with the neutral
// fixtures. Run: npm run build && npx playwright test --config playwright.extra-games.config.ts

const GAMES = [
  "spin-wheel",
  "love-quiz",
  "newspaper",
  "escape-room",
  "tarot",
  "bouquet",
  "crossword",
  "fortune-cookies",
  "whack-a-mole",
  "password-vault",
  "guess-word",
  "word-search",
  "decode-thoughts",
  "wish-stars",
  "constellations",
  "maze",
  "flip-book",
  "find-it",
] as const;
type Game = (typeof GAMES)[number];
/** Games whose Skip to message appears only after three minutes of play. */
const SKIP_LATE: readonly Game[] = [
  "escape-room",
  "tarot",
  "whack-a-mole",
  "password-vault",
  "guess-word",
  "word-search",
  "decode-thoughts",
  "wish-stars",
  "constellations",
  "maze",
  "flip-book",
  "find-it",
];
const THEMES = ["forest-gold", "ivory-gold", "burgundy-gold", "midnight-gold"];

// What the fixtures expect.
const FIND_IT: [number, number][] = [
  [58, 161], // the heart mug
  [226, 160], // the teddy
  [82, 104], // the rose
  [228, 239], // the love letter
];
const CROSSWORD = [
  ["MERRY", "Jolly"],
  ["CHRISTMAS", "25 December"],
  ["TO", "Towards"],
  ["THE", "Definite article"],
  ["GIRL", "Young woman"],
  ["WHO", "Which person"],
  ["STOLE", "Took without asking"],
  ["MY", "Belonging to me"],
  ["HEART", "It beats"],
  ["FOREVER", "Always"],
] as const;

async function open(page: Page, game: Game, query = "") {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`/dev/extra-games?game=fixtures/${game}${query}`);
  await expect(page.getByTestId("extra-game")).toHaveAttribute("data-game", game);
  await expect(page.getByTestId("game-loading")).toHaveCount(0, { timeout: 15_000 });
  return errors;
}

const done = (page: Page) => page.getByTestId("extra-game-done");

const hearts = async (page: Page) => Number(await page.getByTestId("lives").getAttribute("data-left"));
/** A game without hearts: a mistake gets a funny line and costs nothing. */
const onlyALine = async (page: Page) => {
  await expect(page.getByTestId("ouch")).not.toBeEmpty();
  await expect(page.getByTestId("lives")).toHaveCount(0);
};

/** Taps a spot in the find-it bedroom, in room units (400 Ã— 300). */
async function tapRoom(page: Page, x: number, y: number) {
  const room = page.getByTestId("find-room");
  const box = (await room.boundingBox())!;
  await room.click({ position: { x: (x / 400) * box.width, y: (y / 300) * box.height } });
}

/** Every straight-line placement of `word` in the word-search grid, as [first cell, last cell]. */
async function findInGrid(page: Page, word: string): Promise<[number, number][]> {
  return page.getByTestId("search-grid").evaluate((grid, w) => {
    const letters = [...grid.querySelectorAll("[data-cell]")].map((c) => c.textContent);
    const size = Math.round(Math.sqrt(letters.length));
    const dirs = [
      [0, 1],
      [1, 0],
      [1, 1],
      [-1, 1],
      [0, -1],
      [-1, 0],
      [-1, -1],
      [1, -1],
    ] as const;
    const hits: [number, number][] = [];
    for (let r = 0; r < size; r++)
      for (let c = 0; c < size; c++)
        for (const [dr, dc] of dirs) {
          const er = r + dr * (w.length - 1);
          const ec = c + dc * (w.length - 1);
          if (er < 0 || ec < 0 || er >= size || ec >= size) continue;
          let ok = true;
          for (let k = 0; k < w.length && ok; k++) ok = letters[(r + dr * k) * size + c + dc * k] === w[k];
          if (ok) hits.push([r * size + c, er * size + ec]);
        }
    return hits;
  }, word);
}

/** Walks the maze from where you stand to the goal, one key press at a time; gates may change it on the way. */
type MazeState = { open: number[]; cols: number; pos: number; goal: number; blocked: number[]; room: number[] };

/** The cell just outside the first blocked finale door, and the key that steps from it into the door. */
function outsideBlockedDoor(s: MazeState): [number, string] {
  const door = s.blocked[0]!;
  const ways: [number, number, string][] = [
    [1, door - s.cols, "ArrowDown"],
    [8, door - 1, "ArrowRight"],
    [2, door + 1, "ArrowLeft"],
  ];
  const [, cell, key] = ways.find(([bit, cell]) => s.open[door]! & bit && !s.room.includes(cell))!;
  return [cell, key];
}

/** Walks the maze to `target` (the goal by default), re-planning each step since gates may change it on the way. */
async function walkMaze(page: Page, target?: (s: MazeState) => number) {
  const board = page.getByTestId("maze-board");
  await board.focus();
  for (let steps = 0; steps < 400; steps++) {
    const state = await board.evaluate((el: SVGElement) => ({
      open: el.dataset.open!.split(",").map(Number),
      cols: Number(el.dataset.cols),
      pos: Number(el.dataset.pos),
      goal: Number(el.dataset.goal),
      blocked: (el.dataset.blocked ?? "").split(",").filter(Boolean).map(Number),
      room: (el.dataset.room ?? "").split(",").filter(Boolean).map(Number),
    }));
    const goal = target ? target(state) : state.goal;
    if (state.pos === goal) return;
    // Breadth-first search to the goal, then take its first step.
    const moves: [number, number, string][] = [
      [1, -state.cols, "ArrowUp"],
      [2, 1, "ArrowRight"],
      [4, state.cols, "ArrowDown"],
      [8, -1, "ArrowLeft"],
    ];
    const prev = new Map<number, [number, string]>([[state.pos, [-1, ""]]]);
    const queue = [state.pos];
    while (queue.length) {
      const cell = queue.shift()!;
      for (const [bit, delta, key] of moves) {
        if (!(state.open[cell]! & bit) || prev.has(cell + delta) || state.blocked.includes(cell + delta)) continue;
        prev.set(cell + delta, [cell, key]);
        queue.push(cell + delta);
      }
    }
    let at = goal;
    while (prev.get(at)![0] !== state.pos) at = prev.get(at)![0];
    await page.keyboard.press(prev.get(at)![1]);
  }
  throw new Error("Lost in the maze");
}

async function typeWord(page: Page, answer: string, clue: string) {
  await page.getByTestId("cross-clue").filter({ hasText: clue }).click();
  await page.keyboard.type(answer);
}

/** Plays each game to completion with ordinary taps, clicks and typing. */
const SOLVE: Record<Game, (page: Page) => Promise<void>> = {
  async "spin-wheel"(page) {
    const spin = page.getByTestId("wheel-spin");
    while (await spin.count()) {
      await expect(spin).toBeEnabled({ timeout: 15_000 });
      await spin.click();
      await expect(page.getByTestId("wheel-result")).not.toBeEmpty({ timeout: 15_000 });
      if (await page.getByTestId("wheel-result").getByText("romantic").count()) break;
    }
  },
  async "love-quiz"(page) {
    while (!(await page.getByTestId("quiz-final").count())) {
      const question = await page.getByTestId("quiz-question").innerText();
      if (await page.getByTestId("quiz-yes").count()) {
        // "No" is pressed as a tap or key press would; it never moves the quiz on.
        await page.getByTestId("quiz-no").dispatchEvent("click");
        await expect(page.getByTestId("quiz-question")).toHaveText(question);
        await page.getByTestId("quiz-yes").click();
      } else {
        const options = page.getByTestId("quiz-option");
        for (let i = 0; i < (await options.count()) && !(await page.getByTestId("quiz-next").count()); i++) {
          await options.nth(i).click();
        }
      }
      const next = page.getByTestId("quiz-next");
      if (await next.count()) await next.click();
      await expect(page.getByTestId("quiz-question").or(page.getByTestId("quiz-final"))).not.toHaveText(question);
    }
  },
  async newspaper(page) {
    await expect(page.getByTestId("newspaper")).toHaveAttribute("data-landed", "true", { timeout: 5_000 });
    await page.getByTestId("news-insert").click();
    await expect(page.getByTestId("news-note")).toContainText("tucked inside the paper");
  },
  async "escape-room"(page) {
    const object = (name: string) => page.locator(`[data-object="${name}"]`);
    await object("photo-frame").click();
    await page.getByTestId("escape-answer-input").fill("A clock!");
    await page.getByTestId("escape-answer-submit").click();
    await expect(page.getByTestId("escape-note")).toContainText("a tiny heart key");
    // Use the tiny key on the ring box, then turn its dial to 1 2 3.
    await page.locator('[data-item="tiny-key"]').click();
    await object("ring-box").click();
    for (let digit = 0; digit < 3; digit++) {
      for (let n = 0; n <= digit; n++) await page.getByTestId("dial-up").nth(digit).click();
    }
    await page.getByTestId("dial-try").click();
    await expect(object("ring-box")).toHaveAttribute("data-solved", "true");
    await object("record-player").click();
    for (const step of ["One", "Two", "Three"]) await page.getByTestId("order-step").filter({ hasText: step }).click();
    await expect(object("record-player")).toHaveAttribute("data-solved", "true");
    await object("roses").click();
    await page.getByTestId("choice-option").filter({ hasText: "Red" }).click();
    await page.locator('[data-item="key"]').click();
    await object("door").click();
    await page.getByTestId("escape-code-input").fill("214");
    await page.getByTestId("escape-code-submit").click();
    await expect(page.getByTestId("escape-message")).toContainText("behind the door");
  },
  async tarot(page) {
    for (let n = 1; n <= 3; n++) {
      await page.locator("[data-back]").first().click();
      await expect(page.getByTestId("tarot-card")).toHaveCount(n);
    }
  },
  async bouquet(page) {
    const total = await page.locator("[data-flower]").count();
    for (let i = 0; i < total; i++) {
      await page.locator(`[data-flower="${i}"]`).click();
      await expect(page.getByTestId("bouquet-tag")).toBeVisible();
    }
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.getByTestId("bouquet-note")).toBeVisible();
  },
  async crossword(page) {
    for (const [answer, clue] of CROSSWORD) await typeWord(page, answer, clue);
    await expect(page.getByTestId("cross-sentence")).toHaveText("MERRY CHRISTMAS TO THE GIRL WHO STOLE MY HEART FOREVER");
  },
  async "fortune-cookies"(page) {
    const total = await page.locator("[data-cookie]").count();
    for (let n = 1; n <= total; n++) {
      await page.locator("[data-cookie]:not([data-gone])").first().click();
      await expect(page.getByTestId("cookies-left")).toContainText(String(total - n));
    }
    await expect(page.getByTestId("fortune")).toHaveAttribute("data-golden", "true");
  },
  async "whack-a-mole"(page) {
    const final = page.getByTestId("whack-final");
    while (!(await final.count())) {
      const start = page.getByTestId("whack-start");
      if (await start.count()) await start.click();
      const up = page.locator('[data-up][data-kind="photo"], [data-up][data-kind="golden"]');
      try {
        await up.first().waitFor({ timeout: 4_000 });
        await up.first().dispatchEvent("pointerdown", { pointerType: "touch", button: 0 });
      } catch {
        // Nothing to bop right now: a lump of coal, or the end of a round.
      }
    }
  },
  async "password-vault"(page) {
    for (const answer of ["four", "Winter", "mistle toe"]) {
      await page.getByTestId("vault-answer-input").fill(answer);
      await page.getByTestId("vault-answer-submit").click();
    }
    await expect(page.getByTestId("vault-message")).toContainText("inside the vault");
  },
  async "guess-word"(page) {
    await page.getByTestId("guess-input").fill("candle");
    await page.getByTestId("guess-submit").click();
    await expect(page.getByTestId("guess-reveal")).toBeVisible();
  },
  async "word-search"(page) {
    for (const word of ["SNOW", "CANDLE", "GIFT", "STAR", "BELL", "HEART"]) {
      const [from, to] = (await findInGrid(page, word))[0]!;
      await page.locator(`[data-cell="${from}"]`).click();
      await page.locator(`[data-cell="${to}"]`).click();
      await expect(page.getByTestId("search-word").filter({ hasText: new RegExp(`^${word}$`) })).toHaveAttribute("data-found", "true");
    }
    await expect(page.getByTestId("search-secret")).toContainText("Sample secret");
  },
  async "decode-thoughts"(page) {
    await page.getByTestId("decode-answer-input").fill("I");
    await page.getByTestId("decode-answer-submit").click();
    // A tapped letter can be taken back, and a wrong word clears itself.
    await page.locator('[data-testid=decode-tile][data-letter="N"]').click();
    await page.getByRole("button", { name: "Take back N" }).click();
    for (const letter of "WONS") await page.locator(`[data-testid=decode-tile][data-letter="${letter}"]:enabled`).first().click();
    await onlyALine(page);
    await expect(page.locator("[data-testid=decode-tile]:enabled")).toHaveCount(4);
    for (const letter of "SNOW") await page.locator(`[data-testid=decode-tile][data-letter="${letter}"]:enabled`).first().click();
    await expect(page.getByTestId("ouch")).toBeEmpty();
    await expect(page.getByTestId("decode-photo")).toHaveAttribute("src", /fixture-memory-a\.png/);
    await page.getByTestId("decode-answer-input").fill("tea");
    await page.getByTestId("decode-answer-submit").click();
    await expect(page.getByTestId("decode-sentence")).toHaveText(/I\s*like\s*snow\s*and\s*tea/);
  },
  async "wish-stars"(page) {
    const stars = page.locator('[data-testid=wish-spot][data-kind="star"]');
    const total = await stars.count();
    // The stars twinkle without end, so they're tapped without waiting for them to keep still.
    for (let i = 0; i < total; i++) await stars.nth(i).dispatchEvent("click");
    await expect(page.getByTestId("wish-ending")).toBeVisible();
  },
  async constellations(page) {
    for (let n = 0; n < 2; n++) {
      // Hint sketches the shape for a moment: join the stars along it.
      await page.getByRole("button", { name: "Hint" }).click();
      const lines = await page.locator("[data-peek]").evaluateAll((els) =>
        els.map((l) => ["x1", "y1", "x2", "y2"].map((a) => Number(l.getAttribute(a)))),
      );
      expect(lines.length).toBeGreaterThan(0);
      const stars = await page.locator("[data-star]").evaluateAll((els) =>
        els.map((g) => {
          const m = /translate\(([-\d.e]+) ([-\d.e]+)\)/.exec(g.getAttribute("transform")!)!;
          return [Number(m[1]), Number(m[2])];
        }),
      );
      const at = (x: number, y: number) => stars.findIndex(([sx, sy]) => Math.hypot(sx! - x, sy! - y) < 0.5);
      for (const [x1, y1, x2, y2] of lines) {
        const a = page.locator(`[data-star="${at(x1!, y1!)}"]`);
        const b = page.locator(`[data-star="${at(x2!, y2!)}"]`);
        // Start fresh from `a`: if a star is selected, tap it again to let go.
        const selected = page.locator("[data-star][data-selected]");
        if (await selected.count()) await selected.click();
        await a.click();
        await b.click();
      }
      await expect(page.getByTestId("stars-reveal")).toBeVisible();
      if (n === 0) await page.getByTestId("stars-next").click();
    }
    await expect(page.getByTestId("stars-reveal")).toContainText("The Sample Heart");
  },
  async maze(page) {
    await walkMaze(page);
    await expect(page.getByTestId("maze-news")).toContainText("neutral ending");
  },
  async "flip-book"(page) {
    while (await page.getByTestId("flip-next").count()) await page.getByTestId("flip-next").click();
    await page.getByTestId("flip-seal").click();
    await expect(page.getByTestId("flip-message")).toContainText("sealed sample message");
  },
  async "find-it"(page) {
    for (const [x, y] of FIND_IT) await tapRoom(page, x, y);
    await expect(page.getByTestId("find-ring")).toHaveCount(4);
  },
};

for (const game of GAMES) {
  test.describe(game, () => {
    if (game === "spin-wheel") test.slow(); // four full spins, twice
    if (game === "whack-a-mole") test.slow(); // two rounds, twice

    test("completes, replays, and records the completion", async ({ page }) => {
      const errors = await open(page, game);
      await SOLVE[game](page);
      await expect(done(page)).toBeVisible({ timeout: 10_000 });
      await expect(page.getByTestId("preview-log")).toContainText(`completed ${game}`);

      await page.getByRole("button", { name: "Play again" }).click();
      await expect(done(page)).toHaveCount(0);
      await SOLVE[game](page);
      await expect(done(page)).toBeVisible({ timeout: 10_000 });
      await expect(page.getByTestId("preview-log").locator("li")).toHaveCount(2);

      await page.getByRole("button", { name: "Read your message" }).click();
      await expect(page.getByTestId("preview-message")).toBeVisible();
      expect(errors).toEqual([]);
    });

    test("completes with reduced motion", async ({ page }) => {
      const errors = await open(page, game, "&reduced=1");
      await SOLVE[game](page);
      await expect(done(page)).toBeVisible({ timeout: 10_000 });
      expect(errors).toEqual([]);
    });

    test("can be skipped straight to the message", async ({ page }) => {
      if (SKIP_LATE.includes(game)) {
        // Skip appears only after three minutes of play.
        await page.clock.install();
        await open(page, game, "&reduced=1");
        await expect(page.getByRole("button", { name: "Skip to message" })).toHaveCount(0);
        await page.clock.runFor(2 * 60 * 1000);
        await expect(page.getByRole("button", { name: "Skip to message" })).toHaveCount(0);
        await page.clock.runFor(60 * 1000 + 500);
      } else {
        await open(page, game);
      }
      await page.getByRole("button", { name: "Skip to message" }).click();
      await expect(page.getByTestId("preview-message")).toBeVisible();
      await expect(page.getByTestId("preview-log")).toContainText(`skipped ${game}`);
    });

    test("fits the screen with comfortable targets in every theme", async ({ page }) => {
      for (const theme of THEMES) {
        await open(page, game, `&theme=${theme}&reduced=1`);
        await expect(page.locator(`div[data-theme="${theme}"]`)).toBeVisible();
        const layout = await page.evaluate(() => {
          const game = document.querySelector("[data-testid=extra-game]")!;
          const shown = (el: Element) => el.getClientRects().length && getComputedStyle(el).opacity !== "0";
          const targets = [...game.querySelectorAll<HTMLElement>("button, [role=button], input")].filter(shown);
          const sizes = targets.map((b) => b.getBoundingClientRect()).map((r) => Math.min(r.width, r.height));
          const texts = [...game.querySelectorAll<HTMLElement>("p, li, label, button")].filter(shown);
          return {
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            smallestTarget: Math.min(...sizes),
            smallestText: Math.min(...texts.map((e) => parseFloat(getComputedStyle(e).fontSize))),
          };
        });
        expect(layout.overflow, theme).toBeLessThanOrEqual(0);
        expect(layout.smallestTarget, theme).toBeGreaterThanOrEqual(44);
        expect(layout.smallestText, theme).toBeGreaterThanOrEqual(13);
      }
    });
  });
}

test.describe("details", () => {
  test("the wheel lands on the slices in order, removes each, and never lands on a decoy", async ({ page }) => {
    await open(page, "spin-wheel", "&reduced=1");
    await expect(page.locator("[data-slice]")).toHaveCount(8);
    for (const [n, label] of ["Socks", "Dishes", "A song", "Forever"].entries()) {
      await expect(page.getByTestId("wheel-spin")).toBeEnabled({ timeout: 10_000 });
      await page.getByTestId("wheel-spin").click();
      await expect(page.getByTestId("wheel-result")).toContainText(`It landed on: ${label}`, { timeout: 10_000 });
      if (n < 3) await expect(page.locator("[data-slice]")).toHaveCount(7 - n, { timeout: 10_000 });
    }
    await expect(page.locator("[data-decoy]")).toHaveCount(4);
    await expect(done(page)).toBeVisible({ timeout: 10_000 });
  });

  test("the quiz's No never answers, whatever it does instead", async ({ page }) => {
    await open(page, "love-quiz");
    await page.getByTestId("quiz-option").first().click();
    await page.getByTestId("quiz-next").click();
    // Run: it jumps somewhere else each time.
    const no = page.getByTestId("quiz-no");
    for (let i = 0; i < 4; i++) await no.dispatchEvent("click");
    await expect(page.getByTestId("game-progress")).toHaveText("Question 2 of 6");
    await expect(page.getByTestId("quiz-feedback")).toHaveText("That button seems to be broken.");
    await page.getByTestId("quiz-yes").click();
    // A wrong option is crossed out; the right one moves on.
    await page.getByTestId("quiz-option").first().click();
    await expect(page.getByTestId("quiz-option").first()).toHaveAttribute("data-state", "tried");
    await expect(page.getByTestId("quiz-next")).toHaveCount(0);
    await page.getByTestId("quiz-option").nth(1).click();
    await page.getByTestId("quiz-next").click();
    // Plead: it begs, then turns into a Yes.
    await no.click();
    await expect(no).toHaveText("Are you sure?");
    await no.click();
    await no.click();
    await expect(page.getByTestId("game-progress")).toHaveText("Question 4 of 6");
    await no.click(); // now it says yes
    await expect(page.getByTestId("game-progress")).toHaveText("Question 5 of 6");
  });

  test("the escape room answers a wrong answer or a wrong item with a line, and keeps locked things locked", async ({ page }) => {
    await open(page, "escape-room");
    await page.locator('[data-object="ring-box"]').press("Enter");
    await expect(page.getByTestId("escape-locked")).toBeVisible();
    await page.locator('[data-object="photo-frame"]').press("Enter");
    await page.getByTestId("escape-answer-input").fill("teapot");
    await page.getByTestId("escape-answer-submit").click();
    await onlyALine(page);
    await page.getByRole("button", { name: "Clue" }).click();
    await expect(page.getByTestId("escape-answer-clue")).toContainText("Look at the wall.");
    await page.getByTestId("escape-answer-input").fill("clock");
    await page.getByTestId("escape-answer-submit").click();
    // The tiny key doesn't open the door.
    await page.locator('[data-item="tiny-key"]').click();
    await page.locator('[data-object="door"]').click();
    await expect(page.getByTestId("ouch")).toContainText("doesn't go there");
    await expect(page.getByTestId("escape-panel")).toContainText("needs something first");
    await page.getByTestId("escape-back").click();
    await expect(page.locator('[data-object="door"]')).toBeFocused();
  });

  test("the vault adds a penalty lock and takes a heart for a wrong answer, and relocks when out of hearts", async ({ page }) => {
    await open(page, "password-vault");
    await expect(page.getByTestId("vault-lamp")).toHaveCount(3);
    await page.getByTestId("vault-answer-input").fill("5");
    await page.getByTestId("vault-answer-submit").click();
    await expect(page.getByTestId("vault-lamp")).toHaveCount(4);
    expect(await hearts(page)).toBe(2);
    await page.getByTestId("vault-answer-input").fill("4");
    await page.getByTestId("vault-answer-submit").click();
    await expect(page.getByTestId("vault-step")).toContainText("Penalty lock");
    await page.getByTestId("vault-answer-input").fill("yes");
    await page.getByTestId("vault-answer-submit").click();
    await expect(page.locator("[data-on]")).toHaveCount(2);
    // The only penalty is used up: wrong answers now just cost hearts.
    for (let i = 0; i < 2; i++) {
      await page.getByTestId("vault-answer-input").fill("summer");
      await page.getByTestId("vault-answer-submit").click();
    }
    await expect(page.getByTestId("out-of-hearts")).toBeVisible();
    await page.getByTestId("try-again").click();
    await expect(page.getByTestId("vault-step")).toHaveText("Lock 1 of 2");
    expect(await hearts(page)).toBe(3);
  });

  test("the crossword checks letters and fills the sentence word by word", async ({ page }) => {
    await open(page, "crossword");
    await typeWord(page, "MERRY", "Jolly");
    await typeWord(page, "GIRQ", "Young woman");
    await page.getByTestId("cross-check").click();
    await expect(page.locator("[data-wrong]")).toHaveCount(1);
    await expect(page.getByTestId("cross-sentence")).toContainText("MERRY");
    await expect(page.getByTestId("cross-sentence")).not.toContainText("GIRL");
    await page.keyboard.press("Backspace");
    await page.keyboard.type("L");
    await expect(page.locator("[data-wrong]")).toHaveCount(0);
    await expect(page.getByTestId("cross-sentence")).toContainText("GIRL");
    await expect(page.getByTestId("game-progress")).toHaveText("2 of 10 words");
    await page.getByTestId("cross-hint").click();
    await expect(page.locator("[data-cell] span:last-child:not(:empty)")).toHaveCount(10);
  });

  test("whack-a-mole: misses do nothing, bops score and collect messages", async ({ page }) => {
    await open(page, "whack-a-mole");
    await page.getByTestId("whack-start").click();
    await page.locator("[data-up]").first().waitFor();
    await page.locator("[data-testid=whack-hole]:not([data-up])").first().dispatchEvent("pointerdown", { pointerType: "touch" });
    await expect(page.getByTestId("game-progress")).toHaveText("0 of 4 found");
    const photo = page.locator('[data-up][data-kind="photo"]');
    await photo.first().waitFor({ timeout: 15_000 });
    await photo.first().dispatchEvent("pointerdown", { pointerType: "touch" });
    await expect(page.getByTestId("game-progress")).toHaveText("1 of 4 found");
    await expect(page.getByTestId("whack-score")).toHaveText(/^[1-9]\d* points$/);
    await expect(page.getByTestId("whack-toast")).toContainText("message");
  });

  test("whack-a-mole: a custom decoy pops up as its picture, and bopping it says its own line", async ({ page }) => {
    await page.addInitScript(() => (Math.random = () => 0.1)); // a decoy every time, before the hearts run out
    await open(page, "whack-a-mole");
    await page.getByTestId("whack-start").click();
    const decoy = page.locator('[data-up][data-kind="coal"]');
    await decoy.first().waitFor({ timeout: 30_000 });
    await expect(decoy.first()).toHaveAttribute("aria-label", "A sample decoy");
    await expect(decoy.first().locator("[data-custom] img")).toHaveCount(1);
    await decoy.first().dispatchEvent("pointerdown", { pointerType: "touch" });
    await expect(page.getByTestId("ouch")).toContainText("sample decoy");
  });

  test("the newspaper's stop-press note opens and folds away, and the paper stays readable", async ({ page }) => {
    await open(page, "newspaper", "&reduced=1");
    await page.getByTestId("news-insert").click();
    await expect(page.getByTestId("news-note")).toBeVisible();
    await expect(done(page)).toBeVisible();
    await page.getByRole("button", { name: "Fold the note away" }).click();
    await expect(page.getByTestId("news-note")).toHaveCount(0);
    await expect(page.getByTestId("news-insert")).toBeFocused();
  });

  test("wrong guesses get a line and never run out; the board grows past six rows", async ({ page }) => {
    await open(page, "guess-word", "&reduced=1");
    await page.getByTestId("guess-input").fill("cradle");
    await page.getByTestId("guess-submit").click();
    await onlyALine(page);
    await expect(page.getByTestId("guess-row").first().locator("[data-mark=right]")).toHaveCount(4);
    for (let i = 0; i < 6; i++) {
      await page.getByTestId("guess-input").fill("zzzzzz");
      await page.getByTestId("guess-submit").click();
    }
    await expect(page.getByTestId("out-of-hearts")).toHaveCount(0);
    await expect(page.getByTestId("guess-row")).toHaveCount(8);
    await page.getByTestId("guess-input").fill("candle");
    await page.getByTestId("guess-submit").click();
    await expect(page.getByTestId("guess-reveal")).toBeVisible();
  });

  test("the word search answers a line that isn't a word with a funny line", async ({ page }) => {
    await open(page, "word-search", "&reduced=1");
    await page.locator('[data-cell="0"]').click();
    await page.locator('[data-cell="1"]').click();
    // Two letters side by side are never one of the fixture's words.
    await onlyALine(page);
  });

  test("a fake star gets a line and a real one leaves its wish", async ({ page }) => {
    await open(page, "wish-stars", "&reduced=1");
    await page.locator("[data-testid=wish-spot]:not([data-kind=star])").first().dispatchEvent("click");
    await onlyALine(page);
    await page.locator('[data-testid=wish-spot][data-kind="star"]').first().dispatchEvent("click");
    await expect(page.getByTestId("wish-text")).toContainText("A sample wish");
    await expect(page.getByTestId("game-progress")).toHaveText("1 of 4 wishes");
  });

  test("a wrong decode gets a funny line", async ({ page }) => {
    await open(page, "decode-thoughts", "&reduced=1");
    await page.getByTestId("decode-answer-input").fill("you");
    await page.getByTestId("decode-answer-submit").click();
    await onlyALine(page);
  });

  test("a line between stars that don't belong together gets a funny line", async ({ page }) => {
    await open(page, "constellations", "&reduced=1");
    await page.getByRole("button", { name: "Hint" }).click();
    const linked = await page.locator("[data-peek]").evaluateAll((els) =>
      els.flatMap((l) => [`${l.getAttribute("x1")},${l.getAttribute("y1")}`, `${l.getAttribute("x2")},${l.getAttribute("y2")}`]),
    );
    const stars = await page.locator("[data-star]").evaluateAll((els) => els.map((g) => /translate\(([-\d.e]+) ([-\d.e]+)\)/.exec(g.getAttribute("transform")!)!.slice(1).join(",")));
    // A filler star is on no line of the shape.
    const filler = stars.findIndex((s) => !linked.includes(s));
    expect(filler).toBeGreaterThanOrEqual(0);
    const other = filler === 0 ? 1 : 0;
    await page.locator(`[data-star="${other}"]`).click();
    await page.locator(`[data-star="${filler}"]`).click();
    await onlyALine(page);
  });

  test("find-it at Christmas: a dense portrait room, look-alikes get a line, zoom has three steps, and everything can be found", async ({ page }) => {
    await page.goto("/dev/extra-games?game=fixtures/25-find-it-christmas&reduced=1");
    await expect(page.getByTestId("extra-game")).toHaveAttribute("data-game", "find-it");
    await expect(page.getByTestId("game-loading")).toHaveCount(0, { timeout: 15_000 });
    const room = page.getByTestId("find-room");
    await expect(room).toHaveAttribute("viewBox", "0 0 400 600");
    expect(await room.locator("[data-thing]").count()).toBeGreaterThanOrEqual(150);
    await expect(page.getByTestId("find-item")).toHaveCount(6);
    /** Taps the middle of a thing, whatever is drawn on top of it. */
    const tap = async (id: string) => {
      const thing = room.locator(`[data-thing="${id}"]`);
      await thing.scrollIntoViewIfNeeded();
      const box = (await thing.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    };
    await tap("gift-mini");
    await expect(page.getByTestId("ouch")).toContainText("ring box");
    // Zoom: in, in more, and back out.
    const zoom = page.getByTestId("find-zoom");
    await expect(zoom).toHaveText("Zoom in");
    await zoom.click();
    await expect(zoom).toHaveText("Zoom in more");
    await zoom.click();
    await expect(zoom).toHaveText("Zoom out");
    await zoom.click();
    await expect(zoom).toHaveText("Zoom in");
    for (const id of ["ring-box", "gold-heart", "earring", "key", "heart-cookie", "lonely-mitten"]) await tap(id);
    await expect(page.getByTestId("find-ring")).toHaveCount(6);
    await expect(page.getByTestId("find-line")).not.toBeEmpty();
    await expect(page.getByTestId("extra-game-done")).toBeVisible({ timeout: 10_000 });
  });

  test("find-it: a look-alike gets a funny line, furniture answers back, and Hint gives a clue without highlighting", async ({ page }) => {
    await open(page, "find-it", "&reduced=1");
    await tapRoom(page, 75, 161); // the plain mug
    await onlyALine(page);
    await tapRoom(page, 349, 190); // the dresser
    await expect(page.getByTestId("find-line")).toContainText("dresser");
    await page.getByRole("button", { name: "Hint" }).click();
    await expect(page.getByTestId("find-clue")).not.toBeEmpty();
    await expect(page.getByTestId("find-ring")).toHaveCount(0);
    await page.getByTestId("find-zoom").click();
    await tapRoom(page, 226, 160); // the teddy, zoomed in
    await expect(page.getByTestId("find-ring")).toHaveCount(1);
  });

  test("the maze's finale: blocked doors only get a line, the passable one lets you through", async ({ page }) => {
    await open(page, "maze", "&reduced=1");
    const board = page.getByTestId("maze-board");
    await expect(page.getByTestId("maze-blocker")).toHaveCount(4);
    const blocked = (await board.getAttribute("data-blocked"))!.split(",").map(Number);
    expect(blocked).toHaveLength(3);
    // Walk up to the outside of a blocked door and try to step in: a line, and no move.
    await walkMaze(page, (s) => outsideBlockedDoor(s)[0]);
    const at = await board.getAttribute("data-pos");
    const state = await board.evaluate((el: SVGElement) => ({
      open: el.dataset.open!.split(",").map(Number),
      cols: Number(el.dataset.cols),
      pos: Number(el.dataset.pos),
      goal: Number(el.dataset.goal),
      blocked: el.dataset.blocked!.split(",").map(Number),
      room: el.dataset.room!.split(",").map(Number),
    }));
    await page.keyboard.press(outsideBlockedDoor(state)[1]);
    await expect(page.getByTestId("ouch")).not.toBeEmpty();
    await expect(board).toHaveAttribute("data-pos", at!);
    // The passable door gives way.
    await walkMaze(page);
    await expect(page.locator("[data-testid=maze-blocker][data-open]")).toHaveCount(1);
  });

  test("the maze's gate objects can't be avoided", async ({ page }) => {
    await open(page, "maze", "&reduced=1");
    await walkMaze(page);
    await expect(page.getByTestId("maze-board")).toHaveAttribute("data-passed", "2");
  });

  test("the flip book turns back and forth and stays readable once the seal is broken", async ({ page }) => {
    await open(page, "flip-book", "&reduced=1");
    await page.getByTestId("flip-next").click();
    await expect(page.getByTestId("flip-page-no")).toHaveText("Pages 1–2 of 4");
    // Both sides show, and a page can hold several things.
    await expect(page.getByTestId("flip-page")).toHaveCount(2);
    await expect(page.getByTestId("flip-photo")).toHaveCount(3);
    await expect(page.getByText("A sample handwritten note.")).toBeVisible();
    await page.getByTestId("flip-book").press("ArrowRight");
    await expect(page.getByTestId("flip-page-no")).toHaveText("Pages 3–4 of 4");
    await page.getByTestId("flip-prev").click();
    await expect(page.getByTestId("flip-page-no")).toHaveText("Pages 1–2 of 4");
    for (let i = 0; i < 2; i++) await page.getByTestId("flip-next").click();
    await expect(page.getByTestId("flip-next")).toHaveCount(0);
    await page.getByTestId("flip-seal").click();
    await expect(done(page)).toBeVisible();
    await page.getByTestId("flip-prev").click();
    await expect(page.getByTestId("flip-page-no")).toHaveText("Pages 3–4 of 4");
  });

  test("the flip book's music starts with the cover, waits for a song, and can be turned off", async ({ page }) => {
    await page.route("https://www.youtube-nocookie.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<html></html>" }));
    await open(page, "flip-book", "&reduced=1");
    const paused = () => page.getByTestId("flip-music").evaluate((a: HTMLAudioElement) => a.paused);
    expect(await paused()).toBe(true);
    await expect(page.getByTestId("flip-music-toggle")).toHaveCount(0);
    await page.getByTestId("flip-next").click();
    await expect.poll(paused).toBe(false);
    await page.getByTestId("flip-next").click();
    expect(await paused()).toBe(false);
    await page.getByTestId("flip-song").click();
    await expect.poll(paused).toBe(true);
    await page.getByTestId("flip-player-close").click();
    await expect.poll(paused).toBe(false);
    await page.getByRole("button", { name: "Turn the music off" }).click();
    await expect.poll(paused).toBe(true);
    await page.getByTestId("flip-next").click();
    expect(await paused()).toBe(true);
    await page.getByRole("button", { name: "Turn the music on" }).click();
    await expect.poll(paused).toBe(false);
  });

  test("the flip book plays a song in a visible YouTube player, and a photo can be looked at closely", async ({ page }) => {
    await page.route("https://www.youtube-nocookie.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<html></html>" }));
    await open(page, "flip-book", "&reduced=1");
    for (let i = 0; i < 2; i++) await page.getByTestId("flip-next").click();
    await page.getByTestId("flip-song").click();
    const frame = page.getByTestId("flip-player").locator("iframe");
    await expect(frame).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/M7lc1UVf-VE\?autoplay=1.*&start=5$/);
    await page.getByTestId("flip-player-close").click();
    await expect(page.getByTestId("flip-player")).toHaveCount(0);
    await page.getByRole("button", { name: "Look closer: Sample photo" }).click();
    await expect(page.getByRole("dialog", { name: "Sample photo" })).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Sample photo" })).toHaveCount(0);
  });

  test("tarot draws a full spread and an ending, and replay draws again", async ({ page }) => {
    await open(page, "tarot", "&reduced=1");
    for (let n = 1; n <= 3; n++) await page.locator("[data-back]").first().click();
    await expect(page.getByTestId("tarot-ending")).not.toBeEmpty();
    await expect(done(page)).toBeVisible();
    await page.getByRole("button", { name: "Play again" }).click();
    await expect(page.getByTestId("tarot-card")).toHaveCount(0);
  });
});
