import { config, type Area } from "@/config";

/** The areas each page group belongs to. It opens when any one of them is open. Home and Me are always open. */
const needs: Record<string, Area[]> = {
  events: ["events"], community: ["community"], family: ["family"], club: ["club"], clubs: ["clubs"], classes: ["classes"], office: ["office"],
  // Camp staff answer families under /camp/messages.
  camp: ["camp", "campStaff"], arrive: ["campStaff"], care: ["campStaff"], campers: ["campStaff"],
};
export const groupOpen = (group: string, open: ReadonlySet<Area> = config.areas) => !needs[group] || needs[group].some((a) => open.has(a));
/** For links the systems send. A page on the website (`web:`) does not depend on what this release opens. */
export const linkOpen = (link: string, open: ReadonlySet<Area> = config.areas) => !link.startsWith("/") || groupOpen(link.split(/[/?#]/)[1] ?? "", open);
