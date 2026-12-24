import { z } from "zod";
import {
  bouquetFields,
  checkCrossword,
  checkEscapeRoom,
  crosswordFields,
  escapeRoomFields,
  fortuneCookiesFields,
  loveQuizFields,
  newspaperFields,
  passwordVaultFields,
  checkSpinWheel,
  spinWheelFields,
  tarotFields,
  whackAMoleFields,
} from "./extra-games-more";
import {
  checkFindIt,
  checkMaze,
  checkWordSearch,
  constellationsFields,
  decodeThoughtsFields,
  findItFields,
  flipBookFields,
  guessWordFields,
  mazeFields,
  wishStarsFields,
  wordSearchFields,
} from "./extra-games-new";
import { audioFileSchema, photoFileSchema, photoRefSchema } from "./media-files";

/** The six reusable activity types. A day without `game` is message-only. */
export const GAME_TYPES = ["memory", "trivia", "word", "hidden", "picture", "tree"] as const;
export type GameType = (typeof GAME_TYPES)[number];

/** Built-in, original Christmas illustrations usable when no personal photo is supplied. */
export const ILLUSTRATION_IDS = [
  "heart-ornament",
  "candle",
  "gift",
  "snowflake",
  "dove",
  "heart-tree",
  "bell",
  "mistletoe",
  "winter-village",
] as const;
export const illustrationIdSchema = z.enum(ILLUSTRATION_IDS);

export { AUDIO_EXTENSIONS, PHOTO_EXTENSIONS, audioFileSchema, photoFileSchema, photoRefSchema } from "./media-files";

const gameCommon = {
  title: z.string().trim().min(1).optional(),
  intro: z.string().trim().min(1).optional(),
};

/** Memory matching: four pairs, each a personal photo or an included illustration. No move limit. */
export const memoryCardSchema = z.union([
  photoRefSchema,
  z.strictObject({ illustration: illustrationIdSchema }),
]);
export const memoryGameSchema = z.strictObject({
  type: z.literal("memory"),
  ...gameCommon,
  cards: z.array(memoryCardSchema).length(4, "Memory matching needs exactly 4 cards (4 pairs)"),
});

/** Trivia: three multiple-choice questions with gentle feedback and optional hints. */
export const triviaQuestionSchema = z
  .strictObject({
    question: z.string().trim().min(1),
    options: z.array(z.string().trim().min(1)).min(2).max(4),
    answer: z.number().int().min(0),
    hint: z.string().trim().min(1).optional(),
  })
  .refine((q) => q.answer < q.options.length, {
    message: "answer must be the index (starting at 0) of one of the options",
    path: ["answer"],
  });
export const triviaGameSchema = z.strictObject({
  type: z.literal("trivia"),
  ...gameCommon,
  questions: z.array(triviaQuestionSchema).length(3, "Trivia needs exactly 3 questions"),
  /** false hides Skip to message: the message opens only once every answer is right. */
  skippable: z.boolean().default(true),
});

/** Word puzzle: arrange the shuffled words of a short phrase (tap or drag). */
export const wordGameSchema = z.strictObject({
  type: z.literal("word"),
  ...gameCommon,
  phrase: z
    .string()
    .trim()
    .refine((p) => {
      const n = p.split(/\s+/).filter(Boolean).length;
      return n >= 3 && n <= 10;
    }, "The phrase must have between 3 and 10 words"),
  hint: z.string().trim().min(1).optional(),
});

/** Hidden objects: find six objects in an included illustration; hints highlight the remaining area. */
export const hiddenGameSchema = z.strictObject({
  type: z.literal("hidden"),
  ...gameCommon,
  scene: z.literal("winter-village").default("winter-village"),
});

/** Picture puzzle: 3×3 swap tiles. Uses a personal photo, or falls back to an illustration. */
export const pictureGameSchema = z.strictObject({
  type: z.literal("picture"),
  ...gameCommon,
  photo: photoRefSchema.optional(),
  illustration: illustrationIdSchema.default("heart-tree"),
});

