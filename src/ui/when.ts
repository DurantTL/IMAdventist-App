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

/** A typed birth date, 6/30/2015 or 2015-06-30, as YYYY-MM-DD. Empty when it is not a real day in the past. */
export function birthDay(typed: string, now = new Date()) {
  const t = typed.trim(), us = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t), iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  const [y, m, d] = us ? [us[3]!, us[1]!, us[2]!] : iso ? [iso[1]!, iso[2]!, iso[3]!] : ["", "", ""];
  const on = new Date(Number(y), Number(m) - 1, Number(d));
  if (!y || on.getFullYear() !== Number(y) || on.getMonth() !== Number(m) - 1 || on > now || now.getFullYear() - on.getFullYear() > 110) return "";
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}
/** Whole years old on a day. Both are YYYY-MM-DD. */
export const ageOn = (born: string, on: string) => Number(on.slice(0, 4)) - Number(born.slice(0, 4)) - (on.slice(5) < born.slice(5) ? 1 : 0);
/** "a", "a and b", "a, b and c". */
export const listed = (all: string[]) => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`);
