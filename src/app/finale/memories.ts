import { isAvailableDay, type AvailableDay } from "@/lib/contracts/api";
import { fetchDay, fetchMediaUrl } from "../calendar/api-client";

export type Memory = { image: ImageBitmap; alt: string };

type Photo = { file: string; alt: string };

/** The real photos of an opened day: its own, and those of its picture games (not faces to bop, clues, or drawings). */
export function photosOf(day: Pick<AvailableDay, "media" | "game">): Photo[] {
  const photos: Photo[] = [];
  const add = (p: { file: string; alt?: string }) => photos.push({ file: p.file, alt: p.alt ?? "" });
  if (day.media?.photo) add(day.media.photo);
  const game = day.game;
  if (game?.type === "memory") for (const c of game.cards) if ("file" in c) add(c);
  if (game?.type === "picture" && game.photo) add(game.photo);
  if (game?.type === "jigsaw") add(game.photo);
  if (game?.type === "photo-memory") game.pairs.forEach(add);
  if (game?.type === "flip-book") for (const page of game.pages) for (const item of page.items) if ("file" in item) add(item);
  return photos;
}

/** At most `max` items, taken evenly from the whole list. */
export function spread<X>(list: X[], max: number): X[] {
  if (list.length <= max) return list;
  return Array.from({ length: max }, (_, i) => list[Math.floor((i * list.length) / max)]!);
}

/** Run `work` over `list`, a few at a time. */
async function pool<X>(list: X[], work: (x: X) => Promise<void>): Promise<void> {
  const queue = [...list];
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      for (let x = queue.shift(); x !== undefined; x = queue.shift()) await work(x).catch(() => undefined);
    }),
  );
}

/**
 * The couple's own photos from the days already opened, handed over one by one
 * as they arrive. Every request passes the same server checks as opening the
 * day. A photo that can't be loaded is left out; the show never waits for one.
 */
export async function loadMemories(days: number[], max: number, live: () => boolean, onMemory: (m: Memory, index: number) => void) {
  const found = new Map<number, Photo[]>();
  await pool(days, async (day) => {
    if (!live()) return;
    const r = await fetchDay(day);
    if (r.kind === "ok" && isAvailableDay(r.data)) found.set(day, photosOf(r.data));
  });
  const all = days.flatMap((day) => (found.get(day) ?? []).map((p) => ({ day, ...p })));
  await pool(spread(all, max).map((p, i) => ({ ...p, i })), async ({ day, file, alt, i }) => {
    if (!live()) return;
    const link = await fetchMediaUrl(day, file);
    if (link.kind !== "ok") return;
    const res = await fetch(link.data.url);
    if (!res.ok) return;
    const image = await createImageBitmap(await res.blob());
    if (live()) onMemory({ image, alt }, i);
  });
}
