import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const limit = 3;
const windowMs = 15 * 60_000;

export async function reserveContactSend(email: string, incoming: Headers) {
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret) throw new Error("Falta ADMIN_JWT_SECRET");
  const hash = (value: string) => createHmac("sha256", secret).update(`contact-send:${value}`).digest("hex");
  const keys = [hash(`email:${email.toLowerCase()}`)];
  const ip = incoming.get("x-vercel-forwarded-for")?.split(",")[0].trim();
  if (process.env.VERCEL === "1" && ip && isIP(ip)) keys.push(hash(`ip:${ip.toLowerCase()}`));
  keys.sort();

  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const now = Date.now();
        const active = await tx.contactSendLimit.findMany({
          where: { key: { in: keys }, expiresAt: { gt: new Date(now) } },
        });
        const blockedUntil = Math.max(now, ...active.filter(row => row.count >= limit).map(row => row.expiresAt.getTime()));
        if (blockedUntil > now) return { allowed: false, retryAt: blockedUntil };

        let retryAt: number | undefined;
        for (const key of keys) {
          const row = active.find(item => item.key === key);
          const count = (row?.count ?? 0) + 1;
          const expiresAt = row?.expiresAt ?? new Date(now + windowMs);
          await tx.contactSendLimit.upsert({
            where: { key },
            create: { key, count, expiresAt },
            update: { count, expiresAt },
          });
          if (count === limit) retryAt = Math.max(retryAt ?? now, expiresAt.getTime());
        }
        return { allowed: true, retryAt };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (attempt >= 4 || !(error instanceof Prisma.PrismaClientKnownRequestError)
        || !["P2034", "P2002"].includes(error.code)) throw error;
    }
  }
}
