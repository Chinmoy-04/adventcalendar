import { z } from "zod";
import { layoutCrossword } from "@/lib/games/extra-logic-more";
import { livesField } from "./extra-games-new";
import { photoFileSchema } from "./media-files";

/**
 * The ten later extra games: field rules and default wording. extra-games.ts
 * composes these into full schemas (adding `type`, `title`, `intro`, `text`).
 */

export const MORE_TEXT = {
  spinWheelIntro: "Spin the wheel. It is completely, totally random.",
  wheelSpin: "Spin",
  wheelSpinning: "Spinning…",
  wheelLeft: "{left} left on the wheel",
  wheelLanded: "It landed on: {label}",

  loveQuizIntro: "A few very important questions. Answer honestly.",
  quizProgress: "Question {n} of {total}",
  quizYes: "Yes",
  quizNo: "No",
  quizNext: "Next question",
  quizTryAgain: "Hmm, try again.",
  quizNoNope: "That button seems to be broken.",

  newspaperIntro: "Hot off the press.",
  newsOpenInsert: "Open the stop-press note",
  newsCloseInsert: "Fold the note away",
  newsPhoto: "Photo",

  escapeRoomIntro: "A room full of us. Solve what you can, pocket what you find, and use it.",
  escapeAnswer: "Your answer",
  escapeCheck: "Check",
  escapeClue: "Clue",
  escapeNotQuite: "Not quite.",
  escapeSolved: "Solved!",
  escapeReward: "A number glows: {reward}",
  escapeFound: "{found} of {total} solved",
  escapeBack: "Back to the room",
  escapeDoor: "The door",
  escapeDoorPrompt: "The door is locked. It wants a code.",
  escapeDoorNeeds: "The door won't budge. It needs something first.",
  escapeCode: "Door code",
  escapeOpen: "Open the door",
  escapePocket: "Your pocket",
  escapeHold: "Hold {item}",
  escapeHolding: "Holding {item}. Tap where it goes.",
  escapeLocked: "It's locked. Something must open this.",
  escapeUsed: "You used {item}.",
  escapeWrongItem: "That doesn't go there.",
  escapeGot: "You found {item}!",
  escapeDigit: "Digit {n}",
  escapeDigitUp: "Digit {n} up",
  escapeDigitDown: "Digit {n} down",
  escapeTry: "Try it",
  escapeOrderReset: "Start again",
  escapeOrderSoFar: "So far",

  tarotIntro: "Draw the cards. The cards are never wrong.",
  tarotDeck: "The deck",
  tarotDraw: "Draw card {n}",
  tarotDrawn: "{drawn} of {total} cards drawn",
  tarotVerdict: "The cards have spoken",

  bouquetIntro: "Every flower here means something. Tap one.",
  bouquetRead: "{read} of {total} flowers read",
  bouquetFlower: "{flower}: read its tag",
  bouquetMeans: "Means",
  bouquetClose: "Close",

  crosswordIntro: "Fill the grid. The answers, in order, make a sentence.",
  crossAcross: "Across",
  crossDown: "Down",
  crossCheck: "Check",
  crossHint: "Fill a letter",
  crossProgress: "{done} of {total} words",
  crossCell: "Row {row}, column {col}",
  crossSentence: "The sentence so far",

  fortuneIntro: "Take a cookie. Then take another.",
  fortuneCookie: "Crack a cookie",
  fortuneLeft: "{left} cookies left",
  fortuneLucky: "Lucky numbers: {numbers}",

  whackIntro: "Bop every face that pops up before it ducks away. Don't bop the coal. It gets faster.",
  whackStart: "Start",
  whackNextRound: "Start round {n}",
  whackRound: "Round {n} of {total}",
  whackProgress: "{hit} of {total} found",
  whackScore: "{score} points",
  whackStreak: "Streak ×{n}",
  whackHole: "Hole {n}",
  whackPhoto: "Bop {alt}",
  whackGolden: "Bop the golden heart",
  whackDecoy: "A lump of coal",
  whackFound: "Messages found",
  whackMissed: "Missed!",
  whackFinal: "Final score: {score}",

  vaultIntro: "Answer every question to open the vault.",
  vaultLayer: "Lock {n} of {total}",
  vaultPassword: "Final lock: the password",
  vaultAnswer: "Your answer",
  vaultUnlock: "Unlock",
  vaultClue: "Clue",
  vaultNotQuite: "Wrong. That costs a heart.",
  vaultPenalty: "Penalty lock",
  vaultAdded: "Wrong! The vault added another lock.",
} as const;

