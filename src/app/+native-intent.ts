/** Links that open the app from outside. The sign-in page's return link is read by the sign-in itself, so it opens no screen. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try { return /(^|\/)signed-in([/?#]|$)/.test(path) ? "/" : path; } catch { return "/"; }
}
