import { isAvailableDay, type AvailableDay, type DayResponse } from "@/lib/contracts/api";
import { json } from "@/server/http";
import { parseDayParam } from "@/lib/day-param";
import { callRecipient, recipientClient } from "@/server/recipient";

export const dynamic = "force-dynamic";

const SIGNED_URL_SECONDS = 120;

function referencedFiles(day: AvailableDay): Set<string> {
  const files = new Set<string>();
  if (day.media?.photo) files.add(day.media.photo.file);
  if (day.media?.audio) files.add(day.media.audio.file);
  const game = day.game;
  if (game?.type === "memory") for (const card of game.cards) if ("file" in card) files.add(card.file);
  if (game?.type === "picture" && game.photo) files.add(game.photo.file);
  if (game?.type === "cassette") files.add(game.audio.file);
  if (game?.type === "jigsaw") files.add(game.photo.file);
  if (game?.type === "photo-memory") for (const pair of game.pairs) files.add(pair.file);
  if (game?.type === "newspaper" && game.photo) files.add(game.photo.file);
  if (game?.type === "whack-a-mole") {
    for (const photo of game.photos) files.add(photo.file);
    if (game.decoy) files.add(game.decoy.file);
  }
  if (game?.type === "decode-thoughts") {
    for (const t of game.thoughts) for (const p of t.picture ?? []) if (typeof p !== "string") files.add(p.file);
  }
  if (game?.type === "flip-book") {
    for (const page of game.pages) for (const item of page.items) if ("file" in item) files.add(item.file);
    if (game.music) files.add(game.music);
  }
  return files;
}

/**
 * Short-lived (120 s) signed URL for one of an available day's media files.
 * The storage policy re-checks session and unlock state in the database.
 */
export async function GET(request: Request, ctx: { params: Promise<{ day: string }> }) {
  const day = parseDayParam((await ctx.params).day);
  const file = new URL(request.url).searchParams.get("file");
  if (day === null || !file) return json({ error: "not_found" }, 404);

  const result = await callRecipient<DayResponse>("get_day", { p_day: day });
  if (!result.ok) return json({ error: result.error }, result.status);
  if (!isAvailableDay(result.data)) return json({ day: result.data.day, state: result.data.state }, 403);
  if (!referencedFiles(result.data).has(file)) return json({ error: "not_found" }, 404);

  const supabase = await recipientClient();
  if (!supabase) return json({ error: "unauthorized" }, 401);
  const path = `${result.data.calendarId}/${result.data.id}/${file}`;
  const { data, error } = await supabase.storage.from("calendar-media").createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error || !data) return json({ error: "not_found" }, 404);
  return json({ url: data.signedUrl, expiresIn: SIGNED_URL_SECONDS });
}
