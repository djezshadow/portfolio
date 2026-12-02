"use server";

import { put } from "@vercel/blob";
import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";
import { trackCategoryId } from "@/lib/portfolio-categories";
import { portfolioTrack } from "@/lib/portfolio-track";

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("No autorizado");
}

export async function saveEntrance(data: FormData) {
  await requireAdmin();
  const photoEntranceCategory = String(data.get("photoCategory") ?? "") || null;
  const videoEntranceCategory = String(data.get("videoCategory") ?? "") || null;
  const existing = await prisma.siteSettings.findUnique({ where: { id: "default" }, select: { portfolioEntranceDesign: true } });
  const baseline = existing?.portfolioEntranceDesign;
  const previous = baseline && typeof baseline === "object" && !Array.isArray(baseline) ? baseline : {};
  const choice = (key: string, values: string[], fallback: string) => {
    const value = String(data.get(key) ?? "");
    return values.includes(value) ? value : fallback;
  };
  const cover = async (key: string) => {
    const file = data.get(key);
    if (file instanceof File && file.size > 0) {
      const image = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 })
        .rotate().resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true }).webp({ quality: 88 }).toBuffer();
      return (await put("portfolio-entrance/cover.webp", image, { access: "public", contentType: "image/webp", addRandomSuffix: true })).url;
    }
    return data.has(`reset-${key}`) ? null : typeof previous[key] === "string" ? previous[key] : null;
  };
  const [photoCover, videoCover] = await Promise.all([cover("photoCover"), cover("videoCover")]);
  const portfolioEntranceDesign = {
    ...previous, photoCover, videoCover,
    layout: choice("layout", ["columns", "stack"], "columns"),
    size: choice("size", ["small", "medium", "large"], "medium"),
    style: choice("style", ["glass", "cinema", "minimal"], "glass"),
    privatePosition: choice("privatePosition", ["top", "bottom", "left", "right"], "bottom"),
    showPrivate: data.has("showPrivate"),
    photoCategoryPageEnabled: data.has("photoCategoryPageEnabled"),
    videoCategoryPageEnabled: data.has("videoCategoryPageEnabled"),
    showPhotoCatalog: data.has("showPhotoCatalog"),
    showVideoCatalog: data.has("showVideoCatalog"),
  };
  const settings = { photoEntranceCategory, videoEntranceCategory, portfolioEntranceDesign, splitPortfolioEnabled: data.get("enabled") === "on" };
  await prisma.siteSettings.upsert({ where: { id: "default" }, create: settings, update: settings });
  revalidatePath("/admin/recorridos");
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

export async function saveCatalogProjects(track: "fotos" | "videos", data: FormData) {
  await requireAdmin();
  const field = track === "fotos" ? "photoCatalogProjects" : "videoCatalogProjects";
  const existing = await prisma.siteSettings.findUnique({ where: { id: "default" }, select: { portfolioEntranceDesign: true } });
  const saved = existing?.portfolioEntranceDesign;
  const design = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  const limit = Number(data.get("limit"));
  const customize = data.has("customize");
  const portfolioEntranceDesign = {
    ...design,
    [field]: customize ? data.getAll("projects").map(String) : null,
    [track === "fotos" ? "photoCarouselLimit" : "videoCarouselLimit"]:
      Number.isInteger(limit) && limit >= 1 && limit <= 5 ? limit : 5,
    ...(track === "fotos" ? { photoCarouselGroups: customize ? data.getAll("groups").map(String) : [] } : {}),
  };
  await prisma.siteSettings.upsert({ where: { id: "default" }, create: { portfolioEntranceDesign }, update: { portfolioEntranceDesign } });
  revalidatePath("/", "layout");
}

export async function saveCurrentAlbums(data: FormData) {
  await requireAdmin();
  const ids = [...new Set(data.getAll("albums").filter((id): id is string => typeof id === "string"))];
  const categoryId = await trackCategoryId("fotos");
  const projects = categoryId && ids.length ? await prisma.projectCategory.findMany({
    where: { categoryId, projectId: { in: ids } }, select: { projectId: true },
  }) : [];
  const eligible = new Set(projects.map(({ projectId }) => projectId));
  const photoCurrentAlbums = ids.filter((id) => eligible.has(id));
  await prisma.siteSettings.upsert({ where: { id: "default" }, create: { photoCurrentAlbums }, update: { photoCurrentAlbums } });
  revalidatePath("/admin/recorridos");
  revalidatePath("/[locale]/catalogo", "page");
}
