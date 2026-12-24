import { z } from "zod";
import { buildWordSearch, seededRand, youtubeId } from "@/lib/games/extra-logic-new";
import { audioFileSchema, photoFileSchema } from "./media-files";

/**
 * The eight newest extra games, and the hearts (lives) that the staked games
 * (whack-a-mole and the vault) share. Field rules and default wording; extra-games.ts composes these into
 * full schemas (adding `type`, `title`, `intro`, `text`).
 */

export const NEW_TEXT = {
  // Hearts, shared by every staked game.
  livesLeft: "{left} of {total} hearts left",
  outOfHearts: "Out of hearts",
  tryAgain: "Try again",

  guessWordIntro: "Guess my word. Gold is the right spot, rose is in the word.",
  guessLabel: "Your guess",
  guessSubmit: "Guess",
  guessLength: "It has {n} letters.",
  guessRow: "Guess {n}: {word}",
  guessRight: "right spot",
  guessNear: "in the word",
  guessOut: "not in the word",

  wordSearchIntro: "Find every word. Mark a word from its first letter to its last.",
  searchProgress: "{found} of {total} words",
  searchGrid: "Letter grid. Arrow keys move, Enter or Space marks the first and last letter.",
  searchSecret: "The leftover letters say",
  searchWords: "Words to find",

  decodeIntro: "My head is full of nonsense. Decode it, one thought at a time.",
  decodeScramble: "Unscramble this word",
  decodePicture: "What do the pictures say?",
  decodeAnswer: "Your answer",
  decodeCheck: "Decode",
  decodeTiles: "Tap the letters in order",
  decodeClear: "Start the word again",
  decodeSentence: "Decoded so far",
  decodeProgress: "{done} of {total} thoughts",
  decodeTakeBack: "Take back {letter}",

  wishIntro: "Every star here is a wish about you. Tap one to send it shooting. Careful: not everything that twinkles is a star.",
  wishProgress: "{made} of {total} wishes",
  wishStar: "A star",
  wishSky: "The night sky",
  wishMade: "Wishes made",

  starsIntro: "Join the stars, two at a time, to draw each constellation.",
  starsProgress: "Constellation {n} of {total}",
  starsStar: "Star {n}",
  starsSelected: "selected",
  starsDone: "Found: {name}",

  mazeUp: "Up",
  mazeDown: "Down",
  mazeLeft: "Left",
  mazeRight: "Right",
  mazeBoard: "The maze. Use the arrow keys, swipe, or the buttons.",
  mazeYou: "You",
  mazeMe: "Me",
  mazeWhole: "Zoom out",
  mazeFollow: "Zoom in",

  flipIntro: "A little book of us. Turn the pages.",
  flipNext: "Next page",
  flipPrev: "Previous page",
  flipPage: "Page {n} of {total}",
  flipPages: "Pages {from}–{to} of {total}",
  flipPlay: "Play {title}",
  flipPlayer: "Now playing: {title}",
  flipClose: "Close",
  flipMusicOn: "Turn the music on",
  flipMusicOff: "Turn the music off",
  flipEnlarge: "Look closer: {alt}",
  flipOpenSeal: "Break the seal",
  flipCover: "Open the book",

  findIntro: "Find everything on the list. The room is a bit of a mess.",
  findProgress: "{found} of {total} found",
  findList: "Things to find",
  findZoomIn: "Zoom in",
  findZoomOut: "Zoom out",
  findScene: "The bedroom. Arrow keys move the pointer, Enter looks there.",
  findSceneChristmas: "The living room on Christmas Eve. Arrow keys move the pointer, Enter looks there.",
  findZoomMore: "Zoom in more",
  findPointer: "Pointer",
} as const;

const line = z.string().trim().min(1);

/** How many hearts a staked game starts with. */
export const livesField = (byDefault: number) => z.int().min(1, "Give at least 1 heart").max(9, "Give at most 9 hearts").default(byDefault);

// ───────── Guess my word ─────────

export const guessWordFields = {
  word: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{4,9}$/, "The word is 4–9 letters, no spaces or punctuation"),
  clue: line.max(200).optional(),
  reveal: line.max(400).optional(),
};

