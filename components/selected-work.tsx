import Link from "next/link";
import { ReelTrigger } from "./reel-trigger";
import type { ParsedVideo } from "@/lib/video-url";
import { InstagramWorkTrigger } from "./instagram-work-trigger";
const coverHitArea = "cursor-pointer after:absolute after:inset-0 after:z-10 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-white";

export type WorkCard = {
  id: string; title: string; role: string | null; poster: string | null; video: boolean;
  mediaId?: string;
  source?: { kind: "youtube"; videoId: string } | { kind: "instagram"; url: string };
};

function projectHref(work: WorkCard, locale: string) {
  const path = `/${locale}/proyecto/${work.id}`;
  return work.mediaId ? `${path}?media=${encodeURIComponent(work.mediaId)}` : path;
}

function WorkAction({ work, locale }: { work: WorkCard; locale: string }) {
  const en = locale === "en";
  if (work.source?.kind === "youtube") return <ReelTrigger video={{ provider: "youtube", videoId: work.source.videoId }} en={en} label={en ? "Play video" : "Ver video"} hitArea={coverHitArea} />;
  if (work.source?.kind === "instagram") return <InstagramWorkTrigger url={work.source.url} title={work.title} en={en} hitArea={coverHitArea} />;
  const label = work.mediaId
    ? (work.video ? (en ? "Watch video" : "Ver video") : (en ? "View photo" : "Ver foto"))
    : (en ? "View project" : "Ver trabajo");
  return <Link href={projectHref(work, locale)} className={`inline-flex min-h-11 items-center rounded-full border border-white/55 bg-black/35 px-5 hover:bg-black/70 ${coverHitArea}`}>{label}</Link>;
}

export function SelectedWork({ work, locale, reel }: { work: WorkCard[]; locale: string; reel: ParsedVideo | null }) {
  if (!work.length && !reel) return null;
  const en = locale === "en";
  const [lead, ...supporting] = work;
  const poster = lead?.poster ?? (reel?.provider === "youtube" ? `https://img.youtube.com/vi/${reel.videoId}/hqdefault.jpg` : null);
  return (
    <section aria-labelledby="selected-work" className="pb-16 pt-5 sm:pb-24 sm:pt-9">
      <div className="mb-5 flex flex-col items-center gap-2 border-b border-[var(--glass-border)] pb-4 text-center sm:flex-row sm:items-baseline sm:justify-between sm:gap-5 sm:text-left">
        <h2 id="selected-work" className="font-display text-3xl leading-tight sm:text-5xl">{en ? "Selected work" : "Trabajos seleccionados"}</h2>
        {work.length > 0 && <a href="#categorias" className="shrink-0 text-sm text-accent hover:underline">{en ? "Categories" : "Categorías"}</a>}
      </div>
      <div className={`grid gap-3 ${supporting.length ? "lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]" : ""}`}>
        <article className="group relative isolate flex min-h-[24rem] flex-col justify-end overflow-hidden rounded-2xl bg-neutral-900 p-5 text-white sm:min-h-[30rem] sm:p-8">
          {poster && <img src={poster} alt="" fetchPriority="high" draggable={false}
            className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-[1.03]" />}
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/30 to-black/5" />
          {lead && <>
            <p className="mb-2 font-mono text-xs uppercase tracking-widest text-white/85">{lead.role || (lead.video ? "Film" : en ? "Photography" : "Fotografía")}</p>
            <h3 className="max-w-lg break-words font-display text-4xl leading-tight sm:text-6xl">{lead.title}</h3>
          </>}
          {!lead && <h3 className="font-display text-4xl leading-tight sm:text-6xl">{en ? "Showreel" : "Reel"}</h3>}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {reel && <ReelTrigger video={reel} en={en} hitArea={lead ? "relative z-20" : coverHitArea} />}
            {lead && <WorkAction work={lead} locale={locale} />}
          </div>
        </article>
        {!!supporting.length && <div className={`grid gap-3 ${supporting.length > 1 ? "sm:grid-cols-2 lg:grid-cols-1" : ""}`}>
          {supporting.map((project) => <WorkTile key={project.id} work={project} locale={locale} />)}
        </div>}
      </div>
    </section>
  );
}

export function WorkTile({ work, locale }: { work: WorkCard; locale: string }) {
  const en = locale === "en";
  const className = "group relative isolate flex min-h-48 flex-col justify-end overflow-hidden rounded-2xl bg-neutral-900 p-5 text-white focus-visible:outline-2 focus-visible:outline-offset-4";
  const content = <>
    {work.poster && <img src={work.poster} alt="" loading="lazy" draggable={false}
      className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />}
    <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/95 via-black/25 to-transparent" />
    <span className="mb-1 font-mono text-xs uppercase tracking-wider text-white/85">{work.role ?? (work.video ? "Film" : en ? "Photography" : "Fotografía")}</span>
    <h3 className="break-words font-display text-2xl">{work.title}</h3>
  </>;
  if (work.source) return <article className={className}>
    {content}
    <div className="mt-3"><WorkAction work={work} locale={locale} /></div>
  </article>;
  return <Link href={projectHref(work, locale)} className={className}>{content}</Link>;
}
