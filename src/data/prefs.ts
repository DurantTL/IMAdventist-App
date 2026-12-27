import { useSyncExternalStore } from "react";
import type { TextSize } from "@/ui/theme";
import { keep, store } from "./keep";
import { session } from "./session";

export type Prefs = { theme: "auto" | "light" | "dark"; text: TextSize; /** Which side of their work a person with both a club job and a camp job last used. */ side: Side };
export type Side = "clubs" | "camp";
type Everyone = Record<string, Prefs>;

const plain: Prefs = { theme: "auto", text: "normal", side: "clubs" };
/** Each person on a shared phone or tablet has their own look. Someone not signed in has one too. */
const everyone = store<Everyone>({});
const who = () => session.get()?.personId ?? "visitor";
export const getPrefs = () => everyone.get()[who()] ?? plain;
const watch = (w: () => void) => { const a = everyone.watch(w), b = session.watch(w); return () => { a(); b(); }; };
export const usePrefs = () => useSyncExternalStore(watch, getPrefs, getPrefs);

const others = () => Object.entries(everyone.get()).filter(([id]) => id !== who());
const save = (next: [string, Prefs][]) => { everyone.set(Object.fromEntries(next)); void keep.write("prefs", everyone.get()); };
/** The last twenty people are remembered, so a shared tablet does not fill up. */
export function setPrefs(p: Partial<Prefs>) { save([...others().slice(-19), [who(), { ...getPrefs(), ...p }]]); }
export function forgetPrefs() { save(others()); }
/** Call this once the saved sign-in is open. An older app kept one look for everyone, and that goes to whoever is signed in. */
export async function loadPrefs() {
  const saved = await keep.read<Everyone | Prefs>("prefs");
  if (saved) everyone.set(typeof saved.theme === "string" ? { [who()]: { ...plain, ...saved as Prefs } } : saved as Everyone);
}
