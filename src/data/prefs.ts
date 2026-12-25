import { useSyncExternalStore } from "react";
import type { TextSize } from "@/ui/theme";
import { keep, store } from "./keep";

export type Prefs = { theme: "auto" | "light" | "dark"; text: TextSize; /** Which side of their work a person with both a club job and a camp job last used. */ side: Side };
export type Side = "clubs" | "camp";
const prefs = store<Prefs>({ theme: "auto", text: "normal", side: "clubs" });
export const usePrefs = () => useSyncExternalStore(prefs.watch, prefs.get, prefs.get);
export function setPrefs(p: Partial<Prefs>) { prefs.set({ ...prefs.get(), ...p }); void keep.write("prefs", prefs.get()); }
export async function loadPrefs() { const p = await keep.read<Prefs>("prefs"); if (p) prefs.set({ ...prefs.get(), ...p }); }