/** Decorate the tree: place five heart ornaments; any arrangement completes it. */
export const treeGameSchema = z.strictObject({
  type: z.literal("tree"),
  ...gameCommon,
});

export const gameConfigSchema = z.discriminatedUnion("type", [
  memoryGameSchema,
  triviaGameSchema,
  wordGameSchema,
  hiddenGameSchema,
  pictureGameSchema,
  treeGameSchema,
]);
export type GameConfig = z.infer<typeof gameConfigSchema>;

/** Built-in line drawings a letter or cassette can carry. */
export const LETTER_DRAWINGS = ["cow", "sweater", "capybara"] as const;
export const letterDrawingSchema = z.enum(LETTER_DRAWINGS);
export type LetterDrawing = (typeof LETTER_DRAWINGS)[number];

/** Letter (from the extra games): a sealed envelope opens to one letter; the day's message follows. */
export const letterDayGameSchema = z.strictObject({
  type: z.literal("letter"),
  ...gameCommon,
  greeting: z.string().trim().min(1).optional(),
  body: z.string().trim().min(1).max(6000, "Keep the letter under 6000 characters"),
  signature: z.string().trim().min(1).optional(),
  drawing: letterDrawingSchema.optional(),
});

/** Loves me / loves me not (from the extra games): pick every petal; the last says "loves me". The day's message follows. */
export const lovesMeDayGameSchema = z.strictObject({
  type: z.literal("loves-me"),
  ...gameCommon,
  petals: z.int().min(5, "Use at least 5 petals").max(15, "Use at most 15 petals").default(9),
  lovesMe: z.string().trim().min(1).default("Loves me…"),
  lovesMeNot: z.string().trim().min(1).default("Loves me not…"),
  final: z.string().trim().min(1).default("Loves me!"),
});

/** Cassette (from the extra games): a retro tape player for one recording; the day's message follows. */
export const cassetteDayGameSchema = z.strictObject({
  type: z.literal("cassette"),
  ...gameCommon,
  /** "" shows no instructions above the tape. */
  intro: z.string().trim().optional(),
  audio: z.strictObject({
    file: audioFileSchema,
    label: z.string().trim().min(1, "Describe the recording for screen readers"),
  }),
  /** "" leaves the label blank. */
  tapeLabel: z.string().trim().max(40).default("Mixtape"),
  side: z.string().trim().min(1).max(12).optional(),
  note: z.string().trim().min(1).optional(),
  drawing: letterDrawingSchema.optional(),
  /** Play only the first this-many seconds, fading out at the end. */
  seconds: z.int().min(5, "Play at least 5 seconds").max(3600).optional(),
});

/** Jigsaw (from the extra games): a photo cut into cols × rows pieces to put back together; the day's message follows. */
export const jigsawDayGameSchema = z.strictObject({
  type: z.literal("jigsaw"),
  ...gameCommon,
  photo: photoRefSchema,
  cols: z.int().min(2).max(6).default(4),
  rows: z.int().min(2).max(6).default(4),
  rotate: z.boolean().default(true),
});

/** Photo memory (from the extra games): 4–8 pairs of your own photos, an optional caption as each pair is found; the day's message follows. */
export const photoMemoryDayGameSchema = z.strictObject({
  type: z.literal("photo-memory"),
  ...gameCommon,
  pairs: z
    .array(
      z.strictObject({
        file: photoFileSchema,
        alt: z.string().trim().min(1, "Describe the photo for screen readers"),
        caption: z.string().trim().min(1).optional(),
      }),
    )
    .min(4, "Use at least 4 pairs")
    .max(8, "Use at most 8 pairs")
    .refine((pairs) => new Set(pairs.map((p) => p.file)).size === pairs.length, "Each photo may appear only once"),
});

/** Love calculator (from the extra games): a very scientific process that always lands on `score`; the day's message follows. */
export const loveCalculatorDayGameSchema = z.strictObject({
  type: z.literal("love-calculator"),
  ...gameCommon,
  names: z.tuple([z.string().trim().min(1), z.string().trim().min(1)]).optional(),
  score: z.int().min(0).max(999).default(100),
  steps: z
    .array(z.string().trim().min(1))
    .min(1)
    .max(8)
    .default([
      "Counting shared snacks…",
      "Consulting the mistletoe…",
      "Measuring hug duration…",
      "Recalibrating the heart-o-meter…",
    ]),
  verdict: z.string().trim().min(1).default("Certified. Officially. Scientifically."),
});

