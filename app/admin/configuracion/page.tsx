import { getVideoThumbnail } from "@/lib/video-url";
import { SelectedWorkForm } from "@/components/admin/selected-work-form";
import Link from "next/link";
import { readSelectedEntries, readSelectedWorkCueSize, readSelectedWorkFullscreen, readSelectedWorkLayout } from "@/lib/selected-entries";
import { prisma } from "@/lib/prisma";
import Image from "next/image";
import { getSiteSettings } from "@/lib/site-settings";
import { updateWatermarkSettings, updateHeroSettings, updateLogoSettings, updateContactSettings, updateFooterSocials, updateSecretSpecs, updateKonamiSound, updateHomeSectionOrder, updateCameraCapsule } from "./actions";
import { HomeSectionOrderPanel } from "@/components/admin/home-section-order-panel";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { WatermarkSettingsForm } from "@/components/admin/watermark-settings-form";
import { HeroSettingsForm } from "@/components/admin/hero-settings-form";
import { OptimizePhotosButton } from "@/components/admin/optimize-photos-button";
import { BlobCleanup } from "@/components/admin/blob-cleanup";
import { SubmitButton } from "@/components/admin/submit-button";
import { LogoDisplayControls } from "@/components/admin/logo-display-controls";

export const dynamic = "force-dynamic";
// Le da más tiempo a "Aplicar marca de agua a todas las fotos" (procesa
// todas las imágenes una por una). Solo tiene efecto real en plan Pro de
// Vercel o superior — en Hobby el tope sigue siendo ~10s por más que esto
// pida más, así que con muchas fotos puede cortarse a mitad de camino
// (no pasa nada, las que ya se procesaron quedan bien; apretás de nuevo).
export const maxDuration = 300;

import { portfolioHomeSettings } from "@/lib/portfolio-home-settings";
import type { Prisma } from "@prisma/client";
import { trackCategoryId } from "@/lib/portfolio-categories";
import { instagramInTrack, portfolioMediaType, portfolioTrack } from "@/lib/portfolio-track";

