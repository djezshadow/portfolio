import { isAdmin } from "@/lib/private-albums";
import { portfolioBackup } from "@/lib/portfolio-backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!(await isAdmin())) return new Response(null, { status: 401 });
  const abort = new AbortController();
  if (request.signal.aborted) abort.abort();
  request.signal.addEventListener("abort", () => abort.abort(), { once: true });
  const entries = portfolioBackup(abort.signal);
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const entry = await entries.next();
      if (entry.done) controller.close();
      else controller.enqueue(entry.value);
    },
    async cancel() {
      abort.abort();
      await entries.return(undefined);
    },
  });
  return new Response(stream, { headers: {
    "Content-Type": "application/x-tar",
    "Content-Disposition": 'attachment; filename="djezshadow-cloudflare.tar"',
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
