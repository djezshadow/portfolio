import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { portfolioBackup } from "../lib/portfolio-backup";
import { prisma } from "../lib/prisma";

async function main() {
  const output = process.argv[2] ?? "djezshadow-cloudflare.tar";
  const abort = new AbortController();
  process.once("SIGINT", () => abort.abort());
  try {
    await pipeline(Readable.from(portfolioBackup(abort.signal)), createWriteStream(output, { flags: "wx", mode: 0o600 }), { signal: abort.signal });
    console.log(`Respaldo guardado en ${output}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("No se completó el respaldo", error);
  process.exitCode = 1;
});