// The ten later extra games, with the same field rules as their previews (extra-games-more.ts).
const dayGame = <T extends string, F extends z.core.$ZodLooseShape>(type: T, fields: F) =>
  z.strictObject({ type: z.literal(type), ...gameCommon, ...fields });

export const spinWheelDayGameSchema = dayGame("spin-wheel", spinWheelFields).superRefine(checkSpinWheel);
export const loveQuizDayGameSchema = dayGame("love-quiz", loveQuizFields);
export const newspaperDayGameSchema = dayGame("newspaper", newspaperFields);
export const escapeRoomDayGameSchema = dayGame("escape-room", escapeRoomFields).superRefine(checkEscapeRoom);
export const tarotDayGameSchema = dayGame("tarot", tarotFields);
export const bouquetDayGameSchema = dayGame("bouquet", bouquetFields);
export const crosswordDayGameSchema = dayGame("crossword", crosswordFields).superRefine(checkCrossword);
export const fortuneCookiesDayGameSchema = dayGame("fortune-cookies", fortuneCookiesFields);
export const whackAMoleDayGameSchema = dayGame("whack-a-mole", whackAMoleFields);
export const passwordVaultDayGameSchema = dayGame("password-vault", passwordVaultFields);
export const guessWordDayGameSchema = dayGame("guess-word", guessWordFields);
export const wordSearchDayGameSchema = dayGame("word-search", wordSearchFields).superRefine(checkWordSearch);
export const decodeThoughtsDayGameSchema = dayGame("decode-thoughts", decodeThoughtsFields);
export const wishStarsDayGameSchema = dayGame("wish-stars", wishStarsFields);
export const constellationsDayGameSchema = dayGame("constellations", constellationsFields);
export const mazeDayGameSchema = dayGame("maze", mazeFields).superRefine(checkMaze);
export const flipBookDayGameSchema = dayGame("flip-book", flipBookFields);
export const findItDayGameSchema = dayGame("find-it", findItFields).superRefine(checkFindIt);

/** What a day's `game` may be: one of the six games, or any of the twenty-four extra games. */
export const dayGameSchema = z.discriminatedUnion("type", [
  ...gameConfigSchema.options,
  letterDayGameSchema,
  lovesMeDayGameSchema,
  cassetteDayGameSchema,
  jigsawDayGameSchema,
  photoMemoryDayGameSchema,
  loveCalculatorDayGameSchema,
  spinWheelDayGameSchema,
  loveQuizDayGameSchema,
  newspaperDayGameSchema,
  escapeRoomDayGameSchema,
  tarotDayGameSchema,
  bouquetDayGameSchema,
  crosswordDayGameSchema,
  fortuneCookiesDayGameSchema,
  whackAMoleDayGameSchema,
  passwordVaultDayGameSchema,
  guessWordDayGameSchema,
  wordSearchDayGameSchema,
  decodeThoughtsDayGameSchema,
  wishStarsDayGameSchema,
  constellationsDayGameSchema,
  mazeDayGameSchema,
  flipBookDayGameSchema,
  findItDayGameSchema,
]);
export type DayGame = z.infer<typeof dayGameSchema>;

/** Day games that play in the extra games' frame rather than the six-game host. */
export type ExtraDayGame = Exclude<DayGame, GameConfig>;
const SIX_GAME_TYPES: ReadonlySet<string> = new Set(GAME_TYPES);
export function isExtraDayGame(game: DayGame): game is ExtraDayGame {
  return !SIX_GAME_TYPES.has(game.type);
}

/** Saved output of the tree game: five ornament positions as fractions of the tree area. */
export const treeDecorationSchema = z.strictObject({
  ornaments: z
    .array(z.strictObject({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }))
    .length(5),
});
export type TreeDecoration = z.infer<typeof treeDecorationSchema>;