// ───────── Word search ─────────

export const wordSearchFields = {
  words: z
    .array(
      z.strictObject({
        word: z
          .string()
          .trim()
          .regex(/^[A-Za-z]{3,10}$/, "Words are 3–10 letters, no spaces or punctuation"),
        line: line.max(160).optional(),
      }),
    )
    .min(4, "Use at least 4 words")
    .max(10, "Use at most 10 words")
    .refine(
      (words) => new Set(words.map((w) => w.word.toUpperCase())).size === words.length,
      "Each word may appear only once",
    ),
  size: z.int().min(8).max(12).optional(),
  secret: z
    .string()
    .trim()
    .regex(/^[A-Za-z ]{1,40}$/, "The secret is up to 40 letters and spaces")
    .optional(),
};

/** The words (and secret) must fit the grid: checked with a fixed layout, which the game falls back to. */
export function checkWordSearch(c: { words: { word: string }[]; size?: number; secret?: string }, ctx: z.core.$RefinementCtx) {
  const words = c.words.map((w) => w.word);
  if (words.length < 4 || !words.every((w) => /^[A-Za-z]{3,10}$/.test(w))) return;
  if (!buildWordSearch(words, { size: c.size, secret: c.secret }, seededRand(1))) {
    ctx.addIssue({
      code: "custom",
      path: [c.secret ? "secret" : "words"],
      message: c.secret
        ? "The words and the secret don't all fit in the grid. Shorten the secret, or set a bigger `size`."
        : "These words don't all fit in the grid. Use shorter words, fewer words, or a bigger `size`.",
    });
  }
}

// ───────── Decode my thoughts ─────────

/** Original little pictures for picture clues; what each one "says" is up to the creator. */
export const PICTURE_ICONS = [
  "eye",
  "ewe",
  "bee",
  "tea",
  "sea",
  "pear",
  "knot",
  "deer",
  "heart",
  "leaf",
  "can",
  "log",
  "moon",
  "ring",
  "sun",
  "rose",
] as const;
export type PictureIcon = (typeof PICTURE_ICONS)[number];

/** A picture clue: a built-in icon, or your own image (in `media/`). */
const pictureClue = z.union([
  z.enum(PICTURE_ICONS),
  z.strictObject({ file: photoFileSchema, alt: z.string().trim().min(1, "Describe the picture for screen readers") }),
]);
export type PictureClue = z.infer<typeof pictureClue>;

export const decodeThoughtsFields = {
  thoughts: z
    .array(
      z
        .strictObject({
          word: line.max(16),
          scramble: z.boolean().default(false),
          picture: z.array(pictureClue).min(1).max(3).optional(),
          also: z.array(line).max(6).default([]),
          wrong: line.max(160).optional(),
          after: line.max(3).optional(),
        })
        .refine((t) => !(t.scramble && t.picture), "A thought is either scrambled or a picture, not both")
        .refine((t) => !t.scramble || /^[A-Za-z]{3,10}$/.test(t.word), {
          message: "A scrambled word is 3–10 letters",
          path: ["word"],
        }),
    )
    .min(3, "Use at least 3 thoughts")
    .max(14, "Use at most 14 thoughts")
    .refine((ts) => ts.some((t) => t.scramble || t.picture), "Scramble or picture at least one thought"),
  reveal: line.max(400).optional(),
};

// ───────── Make a wish ─────────

export const wishStarsFields = {
  wishes: z.array(line.max(200)).min(3, "Use at least 3 wishes").max(12, "Use at most 12 wishes"),
  fakes: z.int().min(0).max(4).default(3),
  ending: line.max(400).optional(),
};

// ───────── Connect our stars ─────────

export const CONSTELLATION_SHAPES = ["heart", "ring", "key", "dove", "crown", "cup", "house", "arrow", "duck"] as const;
export type ConstellationShape = (typeof CONSTELLATION_SHAPES)[number];

