import { notFound } from "next/navigation";
import { THEME_IDS } from "@/lib/contracts/theme";
import { previewDays } from "./content";
import { FinalePreview } from "./FinalePreview";

// Development-only: the calendar with all 24 drawers opened (made-up status, no
// Supabase), to watch the last surprise with the photos from content/private (or
// the synthetic ones when there is none). A 404 in every other build.
//   /dev/finale                    plays after the first tap, like the real one
//   /dev/finale?last=1             drawer 24 is still closed: open it, close it, and the show begins
//   /dev/finale?at=12.5            holds the show at 12.5 seconds
//   &theme=ivory-gold              any cabinet colour
export const dynamic = "force-dynamic";

type Search = Promise<Record<string, string | string[] | undefined>>;

export default async function DevFinalePage({ searchParams }: { searchParams: Search }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const params = await searchParams;
  const at = Number(params.at);
  // content/private comes first when it exists; ?fixtures=1 keeps to the synthetic days.
  const { source, days } = previewDays(params.fixtures === "1");
  return (
    <FinalePreview
      content={days}
      mediaBase={`/dev/finale/media/${source}/`}
      theme={THEME_IDS.find((t) => t === params.theme) ?? "burgundy-gold"}
      last={params.last === "1"}
      at={typeof params.at === "string" && Number.isFinite(at) ? at : null}
    />
  );
}
