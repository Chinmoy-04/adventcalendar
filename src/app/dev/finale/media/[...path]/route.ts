import { readFileSync } from "node:fs";
import path from "node:path";
import { previewPhotos } from "../../content";

// The finale preview's photos, on this computer's development server only.
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const notFound = () => new Response("Not found", { status: 404 });
  if (process.env.NODE_ENV !== "development") return notFound();
  const [source, ...parts] = (await params).path;
  const file = parts.join("/");
  const { dir, files } = previewPhotos(source === "fixtures");
  if (!files.has(file)) return notFound();
  try {
    return new Response(readFileSync(path.join(dir, "media", file)), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return notFound();
  }
}
