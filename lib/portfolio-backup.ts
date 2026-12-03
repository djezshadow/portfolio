import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { list } from "@vercel/blob";
import { prisma } from "./prisma";

function tarHeader(path: string, size: number) {
  const header = Buffer.alloc(512);
  header.write(path, 0, 100);
  header.write("0000600\0", 100);
  header.write("0000000\0", 108);
  header.write("0000000\0", 116);
  header.write(size.toString(8).padStart(11, "0") + "\0", 124);
  header.write("00000000000\0", 136);
  header.fill(32, 148, 156);
  header.write("0", 156);
  header.write("ustar\0", 257);
  header.write("00", 263);
  const checksum = header.reduce((sum, value) => sum + value, 0);
  header.write(checksum.toString(8).padStart(6, "0") + "\0 ", 148);
  return header;
}

function padding(size: number) {
  return Buffer.alloc((512 - size % 512) % 512);
}

function* file(path: string, content: Buffer) {
  yield tarHeader(path, content.length);
  yield content;
  if (content.length % 512) yield padding(content.length);
}

const transient = new Set(["PhotoModeratorSession", "PhotoModeratorLoginLimit", "PrivateAlbumAttempt", "PhotoOriginalCleanup", "ContactConfirmation"]);

export async function* portfolioBackup(signal: AbortSignal) {
  const database = await prisma.$transaction(async (tx) => {
    const tables: Record<string, unknown> = {};
    for (const model of Prisma.dmmf.datamodel.models) {
      const table = model.dbName ?? model.name;
      if (transient.has(model.name)) continue;
      const quoted = '"' + table.replaceAll('"', '""') + '"';
      const [result] = await tx.$queryRawUnsafe<{ rows: string }[]>(
        `SELECT COALESCE(json_agg(t), '[]'::json)::text AS rows FROM ${quoted} t`,
      );
      tables[table] = JSON.parse(result.rows);
    }
    return tables;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 60_000 });

  yield* file("database.json", Buffer.from(JSON.stringify(database)));
  const blobs: { path: string; pathname: string; url: string; size: number; contentType: string | null }[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ cursor, limit: 100 });
    for (const blob of page.blobs) {
      const response = await fetch(blob.url, { cache: "no-store", signal });
      if (!response.ok || !response.body) throw new Error(`No se pudo descargar ${blob.pathname}`);
      // Blob puede listar distintas URLs con el mismo pathname lógico.
      const path = `blobs/${blobs.length}-${createHash("sha256").update(blob.url).digest("hex")}`;
      yield tarHeader(path, blob.size);
      const reader = response.body.getReader();
      let size = 0;
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.byteLength;
          if (size > blob.size) throw new Error(`Cambió el tamaño de ${blob.pathname}`);
          yield chunk.value;
        }
      } finally {
        await reader.cancel().catch(() => undefined);
        reader.releaseLock();
      }
      if (size !== blob.size) throw new Error(`Descarga incompleta de ${blob.pathname}`);
      if (size % 512) yield padding(size);
      blobs.push({ path, pathname: blob.pathname, url: blob.url, size, contentType: response.headers.get("content-type") });
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  yield* file("manifest.json", Buffer.from(JSON.stringify({ formatVersion: 1, createdAt: new Date(), blobs }, null, 2)));
  yield Buffer.alloc(1024);
}