export const constellationsFields = {
  constellations: z
    .array(
      z.strictObject({
        shape: z.enum(CONSTELLATION_SHAPES),
        name: line.max(40).optional(),
        message: line.max(400),
      }),
    )
    .min(1, "Use at least 1 constellation")
    .max(4, "Use at most 4 constellations"),
  fillers: z.int().min(0).max(6).default(4),
};

// ───────── Find your way to me ─────────

export const MAZE_OBJECTS = ["cat", "snowman", "laundry", "puppy", "reindeer", "mistletoe", "cake", "gift"] as const;
export type MazeObject = (typeof MAZE_OBJECTS)[number];
export const MAZE_EFFECTS = ["shuffle", "flip", "fog"] as const;
export type MazeEffect = (typeof MAZE_EFFECTS)[number];
/** Columns for each size: the gated maze, and the classic one (dense, one long winding way through). */
export const MAZE_SIZES = { small: 7, medium: 9, large: 11, xl: 13 } as const;
export const CLASSIC_MAZE_SIZES = { small: 15, medium: 21, large: 27, xl: 31 } as const;

export const mazeFields = {
  /** `gated`: zones joined by objects that change the maze. `classic`: one big traditional maze, no objects. */
  style: z.enum(["gated", "classic"]).default("gated"),
  gates: z
    .array(
      z.strictObject({
        object: z.enum(MAZE_OBJECTS),
        line: line.max(200).optional(),
        effect: z.enum(MAZE_EFFECTS).optional(),
      }),
    )
    .max(4, "Use at most 4 objects")
    .default([]),
  size: z.enum(["small", "medium", "large", "xl"]).default("medium"),
  traps: z.int().min(0).max(4).default(2),
  /** A walled chamber round the goal: every door looks blocked, but one gives way. */
  finale: z.boolean().default(true),
  finaleBlockers: z.int().min(2).max(4).default(4),
  /** Your own pictures (in `media/`): `start` is the piece you move (a round photo), `end` the goal (shown whole, so a drawing or cut-out works); a heart and a little figure otherwise. */
  start: z.strictObject({ file: photoFileSchema, alt: z.string().trim().min(1, "Describe the picture for screen readers") }).optional(),
  end: z.strictObject({ file: photoFileSchema, alt: z.string().trim().min(1, "Describe the picture for screen readers") }).optional(),
  ending: line.max(400).optional(),
};

/** A gated maze needs at least one object; a classic maze has none. */
export function checkMaze(c: { style: "gated" | "classic"; gates: unknown[] }, ctx: z.core.$RefinementCtx) {
  if (c.style === "gated" && c.gates.length < 1) ctx.addIssue({ code: "custom", path: ["gates"], message: "Use at least 1 object" });
  if (c.style === "classic" && c.gates.length) {
    ctx.addIssue({ code: "custom", path: ["gates"], message: "A classic maze has no objects: leave `gates` out, or use `style: gated`" });
  }
}

// ───────── Flip book ─────────

const flipPhoto = z.strictObject({
  file: photoFileSchema,
  alt: z.string().trim().min(1, "Describe the photo for screen readers"),
  caption: line.max(200).optional(),
  date: line.max(40).optional(),
});
const flipSong = z.strictObject({
  song: z
    .string()
    .trim()
    .refine((url) => youtubeId(url) !== null, "Use a YouTube link: youtube.com/watch?v=…, youtu.be/…, youtube.com/shorts/… or music.youtube.com"),
  title: line.max(80),
  /** Where to start playing, in seconds. */
  start: z.int().min(0).max(36000).optional(),
});
const flipNote = z.strictObject({ text: line.max(300) });
export type FlipItem = z.infer<typeof flipPhoto> | z.infer<typeof flipSong> | z.infer<typeof flipNote>;