const line = z.string().trim().min(1);
const answers = z.array(line).min(1, "Give at least one accepted answer").max(8);

// ───────── Spin the wheel ─────────

export const spinWheelFields = {
  slices: z
    .array(
      z.strictObject({
        label: line.max(24, "Keep slice labels under 24 characters"),
        result: line.max(400),
      }),
    )
    .min(1, "Use at least 1 slice")
    .max(10, "Use at most 10 slices"),
  /** Extra labels that fill the wheel but never win. */
  decoys: z.array(line.max(24, "Keep decoy labels under 24 characters")).max(6, "Use at most 6 decoys").default([]),
  /** Each spin nearly stops on the slice before the winner, then just creeps over onto it. */
  suspense: z.boolean().default(false),
};

export function checkSpinWheel(c: { slices: unknown[]; decoys: unknown[] }, ctx: z.core.$RefinementCtx) {
  if (c.slices.length + c.decoys.length < 3) {
    ctx.addIssue({ code: "custom", path: ["slices"], message: "Use at least 3 slices and decoys together" });
  }
}

// ───────── Love quiz ─────────

export const QUIZ_NO_MODES = ["run", "plead", "shrink", "same"] as const;

const choiceQuestion = z
  .strictObject({
    kind: z.literal("choice"),
    question: line,
    options: z
      .array(z.strictObject({ label: line.max(60), reply: line.optional() }))
      .min(2, "Give at least 2 options")
      .max(4, "Give at most 4 options"),
    correct: z.int().min(0).optional(),
  })
  .refine((q) => q.correct === undefined || q.correct < q.options.length, {
    message: "`correct` must be the number of an option, counting from 0",
    path: ["correct"],
  });

const yesNoQuestion = z.strictObject({
  kind: z.literal("yes-no"),
  question: line,
  no: z.enum(QUIZ_NO_MODES).default("run"),
  pleas: z
    .array(line.max(40))
    .min(1)
    .max(8)
    .default(["Are you sure?", "Really sure?", "Think again!", "Last chance…", "Fine. Yes then."]),
  yesReply: line.optional(),
});

export const loveQuizFields = {
  questions: z
    .array(z.discriminatedUnion("kind", [choiceQuestion, yesNoQuestion]))
    .min(3, "Ask at least 3 questions")
    .max(12, "Ask at most 12 questions"),
  final: z.strictObject({ title: line, message: line.max(2000) }),
};

// ───────── Newspaper ─────────

export const newspaperFields = {
  masthead: line.max(40).default("The Daily Mistletoe"),
  edition: line.max(40).default("Special Christmas edition"),
  price: line.max(20).default("Priceless"),
  date: line.max(40).optional(),
  headline: line.max(80),
  subhead: line.max(160).optional(),
  articles: z
    .array(z.strictObject({ headline: line.max(80), body: line.max(1500) }))
    .min(1, "Write at least 1 article")
    .max(3, "Write at most 3 articles"),
  photo: z
    .strictObject({
      file: photoFileSchema,
      alt: z.string().trim().min(1, "Describe the photo for screen readers"),
      caption: line.max(120).optional(),
    })
    .optional(),
  stopPress: z.strictObject({
    title: line.max(40).default("Stop press"),
    message: line.max(1500),
  }),
};

// ───────── Escape room ─────────

/** The love room's furniture. Each holds a puzzle only if the config puts one there. */
export const ROOM_OBJECTS = [
  "record-player",
  "music-box",
  "photo-frame",
  "ring-box",
  "perfume",
  "diary",
  "roses",
  "letters",
  "teddy",
] as const;
export type RoomObject = (typeof ROOM_OBJECTS)[number];

/** How each room object is named to screen readers and in its puzzle panel. */
export const ROOM_OBJECT_NAMES: Record<RoomObject, string> = {
  "record-player": "The record player",
  "music-box": "The music box",
  "photo-frame": "The photo frame",
  "ring-box": "The ring box",
  perfume: "The perfume bottle",
  diary: "The diary",
  roses: "The roses",
  letters: "The bundle of letters",
  teddy: "The teddy bear",
};