export default async function ConfiguracionPage({ searchParams }: { searchParams: Promise<{ recorrido?: string }> }) {
  const track = portfolioTrack((await searchParams).recorrido);
  const categoryId = track ? await trackCategoryId(track) : undefined;
  let settings = {
    watermarkUrl: null as string | null,
    watermarkScale: 9,
    watermarkOpacity: 40,
    watermarkPosition: "bottom-right",
    heroTitle1: null as string | null,
    heroTitle1En: null as string | null,
    heroTitle2: null as string | null,
    heroTitle2En: null as string | null,
    heroSubtitle: null as string | null,
    heroSubtitleEn: null as string | null,
    showreelUrl: null as string | null,
    selectedWorkEntries: null as unknown,
    heroTitle2Hidden: false,
    photoHomeSettings: null as Prisma.JsonValue, videoHomeSettings: null as Prisma.JsonValue,
    photoHomeOrder: null as string | null, videoHomeOrder: null as string | null,
    photoSelectedWork: null as unknown, videoSelectedWork: null as unknown,
    heroKicker: null as string | null,
    heroKickerEn: null as string | null,
    heroKickerShowTimecode: true,
    carouselPreset: "cards",
    homeAlign: "left",
    carouselItemSize: "md",
    carouselGap: 16,
    carouselBackground: "transparent",
    carouselShadow: false,
    carouselGlass: true,
    carouselAlign: "left",
    logoNoirUrl: null as string | null,
    logoNeonUrl: null as string | null,
    logoFloating: false,
    logoSize: 64,
    logoSizeMobile: 40,
    contactEmail: null as string | null,
    footerInstagramUrl: null as string | null,
    footerTiktokUrl: null as string | null,
    footerLinkedinUrl: null as string | null,
    footerYoutubeUrl: null as string | null,
    secretSpecsMessage: null as string | null,
    secretSpecsMessageEn: null as string | null,
    konamiMessage: null as string | null,
    konamiMessageEn: null as string | null,
    konamiSoundUrl: null as string | null,
    photoKonamiEnabled: true, photoKonamiSoundUrl: null as string | null,
    photoKonamiMessage: null as string | null, photoKonamiMessageEn: null as string | null,
    photoSecretSpecsMessage: null as string | null, photoSecretSpecsMessageEn: null as string | null,
    randomCapsuleEnabled: true,
    randomCapsuleText: null as string | null,
    randomCapsuleTextEn: null as string | null,
    homeSectionOrder: null as string | null,
  };
  try {
    settings = await getSiteSettings();
  } catch (err) {
    console.error("No se pudo leer SiteSettings (¿corriste prisma db push?):", err);
  }

  const [projects, instagram] = await Promise.all([
    prisma.project.findMany({ select: {
      id: true, title: true, publishedAt: true, isComingSoon: true,
      collaborator: { select: { name: true } },
      categories: { select: { category: { select: { id: true, name: true } } } },
      media: { orderBy: [{ order: "asc" }, { id: "asc" }], select: {
        id: true, type: true, url: true, isThumbnail: true, bakedThumbUrl: true, altText: true, videoId: true, videoProvider: true,
        group: { select: { name: true } },
      } },
    }, orderBy: { title: "asc" } }).catch(() => []),
    prisma.instagramPost.findMany({ where: { section: "feed" }, select: { id: true, title: true, url: true, coverImageUrl: true, portfolioTrack: true, fallbackYoutubeId: true }, orderBy: { order: "asc" } }).catch(() => []),
  ]);
  const es = getDictionary("es");

  const photoEgg = track === "fotos";
  const soundUrl = photoEgg ? settings.photoKonamiSoundUrl : settings.konamiSoundUrl;
  const homeSettings = portfolioHomeSettings(settings, track);
  const selection = (track === "fotos" ? settings.photoSelectedWork : track === "videos" ? settings.videoSelectedWork : null) ?? settings.selectedWorkEntries;
  const scopedEntries = readSelectedEntries(selection).filter((entry) => {
    if (!track) return true;
    if (entry.kind === "youtube") return track === "videos";
    if (entry.kind === "instagram") return instagram.some((post) => post.id === entry.value && instagramInTrack(post, track));
    return projects.some((project) => project.id === entry.value && project.categories.some(({ category }) => category.id === categoryId) && project.media.some((item) => item.type === portfolioMediaType(track)));
  }).map((entry) => {
    if (!track || entry.kind !== "project" || !entry.mediaId) return entry;
    const target = projects.find((project) => project.id === entry.value)?.media.find((item) => item.id === entry.mediaId);
    return target?.type === portfolioMediaType(track) ? entry : { ...entry, mediaId: undefined };
  });

  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="mb-3 font-display text-3xl">{track ? `Configuración · ${track === "fotos" ? "Fotos" : "Videos"}` : "Configuración general"}</h1>
      <div className="mb-8 flex flex-wrap gap-3 text-sm">
        <Link href="/admin/sobre-mi" className="glass rounded-full px-4 py-2">Sobre mí</Link>
        <Link href="/admin/configuracion#contacto" className="glass rounded-full px-4 py-2">Contacto</Link>
        <Link href="/admin/error-404" className="glass rounded-full px-4 py-2">Página 404</Link>
        <Link href="/admin/error-503" className="glass rounded-full px-4 py-2">Mantenimiento 503</Link>
      </div>

      {track && <p className="mb-5 text-sm">Logo, redes, marca de agua, Contacto, Sobre mí y pantallas de error se comparten. <Link className="underline" href="/admin/configuracion">Ver configuración general</Link></p>}
      {!track && <>
      {/* --- Logo por tema --- */}
      <h2 id="logos" className="mb-1 scroll-mt-28 font-display text-xl">Logo (uno por tema)</h2>
      <p className="mb-4 text-sm text-[var(--ink-muted)]">
        Reemplaza el texto "DJEZSHADOW" en la nav — subí uno negro para Noir (fondo claro)
        y uno blanco para Neón (fondo oscuro). PNG con transparencia, horizontal, altura ideal ~120px.
      </p>
      <form action={updateLogoSettings} className="glass mb-10 grid grid-cols-1 gap-6 rounded-2xl p-5 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="font-mono text-[11px] text-[var(--ink-muted)]">Logo para Noir (claro) — subilo en negro</p>
          {settings.logoNoirUrl && (
            <div className="relative flex h-16 items-center justify-center rounded-lg bg-[#e9e4dc] p-2">
              <Image src={settings.logoNoirUrl} alt="Logo Noir" width={140} height={48} className="h-8 w-auto object-contain" />
            </div>
          )}
          <input name="logoNoir" type="file" accept="image/png" className="w-full font-mono text-xs" />
          {settings.logoNoirUrl && (
            <label className="flex items-center gap-2 font-mono text-xs">
              <input type="checkbox" name="removeNoirLogo" /> Quitar y volver al texto
            </label>
          )}
        </div>

        <div className="space-y-2">
          <p className="font-mono text-[11px] text-[var(--ink-muted)]">Logo para Neón (oscuro) — subilo en blanco</p>
          {settings.logoNeonUrl && (
            <div className="relative flex h-16 items-center justify-center rounded-lg bg-[#07070a] p-2">
              <Image src={settings.logoNeonUrl} alt="Logo Neón" width={140} height={48} className="h-8 w-auto object-contain" />
            </div>
          )}
          <input name="logoNeon" type="file" accept="image/png" className="w-full font-mono text-xs" />
          {settings.logoNeonUrl && (
            <label className="flex items-center gap-2 font-mono text-xs">
              <input type="checkbox" name="removeNeonLogo" /> Quitar y volver al texto
            </label>
          )}
        </div>

        <SubmitButton className="col-span-full">Guardar logos</SubmitButton>

        <LogoDisplayControls
          previewUrl={settings.logoNeonUrl || settings.logoNoirUrl}
          initialFloating={settings.logoFloating}
          initialSize={settings.logoSize}
          initialSizeMobile={settings.logoSizeMobile}
        />

        <SubmitButton className="col-span-full">Guardar</SubmitButton>
      </form>

      </>}
      {/* --- Título / subtítulo de la home --- */}
      <h2 className="mb-1 font-display text-xl">Título y subtítulo de la home</h2>
      <p className="mb-4 text-sm text-[var(--ink-muted)]">
        Si dejás un campo vacío, se usa el texto actual (el que ves de placeholder).
      </p>
      <div id="inicio" className="scroll-mt-28" />
      <HeroSettingsForm
        key={`hero-${track ?? "general"}`} track={track}
        action={updateHeroSettings}
        initial={{
          heroTitle1: homeSettings.heroTitle1,
          heroTitle1En: homeSettings.heroTitle1En,
          heroTitle2: homeSettings.heroTitle2,
          heroTitle2Hidden: homeSettings.heroTitle2Hidden,
          heroTitle2En: homeSettings.heroTitle2En,
          heroSubtitle: homeSettings.heroSubtitle,
          heroSubtitleEn: homeSettings.heroSubtitleEn,
          showreelUrl: homeSettings.showreelUrl,
          heroKicker: homeSettings.heroKicker,
          heroKickerEn: homeSettings.heroKickerEn,
          heroKickerShowTimecode: homeSettings.heroKickerShowTimecode,
          carouselPreset: homeSettings.carouselPreset,
          homeAlign: homeSettings.homeAlign,
          carouselItemSize: homeSettings.carouselItemSize,
          carouselGap: homeSettings.carouselGap,
          carouselBackground: homeSettings.carouselBackground,
          carouselShadow: homeSettings.carouselShadow,
          carouselGlass: homeSettings.carouselGlass,
          carouselAlign: homeSettings.carouselAlign,
        }}
        placeholders={{
          title1: es.hero.title1,
          title2: es.hero.title2,
          subtitle: es.hero.subtitle,
        }}
      />

      {!track && <>
      {/* --- Watermark --- */}
      <h2 className="mb-1 font-display text-xl">Watermark</h2>
      <p className="mb-4 text-sm text-[var(--ink-muted)]">
        Se aplica a las fotos nuevas que subas en cualquier proyecto (si lo dejás activado
        en el checkbox de esa pantalla).
      </p>

      <div className="glass mb-8 space-y-2 rounded-2xl p-5 font-mono text-xs text-[var(--ink-muted)]">
        <p className="font-mono text-xs text-accent">Cómo tiene que ser la imagen</p>
        <ul className="list-inside list-disc space-y-1">
          <li>Formato: <strong className="text-[var(--ink)]">PNG con fondo transparente</strong> (canal alpha). Si subís una foto sin transparencia, va a taparla como un rectángulo — usá tu logo/isotipo recortado, no una foto.</li>
          <li>Tamaño recomendado: cuadrado, entre <strong className="text-[var(--ink)]">500×500</strong> y <strong className="text-[var(--ink)]">1000×1000px</strong>. Si es más chico se puede ver pixelado en fotos grandes; si es más grande, lo redimensionamos igual a 1000×1000 al guardarlo.</li>
          <li>Contenido ideal: un isotipo o monograma simple (blanco o de un solo color sólido). Los logos con muchos detalles finos casi no se leen a los tamaños chicos que ocupa un watermark.</li>
          <li>Peso: no hay límite estricto, pero por debajo de 2MB va a subir más rápido.</li>
        </ul>
        <p className="pt-2 font-mono text-xs text-accent">Configuración extra</p>
        <ul className="list-inside list-disc space-y-1">
          <li><strong className="text-[var(--ink)]">Escala, opacidad y posición</strong> se aplican al vuelo cada vez que se muestra una foto — no se "hornean" en el archivo. Cambiarlas acá actualiza automáticamente todas las fotos ya publicadas, sin re-subir nada.</li>
          <li>Por foto podés decidir si lleva watermark o no (al subirla), pero el logo/escala/opacidad/posición siempre son estos de acá.</li>
          <li>Si no subís nada, se usa el ícono de diafragma de cámara original.</li>
        </ul>
      </div>

      {settings.watermarkUrl && (
        <p className="mb-4 font-mono text-xs text-accent">Logo personalizado activo (se ve en la preview de abajo)</p>
      )}

      <form action={updateWatermarkSettings}>
        <WatermarkSettingsForm
          currentLogoUrl={settings.watermarkUrl}
          initialScale={settings.watermarkScale}
          initialOpacity={settings.watermarkOpacity}
          initialPosition={settings.watermarkPosition}
        />
      </form>

      <div className="mt-10 space-y-4">
        <OptimizePhotosButton />
        <BlobCleanup />
      </div>

      {/* --- Contacto --- */}
      <h2 id="contacto" className="mb-1 mt-12 scroll-mt-28 font-display text-xl">Contacto</h2>
      <p className="mb-4 text-sm text-[var(--ink-muted)]">
        A dónde llegan los mensajes confirmados de <code>/contacto</code>. Si lo dejás vacío,
        se usa <code>CONTACT_EMAIL_TO</code> del .env como respaldo.
      </p>
      <form action={updateContactSettings} className="glass space-y-4 rounded-2xl p-5">
        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">
            Mail donde recibir los mensajes
          </label>
          <input
            type="email"
            name="contactEmail"
            defaultValue={settings.contactEmail ?? ""}
            placeholder="tu-mail@ejemplo.com"
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          />
        </div>
        <SubmitButton>Guardar mail de contacto</SubmitButton>
      </form>

      {/* --- Footer / redes sociales --- */}
      <h2 id="redes" className="mb-1 mt-12 scroll-mt-28 font-display text-xl">Footer — redes sociales</h2>
      <p className="mb-4 text-sm text-[var(--ink-muted)]">
        Aparecen al pie de todas las páginas. Dejá vacío el que no uses — no se muestra el ícono.
      </p>
      <form action={updateFooterSocials} className="glass grid grid-cols-1 gap-4 rounded-2xl p-5 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Instagram</label>
          <input name="footerInstagramUrl" defaultValue={settings.footerInstagramUrl ?? ""} placeholder="https://instagram.com/djezshadow" className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2" />
        </div>
        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">TikTok</label>
          <input name="footerTiktokUrl" defaultValue={settings.footerTiktokUrl ?? ""} className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2" />
        </div>
        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">LinkedIn</label>
          <input name="footerLinkedinUrl" defaultValue={settings.footerLinkedinUrl ?? ""} className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2" />
        </div>
        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">YouTube</label>
          <input name="footerYoutubeUrl" defaultValue={settings.footerYoutubeUrl ?? ""} className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2" />
        </div>
        <div className="sm:col-span-2">
          <SubmitButton>Guardar redes sociales</SubmitButton>
        </div>
      </form>

      </>}
      <h2 id="trabajos-seleccionados" className="mb-3 mt-10 scroll-mt-28 font-display text-xl">{track === "fotos" ? "Destacados de Fotos" : track === "videos" ? "Destacados de Videos" : "Trabajos seleccionados"}</h2>
      {!track && <div className="mb-3 flex flex-wrap gap-4 text-sm underline">
        <Link href="/admin/configuracion#trabajos-seleccionados">Selección general</Link>
        <Link href="/admin/configuracion?recorrido=fotos#trabajos-seleccionados">Destacados de Fotos</Link>
        <Link href="/admin/configuracion?recorrido=videos#trabajos-seleccionados">Destacados de Videos</Link>
      </div>}
      <SelectedWorkForm key={`selected-work-${track ?? "general"}`} track={track} entries={scopedEntries}
        layout={readSelectedWorkLayout(selection)}
        cueSize={readSelectedWorkCueSize(selection)}
        fullscreen={readSelectedWorkFullscreen(selection)}
        projects={projects.filter((project) => !track || project.categories.some(({ category }) => category.id === categoryId) && project.media.some((item) => item.type === portfolioMediaType(track))).map((project) => {
          const photos = project.media.filter((item) => item.type === "image" && item.url);
          const cover = photos.find((item) => item.isThumbnail) ?? photos[0];
          return {
          id: project.id, label: project.title, editUrl: `/admin/proyectos/${project.id}`,
          detail: [
            project.categories.map(({ category }) => category.name).join(", "), project.collaborator?.name,
            !project.publishedAt ? "Borrador" : project.publishedAt > new Date() ? "Programado" : project.isComingSoon ? "Próximamente" : "Publicado",
          ].filter(Boolean).join(" · "),
          poster: cover ? cover.bakedThumbUrl || `/api/media/${cover.id}?w=200` : null,
          media: project.media.flatMap((item, index) => {
            if (track && item.type !== portfolioMediaType(track)) return [];
            if (item.type === "image" && !item.url || item.type === "video" && (!item.videoId || !item.videoProvider)) return [];
            const detail = item.type === "image" ? item.altText : `${item.videoProvider} · ${item.videoId}`;
            return [{ id: item.id, photo: item.type === "image", poster: item.type === "image" ? item.bakedThumbUrl || `/api/media/${item.id}?w=350` : item.videoProvider && item.videoId ? getVideoThumbnail(item.videoProvider, item.videoId) : null, label: [`${item.type === "image" ? "Foto" : "Video"} ${index + 1}`, item.group?.name, detail].filter(Boolean).join(" · ") }];
          }),
        }; })}
        instagram={instagram.filter((post) => !track || instagramInTrack(post, track)).map((post) => ({
          id: post.id, label: post.title || "Publicación de Instagram", detail: post.url,
          poster: post.coverImageUrl, editUrl: `/admin/instagram#post-${post.id}`, originalUrl: post.url,
        }))} />
      <p className="mt-2 text-sm text-[var(--ink-muted)]">Podés cargar publicaciones y elegir su portada en <a href="/admin/instagram" className="underline">Admin → Instagram</a>.</p>

      <section className="glass mt-10 space-y-3 rounded-2xl p-5">
        <h2 className="font-display text-xl">Respaldo del portfolio</h2>
        <p className="text-sm text-[var(--ink-muted)]">Descargá los datos, el diseño guardado y los archivos de Vercel Blob. El respaldo incluye contenido privado y debe quedar bajo tu control.</p>
        <a href="/admin/exportar" download className="glass inline-flex min-h-11 items-center rounded-full px-4 text-sm">Exportar proyecto completo para Cloudflare</a>
      </section>

      {/* --- Orden del home (arrastre) --- */}
      <h2 className="mb-1 mt-10 font-display text-xl">Orden del home</h2>
      <p className="mb-4 text-sm text-[var(--ink-muted)]">En qué orden aparecen las secciones del home.</p>
      <HomeSectionOrderPanel
        order={(() => {
          const allKeys = ["seleccion", "hero", "categorias", "novedades", "colaboradores", "instagram"];
          const saved = homeSettings.homeSectionOrder
            ? homeSettings.homeSectionOrder.split(",").filter((k: string) => allKeys.includes(k))
            : [];
          const ordered = saved.includes("seleccion") ? saved : ["seleccion", ...saved];
          return [...new Set([...ordered, ...allKeys])];
        })()}
        saveAction={updateHomeSectionOrder.bind(null, track)}
      />

      {!track && <>
      <h2 id="capsula-camara" className="mb-1 mt-10 scroll-mt-28 font-display text-xl">Cápsula flotante de cámara</h2>
      <form action={updateCameraCapsule} className="glass space-y-4 rounded-2xl p-5">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="randomCapsuleEnabled" defaultChecked={settings.randomCapsuleEnabled} />
          Mostrar cápsula de cámara
        </label>
        <p className="text-xs text-[var(--ink-muted)]">Si dejás ambos campos vacíos, muestra datos EXIF al azar de fotos publicadas.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs">Texto personalizado (ES)
            <textarea name="randomCapsuleText" rows={3} maxLength={240} defaultValue={settings.randomCapsuleText ?? ""}
              className="mt-1 block w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2" />
          </label>
          <label className="text-xs">Texto personalizado (EN)
            <textarea name="randomCapsuleTextEn" rows={3} maxLength={240} defaultValue={settings.randomCapsuleTextEn ?? ""}
              className="mt-1 block w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2" />
          </label>
        </div>
        <SubmitButton>Guardar cápsula</SubmitButton>
      </form>

      </>}
      <h2 id="easter-eggs" className="mb-1 mt-10 scroll-mt-28 font-display text-xl">Easter eggs · {photoEgg ? "Fotos" : "Videos y General"}</h2>
      <p className="mb-4 text-sm text-[var(--ink-muted)]">
        Mantener presionado el logo abre una ficha secreta con las cámaras que aparecen en el
        EXIF cargado en las fotos + este mensaje opcional. Si dejás todo vacío y no cargaste
        ningún EXIF, igual se puede abrir — solo que no muestra nada específico.
      </p>
      <form key={`secret-specs-${track ?? "general"}`} action={updateSecretSpecs} className="glass space-y-4 rounded-2xl p-5">
        {photoEgg && <>
          <input type="hidden" name="recorrido" value="fotos" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="konamiEnabled" defaultChecked={settings.photoKonamiEnabled} /> Activar Konami en Fotos</label>
        </>}

        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Mensaje (ES)</label>
          <textarea
            name="secretSpecsMessage"
            rows={3}
            defaultValue={(photoEgg ? settings.photoSecretSpecsMessage : settings.secretSpecsMessage) ?? ""}
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Mensaje (EN)</label>
          <textarea
            name="secretSpecsMessageEn"
            rows={3}
            defaultValue={(photoEgg ? settings.photoSecretSpecsMessageEn : settings.secretSpecsMessageEn) ?? ""}
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          />
        </div>

        <div className="border-t border-[var(--glass-border)] pt-4">
          <p className="mb-1 font-mono text-xs text-[var(--ink-muted)]">
            🏆 Logro del código Konami (↑↑↓↓←→←→BA) — aparece una sola vez por IP. Vacío = usa el
            default ("Descubriste mi secreto" / "You found my secret").
          </p>
        </div>
        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Texto del logro (ES)</label>
          <input
            name="konamiMessage"
            defaultValue={(photoEgg ? settings.photoKonamiMessage : settings.konamiMessage) ?? ""}
            placeholder="Descubriste mi secreto"
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Texto del logro (EN)</label>
          <input
            name="konamiMessageEn"
            defaultValue={(photoEgg ? settings.photoKonamiMessageEn : settings.konamiMessageEn) ?? ""}
            placeholder="You found my secret"
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          />
        </div>

        <SubmitButton>Guardar mensajes secretos</SubmitButton>
      </form>

      <form action={updateKonamiSound} className="glass mt-4 space-y-3 rounded-2xl p-5">
        {photoEgg && <input type="hidden" name="recorrido" value="fotos" />}
        <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">
          🔊 Sonido del logro (MP3, AAC u OGG — el navegador elige el que mejor le convenga)
        </label>
        {soundUrl && (
          <div className="flex flex-wrap items-center gap-3">
            <audio controls src={soundUrl} className="h-9 max-w-full" />
            <label className="flex items-center gap-2 font-mono text-[11px] text-[var(--ink-muted)]">
              <input type="checkbox" name="removeKonamiSound" /> Quitar sonido
            </label>
          </div>
        )}
        <input
          type="file"
          name="konamiSound"
          accept="audio/mpeg,audio/mp3,audio/aac,audio/ogg"
          className="font-mono text-sm"
        />
        <SubmitButton>Guardar sonido</SubmitButton>
      </form>

    </div>
  );
}
