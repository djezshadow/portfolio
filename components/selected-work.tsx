import Link from "next/link";
import { ReelTrigger } from "./reel-trigger";
import type { ParsedVideo } from "@/lib/video-url";
import { InstagramWorkTrigger } from "./instagram-work-trigger";
import { protectedCover } from "@/lib/protected-cover";
import { ProtectedCover } from "./protected-cover";
import { AdminEditLink } from "./admin-edit-link";

function CoverLabel({ children }: { children: React.ReactNode }) {
  return <span aria-hidden="true" className="pointer-events-none inline-flex min-h-11 items-center rounded-full border border-white/55 bg-black/35 px-5 group-hover:bg-black/70">
    {children}
  </span>;
}

export type WorkCard = {
  id: string; title: string; role: string | null; poster: string | null; video: boolean;
  mediaId?: string;
  editCoverHref?: string;
  workDate?: string;
  source?: { kind: "youtube"; videoId: string } | { kind: "instagram"; url: string };
};

function WorkDate({ date, locale }: { date?: string; locale: string }) {
  if (!date) return null;
  const formatted = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-AR", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
  }).format(new Date(date + "T00:00:00Z"));
  return <time dateTime={date} className="pointer-events-none absolute bottom-3 right-4 rounded bg-black/60 px-2 py-1 font-mono text-xs text-white">{formatted}</time>;
}

function projectHref(work: WorkCard, locale: string) {
  const path = `/${locale}/proyecto/${work.id}`;
  return work.mediaId ? `${path}?media=${encodeURIComponent(work.mediaId)}` : path;
}

function WorkAction({ work, locale }: { work: WorkCard; locale: string }) {
  const en = locale === "en";
  const label = work.mediaId
    ? (work.video ? (en ? "Watch video" : "Ver video") : (en ? "View photo" : "Ver foto"))
    : (en ? "View project" : "Ver trabajo");
  if (work.source?.kind === "youtube") {
    const videoLabel = en ? "Play video" : "Ver video";
    return <><CoverLabel>{videoLabel}</CoverLabel><ReelTrigger video={{ provider: "youtube", videoId: work.source.videoId }} en={en} label={videoLabel} cover /></>;
  }
  if (work.source?.kind === "instagram") {
    return <><CoverLabel>{en ? "View Instagram post" : "Ver publicación"}</CoverLabel><InstagramWorkTrigger url={work.source.url} title={work.title} en={en} /></>;
  }
  return <>
    <CoverLabel>{label}</CoverLabel>
    <Link href={projectHref(work, locale)} aria-label={`${label}: ${work.title}`}
      className="absolute inset-0 z-10 cursor-pointer rounded-[inherit] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white" />
  </>;
}

export async function SelectedWork({ work, locale, reel, admin = false }: { work: WorkCard[]; locale: string; reel: ParsedVideo | null; admin?: boolean }) {
  if (!work.length && !reel) return null;
  const en = locale === "en";
  const [lead, ...supporting] = work;
  const poster = lead?.poster ?? (reel?.provider === "youtube" ? `https://img.youtube.com/vi/${reel.videoId}/hqdefault.jpg` : null);
  const cover = await protectedCover(poster);
  return (
    <section aria-labelledby="selected-work" className="pb-16 pt-5 sm:pb-24 sm:pt-9">
      <div className="mb-5 flex flex-col items-center gap-2 border-b border-[var(--glass-border)] pb-4 text-center sm:flex-row sm:items-baseline sm:justify-between sm:gap-5 sm:text-left">
        <h2 id="selected-work" className="font-display text-3xl leading-tight sm:text-5xl">{en ? "Selected work" : "Trabajos seleccionados"}</h2>
        {work.length > 0 && <a href="#categorias" className="shrink-0 text-sm text-accent hover:underline">{en ? "Categories" : "Categorías"}</a>}
      </div>
      <div className={`grid gap-3 ${supporting.length ? "lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]" : ""}`}>
        <article className={`group relative isolate flex min-h-[24rem] flex-col justify-end overflow-hidden rounded-2xl bg-neutral-900 p-5 text-white sm:min-h-[30rem] sm:p-8 ${lead?.workDate ? "pb-12 sm:pb-12" : ""}`}>
          {cover && <ProtectedCover token={cover} eager
            className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-[1.03]" />}
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/30 to-black/5" />
          {lead && <>
            <p className="mb-2 font-mono text-xs uppercase tracking-widest text-white/85">{lead.role || (lead.video ? "Film" : en ? "Photography" : "Fotografía")}</p>
            <h3 className="max-w-lg break-words font-display text-4xl leading-tight sm:text-6xl">{lead.title}</h3>
          </>}
          {!lead && <h3 className="font-display text-4xl leading-tight sm:text-6xl">{en ? "Showreel" : "Reel"}</h3>}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {reel && (lead ? <ReelTrigger video={reel} en={en} /> : <>
              <CoverLabel>{en ? "Play showreel" : "Ver reel"}</CoverLabel>
              <ReelTrigger video={reel} en={en} cover />
            </>)}
            {lead && <WorkAction work={lead} locale={locale} />}
          </div>
          {admin && <AdminEditLink href={lead?.editCoverHref ?? "/admin/configuracion#trabajos-seleccionados"} label="Editar portada seleccionada" />}
          <WorkDate date={lead?.workDate} locale={locale} />
        </article>
        {!!supporting.length && <div className={`grid gap-3 ${supporting.length > 1 ? "sm:grid-cols-2 lg:grid-cols-1" : ""}`}>
          {supporting.map((project) => <WorkTile key={project.id} work={project} locale={locale} admin={admin} />)}
        </div>}
      </div>
    </section>
  );
}

export async function WorkTile({ work, locale, admin = false }: { work: WorkCard; locale: string; admin?: boolean }) {
  const en = locale === "en";
  const className = `group relative isolate flex min-h-48 flex-col justify-end overflow-hidden rounded-2xl bg-neutral-900 p-5 text-white focus-visible:outline-2 focus-visible:outline-offset-4 ${work.workDate ? "pb-12" : ""}`;
  const cover = await protectedCover(work.poster);
  const content = <>
    {cover && <ProtectedCover token={cover}
      className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />}
    <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/95 via-black/25 to-transparent" />
    <span className="mb-1 font-mono text-xs uppercase tracking-wider text-white/85">{work.role ?? (work.video ? "Film" : en ? "Photography" : "Fotografía")}</span>
    <h3 className="break-words font-display text-2xl">{work.title}</h3>
    <WorkDate date={work.workDate} locale={locale} />
  </>;
  if (work.source || admin) return <article className={className}>
    {content}
    <div className="mt-3"><WorkAction work={work} locale={locale} /></div>
    {admin && <AdminEditLink href={work.editCoverHref ?? `/${locale}/proyecto/${work.id}?editar=ficha`} label="Editar portada del trabajo" />}
  </article>;
  return <Link href={projectHref(work, locale)} className={className}>{content}</Link>;
}