/** Things a solved puzzle can give, to be used on another object or the door. */
export const ESCAPE_ITEMS = ["key", "tiny-key", "record", "love-note", "gem"] as const;
export type EscapeItem = (typeof ESCAPE_ITEMS)[number];
export const ESCAPE_ITEM_NAMES: Record<EscapeItem, string> = {
  key: "a brass key",
  "tiny-key": "a tiny heart key",
  record: "a love-song record",
  "love-note": "a folded love note",
  gem: "a heart-shaped gem",
};

const lockCommon = {
  object: z.enum(ROOM_OBJECTS),
  prompt: line.max(400),
  clue: line.max(200),
  /** One character of the door code, revealed when solved. */
  reward: z
    .string()
    .regex(/^[A-Za-z0-9]$/, "The reward is one letter or digit")
    .optional(),
  /** Something this puzzle gives when solved. */
  gives: z.enum(ESCAPE_ITEMS).optional(),
  /** Something that must be used on this object before its puzzle opens. */
  needs: z.enum(ESCAPE_ITEMS).optional(),
};

export const ESCAPE_LOCK_KINDS = ["answer", "dial", "order", "choice"] as const;

const answerLock = z.strictObject({ kind: z.literal("answer"), ...lockCommon, answers });
const dialLock = z.strictObject({
  kind: z.literal("dial"),
  ...lockCommon,
  code: z.string().regex(/^\d{3,4}$/, "The dial code is 3 or 4 digits"),
});
const orderLock = z.strictObject({
  kind: z.literal("order"),
  ...lockCommon,
  /** The right order; shown shuffled. */
  steps: z
    .array(line.max(40))
    .min(3, "Use at least 3 steps")
    .max(6, "Use at most 6 steps")
    .refine((steps) => new Set(steps).size === steps.length, "Each step must be different"),
});
const choiceLock = z
  .strictObject({
    kind: z.literal("choice"),
    ...lockCommon,
    options: z.array(line.max(80)).min(2, "Give at least 2 options").max(4, "Give at most 4 options"),
    correct: z.int().min(0),
  })
  .refine((l) => l.correct < l.options.length, {
    message: "`correct` must be the number of an option, counting from 0",
    path: ["correct"],
  });

export const escapeRoomFields = {
  locks: z
    .array(z.discriminatedUnion("kind", [answerLock, dialLock, orderLock, choiceLock]))
    .min(2, "Use at least 2 puzzles")
    .max(9, "Use at most 9 puzzles")
    .refine((locks) => new Set(locks.map((l) => l.object)).size === locks.length, "Each object may be used only once"),
  door: z.strictObject({
    needs: z.enum(ESCAPE_ITEMS).optional(),
    title: line.max(60).optional(),
    message: line.max(2000),
  }),
};

type EscapeShape = {
  locks: { gives?: EscapeItem; needs?: EscapeItem }[];
  door: { needs?: EscapeItem };
};

/** Every item is given once, and the room can be finished: nothing needs an item it can never get. */
export function checkEscapeRoom(c: EscapeShape, ctx: z.core.$RefinementCtx) {
  const givers = new Map<EscapeItem, number>();
  c.locks.forEach((l, i) => {
    if (!l.gives) return;
    if (givers.has(l.gives)) {
      ctx.addIssue({ code: "custom", path: ["locks", i, "gives"], message: `Only one puzzle may give ${l.gives}` });
    }
    givers.set(l.gives, i);
  });
  // Solve whatever can be solved until nothing changes.
  const pocket = new Set<EscapeItem>();
  const solved = new Set<number>();
  for (let changed = true; changed; ) {
    changed = false;
    c.locks.forEach((l, i) => {
      if (solved.has(i) || (l.needs && !pocket.has(l.needs))) return;
      solved.add(i);
      if (l.gives) pocket.add(l.gives);
      changed = true;
    });
  }
  c.locks.forEach((l, i) => {
    if (!solved.has(i) && l.needs) {
      ctx.addIssue({
        code: "custom",
        path: ["locks", i, "needs"],
        message: `Nothing reachable gives ${l.needs}: let another puzzle give it with \`gives: ${l.needs}\``,
      });
    }
  });
  if (c.door.needs && !pocket.has(c.door.needs)) {
    ctx.addIssue({
      code: "custom",
      path: ["door", "needs"],
      message: `Nothing reachable gives ${c.door.needs}: let a puzzle give it with \`gives: ${c.door.needs}\``,
    });
  }
}

