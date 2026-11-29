import type { SelectedWorkLayout } from "./selected-entries";

export type CoverSize = { width: number; height: number; ratio: string };

const portrait = { width: 1280, height: 1600, ratio: "4:5" };
const landscape = { width: 1600, height: 1200, ratio: "4:3" };
const wide = { width: 1840, height: 800, ratio: "23:10" };
const cinema = { width: 1920, height: 1080, ratio: "16:9" };
const panorama = { width: 1920, height: 960, ratio: "2:1" };
const editorialTile = { width: 1600, height: 960, ratio: "5:3" };

export function selectedCoverSizes(layout: SelectedWorkLayout, index: number, count: number) {
  switch (layout) {
    case "editorial":
      return index === 0
        ? { mobile: portrait, desktop: count > 1 ? landscape : wide }
        : { mobile: landscape, desktop: count === 2 ? portrait : editorialTile };
    case "magazine":
      return index === 0
        ? { mobile: landscape, desktop: wide }
        : { mobile: portrait, desktop: portrait };
    case "horizontal":
      return { mobile: landscape, desktop: wide };
    case "vertical":
      return { mobile: portrait, desktop: portrait };
    case "spotlight":
      return { mobile: portrait, desktop: index === 0 ? panorama : cinema };
    case "carousel":
      return { mobile: portrait, desktop: cinema };
  }
}

export function coverAspectStyle(size: ReturnType<typeof selectedCoverSizes>) {
  return {
    "--cover-mobile-aspect": `${size.mobile.width} / ${size.mobile.height}`,
    "--cover-desktop-aspect": `${size.desktop.width} / ${size.desktop.height}`,
  } as React.CSSProperties;
}
