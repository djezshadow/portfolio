import { getSiteSettings } from "@/lib/site-settings";
import { FullscreenLoading } from "@/components/loading-animation";
import { NavigationBadge } from "@/components/navigation-loading";
import { Suspense } from "react";

export default function Loading() {
  return <div data-route-fallback>
    <Suspense fallback={<NavigationBadge />}><CustomLoading /></Suspense>
  </div>;
}

async function CustomLoading() {
  let settings = {
    loadingAnimationUrl: null as string | null,
    loadingAnimationPosition: "center",
    loadingAnimationPositionMobile: "center",
    loadingAnimationSize: 120,
    loadingAnimationSizeMobile: 90,
  };
  try {
    settings = await getSiteSettings();
  } catch {
    // El indicador de navegación se muestra sin consultar la base.
  }

  if (!settings.loadingAnimationUrl) return <NavigationBadge />;
  return <>
    <div className="djez-loading-regular"><FullscreenLoading
      customUrl={settings.loadingAnimationUrl}
      position={settings.loadingAnimationPosition}
      positionMobile={settings.loadingAnimationPositionMobile}
      size={settings.loadingAnimationSize}
      sizeMobile={settings.loadingAnimationSizeMobile}
    /></div>
    <div className="djez-loading-festive"><NavigationBadge /></div>
  </>;
}