// ───────── Tarot ─────────

export const TAROT_SYMBOLS = ["heart", "moon", "sun", "star", "key", "dove", "candle", "rose", "ring", "snowflake"] as const;
export const TAROT_THEMES = ["passion", "comfort", "mischief", "destiny"] as const;
export type TarotTheme = (typeof TAROT_THEMES)[number];

export const tarotFields = {
  reader: line.max(30).default("Madame Mistletoe"),
  greeting: line.max(300).default("Sit, sit. The candle is lit and the cards are restless. Draw when you are ready."),
  /** One card is drawn for each position, at random, from the deck. */
  positions: z.array(line.max(16)).min(1, "Use at least 1 position").max(5, "Use at most 5 positions").default(["Past", "Present", "Future"]),
  /** Your own deck instead of the built-in one. Each card's readings follow the positions; the last is reused. */
  deck: z
    .array(
      z.strictObject({
        name: line.max(28),
        symbol: z.enum(TAROT_SYMBOLS),
        theme: z.enum(TAROT_THEMES),
        readings: z.array(line.max(600)).min(1).max(5),
      }),
    )
    .min(6, "A deck has at least 6 cards")
    .max(30, "A deck has at most 30 cards")
    .optional(),
  /** Your own ending for a reading led by each theme. */
  endings: z.partialRecord(z.enum(TAROT_THEMES), line.max(600)).optional(),
  closing: line.max(600).optional(),
};

// ───────── Bouquet ─────────

export const FLOWER_KINDS = [
  "rose",
  "tulip",
  "sunflower",
  "lily",
  "daisy",
  "peony",
  "carnation",
  "lavender",
  "forget-me-not",
] as const;
export type FlowerKind = (typeof FLOWER_KINDS)[number];

/** Each flower's name and traditional meaning, used unless a config sets its own. */
export const FLOWER_INFO: Record<FlowerKind, { name: string; meaning: string }> = {
  rose: { name: "Rose", meaning: "Love, plain and simple" },
  tulip: { name: "Tulip", meaning: "Perfect, deep love" },
  sunflower: { name: "Sunflower", meaning: "Adoration and loyalty" },
  lily: { name: "Lily", meaning: "Devotion" },
  daisy: { name: "Daisy", meaning: "Innocence and cheer" },
  peony: { name: "Peony", meaning: "A happy life together" },
  carnation: {
    name: "Carnation",
    meaning: "Admiration, and a heart that aches for you",
  },
  lavender: { name: "Lavender", meaning: "Calm and devotion" },
  "forget-me-not": { name: "Forget-me-not", meaning: "True love and memories" },
};

export const FLOWER_COLOURS = ["red", "pink", "white", "yellow", "purple", "blue", "peach"] as const;

export const bouquetFields = {
  flowers: z
    .array(
      z.strictObject({
        flower: z.enum(FLOWER_KINDS),
        colour: z.enum(FLOWER_COLOURS).optional(),
        meaning: line.max(80).optional(),
        message: line.max(400),
      }),
    )
    .min(3, "Use at least 3 flowers")
    .max(9, "Use at most 9 flowers"),
  note: line.max(1000).optional(),
};

// ───────── Crossword ─────────

export const crosswordFields = {
  words: z
    .array(
      z.strictObject({
        answer: z
          .string()
          .trim()
          .regex(/^[A-Za-z]{2,12}$/, "Answers are 2–12 letters, no spaces or punctuation"),
        clue: line.max(160),
      }),
    )
    .min(4, "Use at least 4 words")
    .max(12, "Use at most 12 words"),
  sentence: line.max(400).optional(),
  afterword: line.max(2000).optional(),
};