export const flipBookFields = {
  cover: z.strictObject({ title: line.max(60), subtitle: line.max(80).optional() }),
  /** A recording that plays, on repeat, from the moment the cover is opened. */
  music: audioFileSchema.optional(),
  /** Each page is 1–4 photos, songs and notes, scattered like a scrapbook; a single photo on its own still works. */
  pages: z
    .array(
      z.union([
        z.strictObject({ items: z.array(z.union([flipPhoto, flipSong, flipNote])).min(1, "Put at least 1 thing on a page").max(4, "Put at most 4 things on a page") }),
        // A page written as just one photo: `single` keeps validation messages pointing at `pages.N.file`.
        flipPhoto.transform((photo) => ({ items: [photo] as FlipItem[], single: true as const })),
      ]),
    )
    .min(2, "Use at least 2 pages")
    .max(24, "Use at most 24 pages")
    .refine((pages) => {
      const files = pages.flatMap((p) => p.items.flatMap((i) => ("file" in i ? [i.file] : [])));
      return new Set(files).size === files.length;
    }, "Each photo may appear only once"),
  seal: z.strictObject({
    title: line.max(60).default("Sealed until now"),
    message: line.max(2000),
  }),
};

// ───────── Find it in the bedroom ─────────

/** The things in the bedroom that can be put on the list. */
export const FIND_ITEMS = [
  "love-letter",
  "ring-box",
  "heart-mug",
  "teddy",
  "rose",
  "perfume",
  "polaroid",
  "heart-sock",
  "lipstick",
  "chocolates",
  "key",
  "earring",
  "headphones",
  "cat",
] as const;
export type FindItem = (typeof FIND_ITEMS)[number];

/** The things in the Christmas living room that can be put on the list. */
export const CHRISTMAS_FIND_ITEMS = [
  "mistletoe",
  "heart-wreath",
  "perfume",
  "heart-stocking",
  "snow-globe-heart",
  "lovebirds",
  "gold-heart",
  "heart-bell",
  "ring-box",
  "teddy",
  "rose",
  "candy-cane-heart",
  "love-lock",
  "heart-mug",
  "heart-cookie",
  "locket",
  "kiss-card",
  "love-letter",
  "chocolates",
  "gingerbread-couple",
  "tickets",
  "heart-sock",
  "earring",
  "polaroid-us",
  "cat",
  "lonely-mitten",
  "our-record",
  "key",
] as const;
export type ChristmasFindItem = (typeof CHRISTMAS_FIND_ITEMS)[number];
export type AnyFindItem = FindItem | ChristmasFindItem;

export const FIND_SCENES = ["bedroom", "christmas"] as const;
export type FindSceneName = (typeof FIND_SCENES)[number];
const SCENE_ITEMS: Record<FindSceneName, readonly AnyFindItem[]> = { bedroom: FIND_ITEMS, christmas: CHRISTMAS_FIND_ITEMS };
/** How many things each scene's list may hold. */
export const FIND_LIST_SIZE: Record<FindSceneName, [number, number]> = { bedroom: [4, 8], christmas: [6, 15] };
const ALL_FIND_ITEMS = [...new Set<AnyFindItem>([...FIND_ITEMS, ...CHRISTMAS_FIND_ITEMS])] as [AnyFindItem, ...AnyFindItem[]];

export const findItFields = {
  /** `bedroom` (the default), or `christmas`: a dense, cluttered living room on Christmas Eve. */
  scene: z.enum(FIND_SCENES).default("bedroom"),
  items: z
    .array(z.strictObject({ item: z.enum(ALL_FIND_ITEMS), line: line.max(160).optional() }))
    .min(4, "Find at least 4 things")
    .max(15, "Find at most 15 things")
    .refine((items) => new Set(items.map((i) => i.item)).size === items.length, "Each thing may be listed only once"),
};

/** Every listed thing must be in the chosen scene, and the list must suit the scene's size. */
export function checkFindIt(c: { scene: FindSceneName; items: { item: AnyFindItem }[] }, ctx: z.core.$RefinementCtx) {
  const allowed = SCENE_ITEMS[c.scene];
  c.items.forEach((i, k) => {
    if (!allowed.includes(i.item)) {
      ctx.addIssue({ code: "custom", path: ["items", k, "item"], message: `“${i.item}” isn't in the ${c.scene} scene` });
    }
  });
  const [min, max] = FIND_LIST_SIZE[c.scene];
  if (c.items.length < min || c.items.length > max) {
    ctx.addIssue({ code: "custom", path: ["items"], message: `The ${c.scene} scene needs ${min} to ${max} things to find` });
  }
}
