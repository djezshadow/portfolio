import Link from "@/components/portfolio-link";
import { portfolioHref, type PortfolioTrack } from "@/lib/portfolio-track";
import { ReelTrigger } from "./reel-trigger";
import type { ParsedVideo } from "@/lib/video-url";
import { InstagramWorkTrigger } from "./instagram-work-trigger";
import { protectedCover } from "@/lib/protected-cover";
import { ProtectedCover } from "./protected-cover";
import { AdminEditLink } from "./admin-edit-link";
import { SelectedWorkRail } from "./selected-work-rail";
import { ExploreLink } from "./explore-link";
import type { SelectedWorkCueSize, SelectedWorkLayout } from "@/lib/selected-entries";
import { coverAspectStyle, selectedCoverSizes } from "@/lib/selected-cover-sizes";

const templateAspect = "aspect-[var(--cover-mobile-aspect)] md:aspect-[var(--cover-desktop-aspect)]";

const cueStyles = {
  compact: { body: "gap-2 px-4 py-2 text-sm", icon: "size-9 text-lg" },
  medium: { body: "gap-2.5 px-6 py-3 text-base", icon: "size-11 text-xl" },
  large: { body: "gap-3 px-8 py-4 text-lg", icon: "size-14 text-2xl" },
};

function ExploreCue({ target, size, en }: { target: { id: string; label?: string }; size: SelectedWorkCueSize; en: boolean }) {
  const label = en ? "Keep exploring" : "Seguí explorando";
  const href = `#${target.id}`;
  if (size === "original") return (
    <ExploreLink href={href} className="group flex min-h-11 flex-col items-center gap-2 rounded-full px-5 py-2 text-sm hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2">
      {label}
      <span aria-hidden="true" className="grid size-9 place-items-center rounded-full border border-current text-lg text-accent motion-safe:transition-transform motion-safe:group-hover:translate-y-1">↓</span>
    </ExploreLink>
  );

  const { body, icon } = cueStyles[size];
  return (
    <ExploreLink href={href} className={`glass glass-distort group inline-flex max-w-full flex-col items-center rounded-[2rem] text-center font-medium leading-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent ${body}`}>
      <span>{label}</span>
      {target.label && <span className="glass max-w-full break-words rounded-full px-3 py-1 text-xs font-normal text-[var(--ink-muted)]">
        <span className="sr-only">{en ? "Next: " : "Siguiente: "}</span>{target.label}
      </span>}
      <span aria-hidden="true" className={`glass grid shrink-0 place-items-center rounded-full text-accent motion-safe:transition-transform motion-safe:group-hover:translate-y-0.5 ${icon}`}>↓</span>
    </ExploreLink>
  );
}

function CoverLabel({ children }: { children: React.ReactNode }) {
  return <span aria-hidden="true" className="pointer-events-none inline-flex min-h-11 items-center rounded-full border border-white/55 bg-black/35 px-5 group-hover:bg-black/70">
    {children}
  </span>;
}

export type WorkCard = {
  id: string; title: string; role: string | null; poster: string | null; video: boolean;
  mediaId?: string;
  groupId?: string;
  videoPlayback?: ParsedVideo;
  locked?: boolean;
  pausedMessage?: string;
  editCoverHref?: string;
  coverOwner?: string;
  inheritedCoverOwner?: string;
  workDate?: string;
  track?: PortfolioTrack;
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
  const href = work.mediaId ? `${path}?media=${encodeURIComponent(work.mediaId)}`
    : work.groupId ? `${path}?album=${encodeURIComponent(work.groupId)}` : path;
  return portfolioHref(href, work.track);
}

