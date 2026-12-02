"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { portfolioTrack } from "@/lib/portfolio-track";

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("No autorizado");
}

export async function saveEntrance(data: FormData) {
  await requireAdmin();
  const photoEntranceCategory = String(data.get("photoCategory") ?? "") || null;
  const videoEntranceCategory = String(data.get("videoCategory") ?? "") || null;
  const settings = { photoEntranceCategory, videoEntranceCategory, splitPortfolioEnabled: data.get("enabled") === "on" };
  await prisma.siteSettings.upsert({ where: { id: "default" }, create: settings, update: settings });
  revalidatePath("/", "layout");
}

export async function assignTrack(kind: "instagram" | "update", id: string, data: FormData) {
  await requireAdmin();
  const selection = data.get("recorrido");
  const value = { portfolioTrack: selection === "ambos" ? selection : portfolioTrack(selection) ?? null };
  if (kind === "instagram") await prisma.instagramPost.update({ where: { id }, data: value });
  if (kind === "update") await prisma.updateLogEntry.update({ where: { id }, data: value });
  revalidatePath("/", "layout");
}
