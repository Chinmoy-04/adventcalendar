import { z } from "zod";
import {
  MORE_TEXT,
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
  NEW_TEXT,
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
import { letterDrawingSchema, photoFileSchema, photoRefSchema } from "./games";
import { DEFAULT_UI_TEXT } from "./ui-text";

/**
 * Twenty-four extra activities, built apart from the six original games. These are
 * the preview configs (content/extra-games/); a day file uses the matching day
 * schemas in games.ts, which share these field rules without `text:` overrides.
 */
export const EXTRA_GAME_TYPES = [
  "loves-me",
  "photo-memory",
  "jigsaw",
  "love-calculator",
  "letter",
  "cassette",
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
export type ExtraGameType = (typeof EXTRA_GAME_TYPES)[number];

/** Default wording. Every key can be overridden per game with `text:`. */
export const EXTRA_TEXT = {
  hint: DEFAULT_UI_TEXT.hint,
  skipToMessage: DEFAULT_UI_TEXT.skipToMessage,
  replay: DEFAULT_UI_TEXT.replay,
  gameDone: DEFAULT_UI_TEXT.gameDone,
  readMessage: DEFAULT_UI_TEXT.readMessage,

  lovesMeIntro: "Pick the petals one by one and let the flower decide.",
  lovesMeStart: "Loves me… loves me not?",
  lovesMePetal: "Pick petal {n} of {total}",
  lovesMeLeft: "{left} petals left",

  photoMemoryIntro: "Turn two cards at a time and find every pair.",
  photoMemoryProgress: "{found} of {total} pairs · {moves} turns",
  photoMemoryCard: "Card {n}",
  photoMemoryFaceDown: "face down",

  jigsawIntro: "Move each piece into its place and turn it the right way up.",
  jigsawProgress: "{placed} of {total} pieces in place",
  jigsawPiece: "Piece {n}",
  jigsawSlot: "Space {row}, {col}",
  jigsawEmpty: "empty",
  jigsawTurned: "turned {deg}°",
  jigsawTray: "Loose pieces",
  jigsawHowTo: "Drag a piece into place, or tap it and then a space. Tap a picked-up piece again to turn it. Hint shows the whole picture for a moment.",
  jigsawHintWait: "Hint in {s}s",

  loveCalculatorIntro: "Enter two names. Science will do the rest.",
  calcNameA: "First name",
  calcNameB: "Second name",
  calcButton: "Calculate love",
  calcScaleBroken: "The scale broke!",
  calcScore: "{score}%",

  letterIntro: "Something arrived for you.",
  letterOpen: "Open",
  letterOpenLabel: "Open the envelope",
  letterClose: "Fold it back",

  cassetteIntro: "Press play.",
  cassettePlay: "Play",
  cassettePause: "Pause",
  cassetteStop: "Stop",
  cassetteRewind: "Rewind",
  cassettePlaying: "Playing",
  cassettePaused: "Paused",
  cassetteStopped: "Ready",
  cassetteFinished: "End of tape",

  // The ten later games (wording in extra-games-more.ts).
  ...MORE_TEXT,
  // The eight newest games and the shared hearts (wording in extra-games-new.ts).
  ...NEW_TEXT,
} as const;

export type ExtraTextKey = keyof typeof EXTRA_TEXT;
export type ExtraText = Record<ExtraTextKey, string>;
export const EXTRA_TEXT_KEYS = Object.keys(EXTRA_TEXT) as [ExtraTextKey, ...ExtraTextKey[]];

/** Defaults plus a game's own `text:` overrides. */
export function extraText(overrides?: Partial<ExtraText>): ExtraText {
  return { ...EXTRA_TEXT, ...overrides };
}

/** Same file-name rules as the original games, plus .wav for audio. */
export const EXTRA_AUDIO_EXTENSIONS = [".mp3", ".m4a", ".ogg", ".wav"] as const;
export const extraAudioFileSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._\-/]*$/, "Use letters, numbers, dots, dashes, underscores, and folders only")
  .refine((name) => !name.split("/").includes(".."), "Must stay inside the media folder")
  .refine(
    (name) => EXTRA_AUDIO_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext)),
    `Must end with one of: ${EXTRA_AUDIO_EXTENSIONS.join(", ")}`,
  );

