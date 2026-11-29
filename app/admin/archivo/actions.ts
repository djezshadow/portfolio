"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { readWorkDate } from "@/lib/work-date";

export async function fillArchiveDates(data: FormData) {
  if (!(await isAdmin())) throw new Error("No autorizado");
  const workDate = readWorkDate(data.get("workDate"), "Indicá una fecha válida.");
  const projects = data.getAll("projectIds").map(String);
  const videos = data.getAll("videoIds").map(String);
  if (!projects.length && !videos.length) throw new Error("Seleccioná al menos un proyecto o video.");

  const [projectResult, videoResult] = await prisma.$transaction([
    prisma.project.updateMany({ where: { id: { in: projects }, workDate: null }, data: { workDate } }),
    prisma.media.updateMany({ where: { id: { in: videos }, type: "video", workDate: null }, data: { workDate } }),
  ]);
  revalidatePath("/admin");
  revalidatePath("/", "layout");
  return { projects: projectResult.count, videos: videoResult.count };
}
