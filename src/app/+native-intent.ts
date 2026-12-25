import { closePopUps } from "@/ui/pop-up";

/** Links that open the app from outside. The sign-in page's return link is read by the sign-in itself, so it opens no screen. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  try {
    if (/(^|\/)signed-in([/?#]|$)/.test(path)) return "/";
    if (!initial) closePopUps();
    return path;
  } catch { return "/"; }
}