const line = z.string().trim().min(1);

const common = {
  title: line.optional(),
  intro: line.optional(),
  text: z.partialRecord(z.enum(EXTRA_TEXT_KEYS), line).optional(),
};

/** Loves me / loves me not: the last petal always lands on "loves me". */
export const lovesMeSchema = z.strictObject({
  type: z.literal("loves-me"),
  ...common,
  petals: z.int().min(5, "Use at least 5 petals").max(15, "Use at most 15 petals").default(9),
  lovesMe: line.default("Loves me…"),
  lovesMeNot: line.default("Loves me not…"),
  final: line.default("Loves me!"),
});

const memoryPhoto = z.strictObject({
  file: photoFileSchema,
  alt: z.string().trim().min(1, "Describe the photo for screen readers"),
  caption: line.optional(),
});

/** Photo memory: 4–8 pairs of your own photos, with an optional caption when each pair is found. */
export const photoMemorySchema = z.strictObject({
  type: z.literal("photo-memory"),
  ...common,
  pairs: z
    .array(memoryPhoto)
    .min(4, "Use at least 4 pairs")
    .max(8, "Use at most 8 pairs")
    .refine((pairs) => new Set(pairs.map((p) => p.file)).size === pairs.length, "Each photo may appear only once"),
});

/** Jigsaw: a photo cut into cols × rows pieces (4 × 4 by default), shuffled and (optionally) turned. */
export const jigsawSchema = z.strictObject({
  type: z.literal("jigsaw"),
  ...common,
  photo: photoRefSchema,
  cols: z.int().min(2).max(6).default(4),
  rows: z.int().min(2).max(6).default(4),
  rotate: z.boolean().default(true),
});

/** Love calculator: a very scientific process that always lands on `score`. */
export const loveCalculatorSchema = z.strictObject({
  type: z.literal("love-calculator"),
  ...common,
  names: z.tuple([line, line]).optional(),
  score: z.int().min(0).max(999).default(100),
  steps: z
    .array(line)
    .min(1)
    .max(8)
    .default([
      "Counting shared snacks…",
      "Consulting the mistletoe…",
      "Measuring hug duration…",
      "Recalibrating the heart-o-meter…",
    ]),
  verdict: line.default("Certified. Officially. Scientifically."),
});

/** Letter: one letter in an envelope. Plain text; blank lines start paragraphs. */
export const letterSchema = z.strictObject({
  type: z.literal("letter"),
  ...common,
  greeting: line.optional(),
  body: line.max(6000, "Keep the letter under 6000 characters"),
  signature: line.optional(),
  drawing: letterDrawingSchema.optional(),
});

/** Cassette: a retro tape player for one audio file. */
export const cassetteSchema = z.strictObject({
  type: z.literal("cassette"),
  ...common,
  audio: z.strictObject({
    file: extraAudioFileSchema,
    label: line.describe("Describes the recording for screen readers"),
  }),
  tapeLabel: line.max(40).default("Mixtape"),
  side: line.max(12).optional(),
  note: line.optional(),
  drawing: letterDrawingSchema.optional(),
  /** Play only the first this-many seconds, fading out at the end. */
  seconds: z.int().min(5).max(3600).optional(),
});

// The ten later games; their fields and rules are in extra-games-more.ts.
const game = <T extends string, F extends z.core.$ZodLooseShape>(type: T, fields: F) =>
  z.strictObject({ type: z.literal(type), ...common, ...fields });

