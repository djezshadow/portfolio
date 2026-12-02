import { duplicateProject } from "../proyectos/[id]/actions";
import { SubmitButton } from "@/components/admin/submit-button";
import { redirect } from "next/navigation";
import { ArchiveDatePanel } from "@/components/admin/archive-date-panel";
import { isAdmin } from "@/lib/private-albums";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function ArchiveAdminPage() {
  if (!(await isAdmin())) redirect("/admin/login");
  const [pending, projectCount, videoCount, datedGroups] = await Promise.all([
    prisma.project.findMany({
      where: { OR: [{ workDate: null }, { media: { some: { type: "video", workDate: null } } }] },
      select: {
        id: true, title: true, workDate: true, dateStart: true,
        media: {
          where: { type: "video", workDate: null }, orderBy: [{ order: "asc" }, { id: "asc" }],
          select: { id: true, videoTitle: true, videoId: true, group: { select: { name: true } } },
        },
      },
      orderBy: [{ title: "asc" }, { id: "asc" }],
    }),
    prisma.project.count(),
    prisma.media.count({ where: { type: "video" } }),
    prisma.mediaGroup.findMany({ where: { workDate: { not: null }, project: { workDate: { not: null } } },
      select: { id: true, name: true, workDate: true, project: { select: { id: true, title: true, workDate: true } } } }),
  ]);
  const missingProjects = pending.filter(({ workDate }) => !workDate).length;
  const missingVideos = pending.reduce((total, project) => total + project.media.length, 0);

  const nextYearGroups = datedGroups.filter(({ workDate, project }) => workDate!.getUTCFullYear() > project.workDate!.getUTCFullYear());
  return <main className="mx-auto max-w-4xl space-y-5 px-6 py-12">
    <h1 className="font-display text-3xl">Archivo · Fechas de trabajo</h1>
    <p className="text-sm text-[var(--ink-muted)]">La fecha del proyecto es obligatoria. La de cada video es opcional y podés completarla más adelante. El período del CV y la fecha de publicación se guardan por separado.</p>
    <dl className="grid gap-3 sm:grid-cols-2">
      <div className="glass rounded-xl p-4">
        <dt className="text-sm">Proyectos con fecha</dt>
        <dd className="font-display text-2xl">{projectCount - missingProjects} / {projectCount}</dd>
      </div>
      <div className="glass rounded-xl p-4">
        <dt className="text-sm">Videos con fecha</dt>
        <dd className="font-display text-2xl">{videoCount - missingVideos} / {videoCount}</dd>
      </div>
    </dl>
    {nextYearGroups.length > 0 && <section className="glass space-y-3 rounded-xl p-4">
      <h2 className="font-display text-xl">Subálbumes de años posteriores</h2>
      {nextYearGroups.map(({ id, name, workDate, project }) => <form className="flex flex-wrap items-center gap-3" key={id} action={duplicateProject.bind(null, project.id, id)}>
        <span>{project.title} · {name} · {workDate!.getUTCFullYear()}</span>
        <SubmitButton>Duplicar ficha para ese año</SubmitButton>
      </form>)}
    </section>}
    <ArchiveDatePanel projects={pending.map((project) => ({
      id: project.id, title: project.title, missingDate: !project.workDate,
      knownMonth: project.dateStart?.toISOString().slice(0, 7),
      videos: project.media.map((video, index) => ({
        id: video.id, label: video.videoTitle || video.videoId || `Video ${index + 1}`, group: video.group?.name,
      })),
    }))} />
  </main>;
}