/** Extra crossword checks: the words must fit one connected grid, and the sentence must name every word. */
export function checkCrossword(c: { words: { answer: string }[]; sentence?: string }, ctx: z.core.$RefinementCtx) {
  if (
    c.words.length >= 4 &&
    c.words.every((w) => /^[A-Za-z]{2,12}$/.test(w.answer)) &&
    !layoutCrossword(c.words.map((w) => w.answer))
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["words"],
      message: "These answers can't all be linked in a 12 × 12 grid. Use answers that share more letters.",
    });
  }
  if (c.sentence) {
    const used = [...c.sentence.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]));
    const missing = c.words.map((_, i) => i + 1).filter((n) => !used.includes(n));
    const unknown = used.filter((n) => n < 1 || n > c.words.length);
    if (missing.length || unknown.length) {
      ctx.addIssue({
        code: "custom",
        path: ["sentence"],
        message: `Use each of {1} to {${c.words.length}} once${missing.length ? `; missing {${missing.join("}, {")}}` : ""}${unknown.length ? `; no word {${unknown.join("}, {")}}` : ""}`,
      });
    }
  }
}

// ───────── Fortune cookies ─────────

export const fortuneCookiesFields = {
  fortunes: z
    .array(z.strictObject({ text: line.max(200), lucky: line.max(40).optional() }))
    .min(3, "Use at least 3 fortunes")
    .max(12, "Use at most 12 fortunes"),
  jarLabel: line.max(24).default("Fortunes"),
};

// ───────── Whack-a-mole ─────────

/** How long a photo stays up in the first round, in ms; each round is faster. */
export const WHACK_SPEEDS = {
  gentle: 1700,
  normal: 1250,
  lively: 900,
} as const;

export const whackAMoleFields = {
  photos: z
    .array(
      z.strictObject({
        file: photoFileSchema,
        alt: z.string().trim().min(1, "Describe the photo for screen readers"),
        /** Shown the first time it is bopped; without one, a bop just shows its points. */
        message: line.max(160).optional(),
      }),
    )
    .min(3, "Use at least 3 photos")
    .max(9, "Use at most 9 photos")
    .refine((photos) => new Set(photos.map((p) => p.file)).size === photos.length, "Each photo may appear only once"),
  speed: z.enum(["gentle", "normal", "lively"]).default("gentle"),
  rounds: z.int().min(1).max(5).default(3),
  /** Lumps of coal that pop up too, and cost a heart when bopped. */
  decoys: z.boolean().default(true),
  /** Your own picture in place of the coal (when `decoys` is on), with its own lines when bopped. */
  decoy: z
    .strictObject({
      file: photoFileSchema,
      alt: z.string().trim().min(1, "Describe the decoy for screen readers"),
      lines: z.array(line.max(160)).min(1).max(6).optional(),
    })
    .optional(),
  lives: livesField(5),
};

// ───────── Password vault ─────────

const penalty = z.strictObject({ question: line.max(300), answers, clue: line.max(200).optional() });

/** Extra locks the vault adds after a wrong answer, used in order, each once. */
export const DEFAULT_PENALTIES: z.input<typeof penalty>[] = [
  { question: "Penalty: type “I love you” three times. No spaces needed. I'm not checking. (I am checking.)", answers: ["iloveyouiloveyouiloveyou"] },
  { question: "Penalty: spell “gorgeous” backwards. It's about you, so it's only fair.", answers: ["suoegrog"] },
  { question: "Penalty: how many of me are there? Choose wisely.", answers: ["1", "one", "just one", "only one"] },
  { question: "Penalty: type the word “sorry”. Then mean it.", answers: ["sorry"] },
  { question: "Penalty: what do you get when you cross a kiss with a hug? Answer in one word, starting with K.", answers: ["kug", "kiss", "kissy", "kugs"], clue: "It's “kug”. I made it up. It's still a penalty." },
];

export const passwordVaultFields = {
  layers: z
    .array(z.strictObject({ question: line.max(300), answers, clue: line.max(200) }))
    .min(1, "Use at least 1 question")
    .max(6, "Use at most 6 questions"),
  password: z.strictObject({ clue: line.max(200), answers }),
  /** Locks added after wrong answers, each once. An empty list adds none. */
  penalties: z.array(penalty).max(8, "Use at most 8 penalty questions").default(DEFAULT_PENALTIES),
  message: z.strictObject({
    title: line.max(60).default("Unlocked"),
    body: line.max(2000),
  }),
  lives: livesField(3),
};
