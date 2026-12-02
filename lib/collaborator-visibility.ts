import { portfolioTrack, type PortfolioTrack } from "./portfolio-track";

export const collaboratorVisibilityLabels = {
  ambos: "Fotos y Videos",
  fotos: "Solo Fotos",
  videos: "Solo Videos",
  hidden: "Oculto",
} as const;

export function collaboratorVisibility(value: unknown) {
  return value === "hidden" ? value : portfolioTrack(value) ?? "ambos";
}

function visibleCollaboratorModes(track?: PortfolioTrack): string[] {
  return track ? ["ambos", track] : ["ambos", "fotos", "videos"];
}

export function publicCollaboratorWhere(track?: PortfolioTrack) {
  return { portfolioVisibility: { in: visibleCollaboratorModes(track) } };
}

export function isCollaboratorVisible(collaborator: { portfolioVisibility: string } | null, track?: PortfolioTrack) {
  return collaborator !== null && visibleCollaboratorModes(track).includes(collaborator.portfolioVisibility);
}