export const spinWheelSchema = game("spin-wheel", spinWheelFields).superRefine(checkSpinWheel);
export const loveQuizSchema = game("love-quiz", loveQuizFields);
export const newspaperSchema = game("newspaper", newspaperFields);
export const escapeRoomSchema = game("escape-room", escapeRoomFields).superRefine(checkEscapeRoom);
export const tarotSchema = game("tarot", tarotFields);
export const bouquetSchema = game("bouquet", bouquetFields);
export const crosswordSchema = game("crossword", crosswordFields).superRefine(checkCrossword);
export const fortuneCookiesSchema = game("fortune-cookies", fortuneCookiesFields);
export const whackAMoleSchema = game("whack-a-mole", whackAMoleFields);
export const passwordVaultSchema = game("password-vault", passwordVaultFields);
export const guessWordSchema = game("guess-word", guessWordFields);
export const wordSearchSchema = game("word-search", wordSearchFields).superRefine(checkWordSearch);
export const decodeThoughtsSchema = game("decode-thoughts", decodeThoughtsFields);
export const wishStarsSchema = game("wish-stars", wishStarsFields);
export const constellationsSchema = game("constellations", constellationsFields);
export const mazeSchema = game("maze", mazeFields).superRefine(checkMaze);
export const flipBookSchema = game("flip-book", { ...flipBookFields, music: extraAudioFileSchema.optional() });
export const findItSchema = game("find-it", findItFields).superRefine(checkFindIt);

export const extraGameConfigSchema = z.discriminatedUnion("type", [
  lovesMeSchema,
  photoMemorySchema,
  jigsawSchema,
  loveCalculatorSchema,
  letterSchema,
  cassetteSchema,
  spinWheelSchema,
  loveQuizSchema,
  newspaperSchema,
  escapeRoomSchema,
  tarotSchema,
  bouquetSchema,
  crosswordSchema,
  fortuneCookiesSchema,
  whackAMoleSchema,
  passwordVaultSchema,
  guessWordSchema,
  wordSearchSchema,
  decodeThoughtsSchema,
  wishStarsSchema,
  constellationsSchema,
  mazeSchema,
  flipBookSchema,
  findItSchema,
]);

export type ExtraGameConfig = z.infer<typeof extraGameConfigSchema>;
export type ExtraConfigOf<T extends ExtraGameType> = Extract<ExtraGameConfig, { type: T }>;

/** Media files a config refers to (relative to its media folder), with the field naming each. */
export function extraMediaFiles(config: ExtraGameConfig): { file: string; field: string }[] {
  if (config.type === "photo-memory") return config.pairs.map((p, i) => ({ file: p.file, field: `pairs.${i}.file` }));
  if (config.type === "jigsaw") return [{ file: config.photo.file, field: "photo.file" }];
  if (config.type === "cassette") return [{ file: config.audio.file, field: "audio.file" }];
  if (config.type === "newspaper" && config.photo) return [{ file: config.photo.file, field: "photo.file" }];
  if (config.type === "whack-a-mole") {
    const photos = config.photos.map((p, i) => ({ file: p.file, field: `photos.${i}.file` }));
    return config.decoy ? [...photos, { file: config.decoy.file, field: "decoy.file" }] : photos;
  }
  if (config.type === "decode-thoughts") {
    return config.thoughts.flatMap((t, i) =>
      (t.picture ?? []).flatMap((p, k) => (typeof p === "string" ? [] : [{ file: p.file, field: `thoughts.${i}.picture.${k}.file` }])),
    );
  }
  if (config.type === "maze") {
    return [config.start && { file: config.start.file, field: "start.file" }, config.end && { file: config.end.file, field: "end.file" }].filter((m) => !!m);
  }
  if (config.type === "flip-book") {
    const photos = config.pages.flatMap((p, i) =>
      p.items.flatMap((item, k) => ("file" in item ? [{ file: item.file, field: "single" in p ? `pages.${i}.file` : `pages.${i}.items.${k}.file` }] : [])),
    );
    return config.music ? [...photos, { file: config.music, field: "music" }] : photos;
  }
  return [];
}
