const DAY = 86_400_000;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
export const shortDay = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
/** A plain YYYY-MM-DD day, which must not shift with the time zone. */
export const plainDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
/** A YYYY-MM month in words. */
export const monthName = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString("en-US", { month: "long" });
export function range(from: string, to: string) { const a = shortDay(from), b = shortDay(to); return a === b ? a : `${a} – ${b}`; }
export function until(iso: string, now = new Date()) {
  const days = Math.round((midnight(new Date(iso)) - midnight(now)) / DAY);
  return days < 0 ? "Now or past" : days === 0 ? "Today" : days === 1 ? "Tomorrow" : days < 60 ? `In ${days} days` : shortDay(iso);
}
export function ago(iso: string, now = Date.now()) {
  const m = Math.round((now - Date.parse(iso)) / 60_000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : m < 2880 ? "yesterday" : shortDay(iso);
}
export const money = (cents: number) => `$${(cents / 100).toFixed(2).replace(/\.00$/, "")}`;
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