function WorkAction({ work, locale }: { work: WorkCard; locale: string }) {
  const en = locale === "en";
  const label = work.locked ? (en ? "Coming soon" : "Próximamente") : work.mediaId
    ? (work.video ? (en ? "Watch video" : "Ver video") : (en ? "View photo" : "Ver foto"))
    : work.groupId ? (en ? "View album" : "Ver álbum") : (en ? "View project" : "Ver trabajo");
  if (work.videoPlayback || work.source?.kind === "youtube") {
    const videoLabel = en ? "Play video" : "Ver video";
    const video = work.videoPlayback ?? (work.source?.kind === "youtube" ? { provider: "youtube" as const, videoId: work.source.videoId } : undefined);
    if (video) return <><CoverLabel>{videoLabel}</CoverLabel><ReelTrigger video={video} en={en} label={`${videoLabel}: ${work.title}`} cover /></>;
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

export async function SelectedWork({ work, locale, reel, layout, nextSection, cueSize, fullscreen, scale, admin = false }: {
  work: WorkCard[]; locale: string; reel: ParsedVideo | null; layout: SelectedWorkLayout;
  nextSection?: { id: string; label?: string }; cueSize: SelectedWorkCueSize; fullscreen: boolean; scale: number; admin?: boolean;
}) {
  if (!work.length && !reel) return null;
  const en = locale === "en";
  const [lead, ...supporting] = work;
  const poster = lead?.poster ?? (reel?.provider === "youtube" ? `https://img.youtube.com/vi/${reel.videoId}/hqdefault.jpg` : null);
  const useEditorial = layout === "editorial" || !lead;
  const cover = useEditorial ? await protectedCover(poster, lead?.coverOwner, lead?.inheritedCoverOwner) : null;
  const portrait = layout === "vertical";
  const panoramic = layout === "horizontal";
  const magazine = layout === "magazine";
  const tile = (project: WorkCard, index: number) => <WorkTile key={project.id} work={project} locale={locale} admin={admin}
    sizing={layout === "editorial" && index > 0
      ? "aspect-[var(--cover-mobile-aspect)] md:aspect-auto md:min-h-0"
      : `${templateAspect} ${portrait && work.length === 1 ? "w-full sm:max-w-md sm:justify-self-center" : ""}`}
    aspect={coverAspectStyle(selectedCoverSizes(layout, index, work.length))} eager={index === 0} />;
  return (
    <section aria-labelledby="selected-work" className="selected-work min-w-0 pt-5 sm:pt-9">
      <div className="mb-5 border-b border-[var(--glass-border)] pb-4 text-center sm:text-left">
        <h2 id="selected-work" className="font-display text-3xl leading-tight sm:text-5xl">{en ? "Highlights" : "Destacados"}</h2>
      </div>
      <div className="mx-auto w-full min-w-0 sm:w-[var(--selected-work-scale)]"
        style={{ "--selected-work-scale": `${scale}%` } as React.CSSProperties}>
      {useEditorial ? <div className={`grid items-start gap-3 ${supporting.length ? "md:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]" : ""}`}>
        <article style={coverAspectStyle(selectedCoverSizes("editorial", 0, work.length))} className={`group relative isolate flex min-w-0 flex-col justify-end overflow-hidden rounded-2xl bg-neutral-900 p-5 text-white sm:p-8 ${templateAspect} ${lead?.workDate ? "pb-12 sm:pb-12" : ""}`}>
          {cover && <ProtectedCover token={cover} eager
            className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-[1.03]" />}
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/30 to-black/5" />
          {lead && <>
            <p className="mb-2 font-mono text-xs uppercase tracking-widest text-white/85">{lead.role || (lead.video ? "Film" : en ? "Photography" : "Fotografía")}</p>
            <h3 className="max-w-lg break-words font-display text-3xl leading-tight lg:text-6xl">{lead.title}</h3>
          </>}
          {!lead && <h3 className="font-display text-4xl leading-tight sm:text-6xl">{en ? "Showreel" : "Reel"}</h3>}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {reel && (lead ? <ReelTrigger video={reel} en={en} /> : <>
              <CoverLabel>{en ? "Play showreel" : "Ver reel"}</CoverLabel>
              <ReelTrigger video={reel} en={en} cover />
            </>)}
            {lead && <WorkAction work={lead} locale={locale} />}
          </div>
          {admin && <AdminEditLink href={lead?.editCoverHref ?? "/admin/destacados"} label="Editar portada seleccionada" />}
          <WorkDate date={lead?.workDate} locale={locale} />
        </article>
        {!!supporting.length && <div className={`grid min-w-0 gap-3 md:min-h-0 md:self-stretch ${supporting.length > 1
          ? "sm:grid-cols-2 md:grid-cols-1 md:grid-rows-2"
          : "md:grid-rows-1"}`}>
          {supporting.map((project, index) => tile(project, index + 1))}
        </div>}
      </div> : magazine ? (
        <div className="grid gap-3">
          {tile(lead, 0)}
          {!!supporting.length && <div className="mx-auto grid w-full grid-cols-1 gap-3 sm:grid-cols-2" style={{ maxWidth: `${48 * scale / 100}rem` }}>
            {supporting.map((project, index) => tile(project, index + 1))}
          </div>}
        </div>
      ) : (panoramic || portrait || !supporting.length) ? (
        <div className={`grid gap-3 ${portrait && supporting.length ? "grid-cols-1 sm:grid-cols-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none" : ""}`}>
          {work.map(tile)}
        </div>
      ) : (
        <SelectedWorkRail en={en}>
          {work.map((project, index) => (
            <div key={project.id} className={`min-w-0 shrink-0 snap-start ${layout === "spotlight" && index === 0
              ? "w-[89%] sm:w-[74%]" : "w-[78%] sm:w-[65%]"}`}>
              {tile(project, index)}
            </div>
          ))}
        </SelectedWorkRail>
      )}
      {!useEditorial && reel && <div className="mt-5 flex justify-center"><ReelTrigger video={reel} en={en} /></div>}
      </div>
      {nextSection && (
        <div className={`flex justify-center ${fullscreen ? "pt-5 sm:mt-auto sm:pt-6" : "mt-8 sm:mt-14"}`}>
          <ExploreCue target={nextSection} size={cueSize} en={en} />
        </div>
      )}
    </section>
  );
}

export async function WorkTile({ work, locale, admin = false, sizing = "min-h-48", eager = false, aspect }: {
  work: WorkCard; locale: string; admin?: boolean; sizing?: string; eager?: boolean; aspect?: React.CSSProperties;
}) {
  const en = locale === "en";
  const className = `group relative isolate flex min-w-0 flex-col justify-end overflow-hidden rounded-2xl bg-neutral-900 p-5 text-white focus-visible:outline-2 focus-visible:outline-offset-4 ${sizing} ${work.workDate ? "pb-12" : ""}`;
  const paused = work.pausedMessage !== undefined;
  const owner = work.coverOwner ?? (work.videoPlayback || work.locked ? undefined : `project:${work.id}`);
  const cover = paused ? null : await protectedCover(work.poster, owner, work.inheritedCoverOwner);
  const content = <>
    {cover && <ProtectedCover token={cover} eager={eager}
      className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />}
    <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/95 via-black/25 to-transparent" />
    <span className="mb-1 font-mono text-xs uppercase tracking-wider text-white/85">{work.role ?? (work.video ? "Film" : en ? "Photography" : "Fotografía")}</span>
    <h3 className={`break-words font-display ${aspect ? "line-clamp-3 text-lg leading-tight sm:text-2xl" : "text-2xl"}`}>{work.title}</h3>
    <WorkDate date={work.workDate} locale={locale} />
  </>;
  if (paused) return <article className={className} style={aspect}>
    {content}
    <p className="mt-3 text-sm text-white/80"><span aria-hidden="true">🔒 </span>{en ? "On hold" : "En pausa"}</p>
    {work.pausedMessage && <p className="mt-1 break-words text-sm text-white/75">{work.pausedMessage}</p>}
  </article>;
  if (work.source || work.videoPlayback || work.groupId || work.locked || admin) return <article className={className} style={aspect}>
    {content}
    <div className="mt-3"><WorkAction work={work} locale={locale} /></div>
    {admin && <AdminEditLink href={work.editCoverHref ?? `/${locale}/proyecto/${work.id}?editar=ficha`} label="Editar portada del trabajo" />}
  </article>;
  return <Link href={projectHref(work, locale)} className={className} style={aspect}>{content}</Link>;
}
