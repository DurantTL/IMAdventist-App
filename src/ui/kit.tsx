import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Children, createContext, useContext, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import { explain } from "@/data/app";
import { portraits } from "./portraits";
import { Icon } from "./icons";
import { font, useLayout, useLook } from "./theme";

/* ---------- words ---------- */
type Kind = "h1" | "h2" | "h3" | "body" | "small" | "label";
const sizes: Record<Kind, [number, number, string]> = { h1: [27, 33, font.heavy], h2: [19, 25, font.bold], h3: [16, 22, font.bold], body: [16, 23, font.regular], small: [14, 20, font.regular], label: [14, 20, font.bold] };
export function Txt({ kind = "body", soft, color, bold, center, style, children, lines, selectable }: { kind?: Kind; soft?: boolean; color?: string; bold?: boolean; center?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number; selectable?: boolean }) {
  const { c, scale } = useLook();
  const [size, line, family] = sizes[kind];
  const heading = kind === "h1" || kind === "h2" || kind === "h3";
  return <Text numberOfLines={lines} selectable={selectable} accessibilityRole={heading ? "header" : undefined} maxFontSizeMultiplier={1.8}
    style={[{ fontSize: size * scale, lineHeight: line * scale, fontFamily: bold ? font.bold : family, color: color ?? (soft ? c.soft : heading ? c.title : c.text) }, center && { textAlign: "center" }, style]}>{children}</Text>;
}

/* ---------- boxes ---------- */
export function Card({ title, end, children, style, tone }: { title?: string; end?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle>; tone?: "gold" | "red" }) {
  const { c } = useLook();
  return (
    <View style={[{ backgroundColor: tone === "gold" ? c.goldSoft : tone === "red" ? c.redSoft : c.card, borderRadius: 24, padding: 17, gap: 11, boxShadow: c.shadow }, style]}>
      {title ? <View style={s.between}><Txt kind="h2" style={s.flex}>{title}</Txt>{end}</View> : null}
      {children}
    </View>
  );
}
/** Two columns when there is room, one when there is not. The second column is the narrower one. */
export function Cols({ children, even }: { children: ReactNode; even?: boolean }) {
  const { wide } = useLayout();
  const [a, b] = Children.toArray(children);
  if (!wide) return <View style={{ gap: 14 }}>{a}{b}</View>;
  return <View style={{ flexDirection: "row", gap: 18, alignItems: "flex-start" }}><View style={{ flex: even ? 1 : 1.35, gap: 16, minWidth: 0 }}>{a}</View><View style={{ flex: 1, gap: 16, minWidth: 0 }}>{b}</View></View>;
}
export const Stack = ({ children, gap = 14, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) => <View style={[{ gap }, style]}>{children}</View>;
export const Wrap = ({ children, gap = 8 }: { children: ReactNode; gap?: number }) => <View style={{ flexDirection: "row", flexWrap: "wrap", gap, alignItems: "center" }}>{children}</View>;
/** Cards of the same kind side by side, as many as fit. */
export function Grid({ children, min = 280 }: { children: ReactNode; min?: number }) {
  const [w, setW] = useState(0);
  const gap = 14;
  const n = Math.max(1, Math.floor((w + gap) / (min + gap)));
  // An iPad may round the width up, and a card a hair too wide drops to the next row. So leave a point spare.
  return <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: "row", flexWrap: "wrap", gap }}>{w ? Children.map(children, (x) => <View style={{ width: n === 1 ? "100%" : Math.floor((w - 1 - gap * (n - 1)) / n) }}>{x}</View>) : null}</View>;
}

/* ---------- buttons ---------- */
type Tone = "gold" | "navy" | "plain" | "green" | "red" | "link";
export function Btn({ label, onPress, tone = "plain", icon, busy, disabled, wide, small, hint }: { label: string; onPress: () => unknown; tone?: Tone; icon?: string; busy?: boolean; disabled?: boolean; wide?: boolean; small?: boolean; hint?: string }) {
  const { c } = useLook();
  const look = { gold: [c.gold, c.gold, c.onGold], navy: [c.dark ? c.sunk : c.bar, c.dark ? c.edge : c.bar, "#fff"], green: [c.green, c.green, c.onGreen], red: [c.dark ? c.redSoft : c.red, c.red, c.dark ? c.redText : "#fff"], plain: [c.card, c.edge, c.title], link: ["transparent", "transparent", c.title] }[tone] as [string, string, string];
  const off = disabled || busy;
  // A second tap while the first is still working does nothing.
  const going = useRef(false);
  const press = async () => { if (going.current) return; going.current = true; try { await onPress(); } finally { going.current = false; } };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} onPress={() => { void press(); }}
      style={({ pressed }) => [{ minHeight: wide ? 54 : small ? 44 : 48, paddingHorizontal: tone === "link" ? 6 : small ? 14 : 20, paddingVertical: 8, borderRadius: 999, borderWidth: 1.5, backgroundColor: look[0], borderColor: look[1], flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: off ? 0.55 : 1, transform: [{ scale: pressed ? 0.975 : 1 }] }, wide ? { alignSelf: "stretch" } : { alignSelf: "flex-start" }]}>
      {busy ? <ActivityIndicator size="small" color={look[2]} /> : icon ? <Icon name={icon} size={20} color={look[2]} /> : null}
      <Txt kind="label" color={look[2]} center style={[{ flexShrink: 1 }, wide && { fontSize: 17 }, tone === "link" && { textDecorationLine: "underline" }]}>{label}</Txt>
    </Pressable>
  );
}
export function RoundBtn({ icon, label, onPress, color, bg, badge }: { icon: string; label: string; onPress: () => void; color?: string; bg?: string; badge?: number }) {
  const { c } = useLook();
  return <Pressable accessibilityRole="button" accessibilityLabel={badge ? `${label}, ${badge} new` : label} onPress={onPress} style={({ pressed }) => [s.round, { backgroundColor: bg ?? c.sunk, opacity: pressed ? 0.7 : 1 }]}><Icon name={icon} size={23} color={color ?? c.title} />{badge ? <Badge n={badge} float /> : null}</Pressable>;
}
export function Chips<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; label?: string }) {
  const { c } = useLook();
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{options.map(([v, text]) => <Chip key={v} on={v === value} label={text} onPress={() => onChange(v)} c={c} />)}</View>;
}
function Chip({ on, label, onPress, c }: { on: boolean; label: string; onPress: () => void; c: ReturnType<typeof useLook>["c"] }) {
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress} style={{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 8, justifyContent: "center", borderRadius: 999, borderWidth: 1.5, borderColor: on ? c.green : c.edge, backgroundColor: on ? c.green : c.card }}><Txt kind="label" color={on ? c.onGreen : c.title}>{label}</Txt></Pressable>;
}
/** A chip that turns on and off by itself, for choosing several. */
export function Toggle({ on, label, onPress, disabled, detail }: { on: boolean; label: string; onPress: () => void; disabled?: boolean; detail?: string }) {
  const { c } = useLook();
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !!disabled }} accessibilityLabel={detail ? `${label}. ${detail}` : label} disabled={disabled} onPress={onPress} style={{ minHeight: 44, paddingHorizontal: 15, paddingVertical: 8, justifyContent: "center", borderRadius: 18, borderWidth: 1.5, borderColor: on ? c.green : c.edge, backgroundColor: on ? c.greenSoft : c.card, opacity: disabled ? 0.55 : 1 }}><Txt kind="label" color={on ? c.greenText : c.title}>{on ? "✓ " : ""}{label}</Txt>{detail ? <Txt kind="small" soft>{detail}</Txt> : null}</Pressable>;
}
export function Check({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: string }) {
  const { c } = useLook();
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={children} onPress={() => onChange(!on)} style={{ flexDirection: "row", gap: 12, minHeight: 48, alignItems: "center" }}><View style={{ width: 28, height: 28, borderRadius: 9, borderWidth: 2, borderColor: on ? c.green : c.edge, backgroundColor: on ? c.green : c.card, alignItems: "center", justifyContent: "center" }}>{on ? <Icon name="check" size={18} color={c.onGreen} /> : null}</View><Txt style={s.flex}>{children}</Txt></Pressable>;
}
export function Counter({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><RoundBtn icon="minus" label={`One less ${label}`} onPress={() => onChange(Math.max(0, value - 1))} /><Txt kind="h2" center style={{ minWidth: 34 }}>{value}</Txt><RoundBtn icon="plus" label={`One more ${label}`} onPress={() => onChange(value + 1)} /></View>;
}

/* ---------- small marks ---------- */
export function Pill({ children, tone }: { children: string; tone?: "ok" | "warn" | "bad" }) {
  const { c } = useLook();
  const [bg, fg] = tone === "ok" ? [c.greenSoft, c.greenText] : tone === "warn" ? [c.goldSoft, c.goldText] : tone === "bad" ? [c.redSoft, c.redText] : [c.press, c.text];
  return <View style={{ alignSelf: "flex-start", backgroundColor: bg, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 3 }}><Txt kind="label" color={fg} style={{ fontSize: 13 }}>{children}</Txt></View>;
}
export function Badge({ n, float }: { n: number; float?: boolean }) {
  const { c } = useLook();
  return <View style={[{ minWidth: 21, height: 21, paddingHorizontal: 5, borderRadius: 11, backgroundColor: c.gold, alignItems: "center", justifyContent: "center" }, float && { position: "absolute", top: -3, right: -4 }]}><Text allowFontScaling={false} style={{ fontFamily: font.heavy, fontSize: 12, color: c.onGold }}>{n > 99 ? "99+" : n}</Text></View>;
}
export function IconDot({ name, size = 42 }: { name: string; size?: number }) {
  const { c } = useLook();
  return <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: c.greenSoft, alignItems: "center", justifyContent: "center" }}><Icon name={name} size={size * 0.5} color={c.greenText} /></View>;
}
export function Avatar({ name, size = 44, dim, photo }: { name: string; size?: number; dim?: boolean; photo?: string }) {
  const { c } = useLook();
  if (photo) return <Image source={picture(photo)} style={{ width: size, height: size, borderRadius: size / 2, opacity: dim ? 0.45 : 1 }} contentFit="cover" accessible={false} />;
  const art = portraits(name);
  if (art) return <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: "#dbe9ee", opacity: dim ? 0.45 : 1 }}>{art(size)}</View>;
  const words = name.trim().split(/\s+/);
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.green, alignItems: "center", justifyContent: "center", opacity: dim ? 0.45 : 1 }}><Text allowFontScaling={false} style={{ fontFamily: font.bold, color: "#fff", fontSize: size * 0.36 }}>{((words[0]?.[0] ?? "") + (words.length > 1 ? words.at(-1)![0] : "")).toUpperCase()}</Text></View>;
}
export function Meter({ value, of, label }: { value: number; of: number; label: string }) {
  const { c } = useLook();
  return <View accessible accessibilityLabel={`${value} of ${of} ${label}`} style={{ gap: 7 }}><View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}><Txt kind="h1" style={{ fontSize: 34, lineHeight: 40 }}>{value}</Txt><Txt soft>of {of} {label}</Txt></View><View style={{ height: 10, borderRadius: 5, backgroundColor: c.line, overflow: "hidden" }}><View style={{ width: `${of ? (value / of) * 100 : 0}%`, height: 10, borderRadius: 5, backgroundColor: c.green }} /></View></View>;
}
export function Ring({ value, of, size = 92 }: { value: number; of: number; size?: number }) {
  const { c } = useLook();
  const r = 42, all = 2 * Math.PI * r;
  return <View accessible accessibilityLabel={`${value} of ${of}`} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}><Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}><G rotation={-90} origin="50,50"><Circle cx={50} cy={50} r={r} stroke={c.line} strokeWidth={11} fill="none" /><Circle cx={50} cy={50} r={r} stroke={c.green} strokeWidth={11} fill="none" strokeLinecap="round" strokeDasharray={`${of ? (value / of) * all : 0} ${all}`} /></G></Svg><Text allowFontScaling={false} style={{ fontFamily: font.heavy, fontSize: size * 0.26, color: c.title }}>{value}</Text><Text allowFontScaling={false} style={{ fontFamily: font.semi, fontSize: size * 0.13, color: c.soft }}>of {of}</Text></View>;
}

/* ---------- lines in a card ---------- */
export function Row({ title, detail, icon, lead, end, status, onPress, first, badge }: { title: string; detail?: string; /** What `end` says, for a screen reader. */ status?: string; icon?: string; lead?: ReactNode; end?: ReactNode; onPress?: () => void; first?: boolean; badge?: number }) {
  const { c } = useLook();
  const inside = <>{lead ?? (icon ? <IconDot name={icon} /> : null)}<View style={s.flex}><Txt bold>{title}</Txt>{detail ? <Txt kind="small" soft>{detail}</Txt> : null}</View>{badge ? <Badge n={badge} /> : null}{end ?? (onPress ? <Icon name="next" size={18} color={c.soft} /> : null)}</>;
  const line: ViewStyle = { flexDirection: "row", gap: 12, alignItems: "center", minHeight: 56, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderTopColor: c.line };
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={[title, detail, status, badge ? `${badge} new` : ""].filter(Boolean).join(". ")} onPress={onPress} style={({ pressed }) => [line, pressed && { backgroundColor: c.press }]}>{inside}</Pressable> : <View style={line}>{inside}</View>;
}

/* ---------- typing ---------- */
/** Asks the page around a box to keep it in view while someone types. */
export type Caret = "start" | "middle" | "end";
export const Typing = createContext<(caret: Caret) => void>(() => {});
export function Field({ label, error, hint, area, ...input }: { label: string; error?: string | null; hint?: string; area?: boolean } & TextInputProps) {
  const { c, scale } = useLook();
  const [on, setOn] = useState(false);
  const reveal = useContext(Typing), atEnd = useRef(true);
  return (
    <View style={{ gap: 6 }}>
      <Txt kind="label">{label}</Txt>
      {hint ? <Txt kind="small" soft>{hint}</Txt> : null}
      <TextInput keyboardAppearance={c.dark ? "dark" : "light"} accessibilityLabel={label} accessibilityHint={error ?? hint} multiline={area} placeholderTextColor={c.soft} maxFontSizeMultiplier={1.8} {...input} onFocus={(e) => { setOn(true); reveal("start"); input.onFocus?.(e); }} onSelectionChange={(e) => { atEnd.current = e.nativeEvent.selection.end >= (input.value?.length ?? 0); }} onContentSizeChange={() => { if (on) reveal(atEnd.current ? "end" : "middle"); }} onBlur={(e) => { setOn(false); input.onBlur?.(e); }}
        style={[{ minHeight: area ? 96 : 50, borderWidth: on ? 2 : 1.5, borderColor: error ? c.red : on ? c.green : c.edge, borderRadius: 16, paddingHorizontal: 15, paddingVertical: 11, fontFamily: font.regular, fontSize: 16 * scale, color: c.text, backgroundColor: c.card, textAlignVertical: area ? "top" : "center" }, input.style]} />
      {error ? <View accessibilityLiveRegion="polite"><Txt kind="small" color={c.dark ? c.redText : c.red} bold>{error}</Txt></View> : null}
    </View>
  );
}
export function Search({ value, onChange, label }: { value: string; onChange: (t: string) => void; label: string }) {
  const { c, scale } = useLook();
  const reveal = useContext(Typing);
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 50, borderRadius: 999, borderWidth: 1.5, borderColor: c.edge, backgroundColor: c.card, paddingHorizontal: 16 }}><Icon name="find" size={21} color={c.soft} /><TextInput keyboardAppearance={c.dark ? "dark" : "light"} accessibilityLabel={label} placeholder={label} placeholderTextColor={c.soft} value={value} onChangeText={onChange} onFocus={() => reveal("start")} autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" style={{ flex: 1, minWidth: 0, minHeight: 46, fontFamily: font.regular, fontSize: 16 * scale, color: c.text, outlineWidth: 0 }} /></View>;
}

/* ---------- pictures ---------- */
export const pictures: Record<string, number> = { sunset: require("../../assets/images/sunset.jpg"), nature: require("../../assets/images/nature.jpg"), tower: require("../../assets/images/tower.jpg"), dock: require("../../assets/images/dock.jpg"), campfire: require("../../assets/images/campfire.jpg") };
export const picture = (name: string) => pictures[name] ?? (name.startsWith("https://") ? { uri: name } : pictures.sunset!);
const TREES = "M0 46V38Q200 31 400 37T800 36T1200 37T1600 37V46Z" + Array.from({ length: 74 }, (_, i) => {
  if (i % 9 === 4 || i % 13 === 7) return "";
  const x = i * 22 + ((i * 7) % 9), h = 16 + ((i * 29) % 17), w = 6 + h * 0.22, y = 41;
  return `M${x} ${y - h}l${w * 0.55} ${h * 0.36}h${-w * 0.2}l${w * 0.4} ${h * 0.3}h${-w * 0.2}l${w * 0.45} ${h * 0.34}h${-w * 2}l${w * 0.45} ${-h * 0.34}h${-w * 0.2}l${w * 0.4} ${-h * 0.3}h${-w * 0.2}Z`;
}).join("");
/** The big picture at the top of a page, with the tree line along the bottom. */
export function Hero({ image, title, detail, children }: { image: string; title: string; detail?: string; children?: ReactNode }) {
  const { c } = useLook();
  const { short, wide, gutter } = useLayout();
  return (
    <View style={{ minHeight: short ? 150 : wide ? 300 : 232, backgroundColor: c.bar, justifyContent: "flex-end" }}>
      <Image source={picture(image)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: "50%", top: "60%" }} transition={250} accessible={false} />
      <LinearGradient colors={["rgba(0,59,92,0.75)", "rgba(0,59,92,0.15)", "rgba(0,28,46,0.88)"]} locations={[0, 0.25, 0.65]} style={StyleSheet.absoluteFill} />
      <View style={{ paddingHorizontal: gutter + 4, paddingTop: 26, paddingBottom: 48, gap: 4, width: "100%", maxWidth: 1180, alignSelf: "center" }}>
        {children}
        <Txt kind="h1" color="#fff" style={{ fontSize: wide ? 40 : 31, lineHeight: wide ? 48 : 38 }}>{title}</Txt>
        {detail ? <Txt color="#e8f2f7">{detail}</Txt> : null}
      </View>
      <Svg width="100%" height={46} viewBox="0 0 1600 46" preserveAspectRatio="xMidYMax slice" style={{ position: "absolute", bottom: -1, left: 0, right: 0 }} accessible={false}><Path d={TREES} fill={c.bg} /></Svg>
    </View>
  );
}
export function Poster({ image, title, detail, tag, mark, onPress, height = 214 }: { image: string; title: string; detail: string; tag?: string; mark?: string; onPress: () => void; height?: number }) {
  const { c } = useLook();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[title, detail, tag, mark].filter(Boolean).join(". ")} onPress={onPress} style={({ pressed }) => ({ height, borderRadius: 26, overflow: "hidden", backgroundColor: c.bar, justifyContent: "flex-end", transform: [{ scale: pressed ? 0.985 : 1 }] })}>
      <Image source={picture(image)} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} accessible={false} />
      <LinearGradient colors={["rgba(0,28,46,0)", "rgba(0,28,46,0.93)"]} locations={[0.25, 0.85]} style={StyleSheet.absoluteFill} />
      <View style={{ position: "absolute", top: 13, left: 13, right: 13, flexDirection: "row", justifyContent: "space-between" }}>{tag ? <View style={[s.tag, { backgroundColor: "#fff" }]}><Txt kind="label" color="#003b5c">{tag}</Txt></View> : <View />}{mark ? <View style={[s.tag, { backgroundColor: "#267357" }]}><Txt kind="label" color="#fff">{mark}</Txt></View> : null}</View>
      <View style={{ padding: 17 }}><Txt kind="h2" color="#fff" style={{ fontSize: 21, lineHeight: 27 }}>{title}</Txt><Txt kind="small" color="#e3edf2">{detail}</Txt></View>
    </Pressable>
  );
}
export function Quick({ items }: { items: { icon: string; label: string; onPress: () => void; badge?: number }[] }) {
  const { c } = useLook();
  return <View style={{ flexDirection: "row", justifyContent: "space-around", flexWrap: "wrap", rowGap: 10 }}>{items.map((i) => <Pressable key={i.label} accessibilityRole="button" accessibilityLabel={i.badge ? `${i.label}, ${i.badge} new` : i.label} onPress={i.onPress} style={({ pressed }) => ({ alignItems: "center", gap: 7, minWidth: 64, opacity: pressed ? 0.7 : 1 })}><View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: c.green, alignItems: "center", justifyContent: "center" }}><Icon name={i.icon} size={26} color="#fff" />{i.badge ? <Badge n={i.badge} float /> : null}</View><Txt kind="label" center>{i.label}</Txt></Pressable>)}</View>;
}

/* ---------- waiting, empty and wrong ---------- */
export function Empty({ children, icon = "check", action }: { children: string; icon?: string; action?: ReactNode }) {
  return <View style={{ alignItems: "center", gap: 12, paddingVertical: 22, paddingHorizontal: 12 }}><IconDot name={icon} size={58} /><Txt soft center>{children}</Txt>{action ? <View style={{ alignItems: "center" }}>{action}</View> : null}</View>;
}
type Read<T> = { data: T | undefined; error: unknown; isPending: boolean; refetch: () => unknown };
/** Shows what was read, or a clear state while it loads or when it cannot. Saved screens keep showing without a signal. */
export function Loaded<T>({ from, children }: { from: Read<T>; children: (data: T) => ReactNode }) {
  const { c } = useLook();
  if (from.data !== undefined) return <>{children(from.data)}</>;
  if (from.error) return <Card><Empty icon="alert" action={<Btn label="Try again" onPress={() => { from.refetch(); }} />}>{explain(from.error)}</Empty></Card>;
  return <View accessible accessibilityLabel="Loading" style={{ paddingVertical: 50 }}><ActivityIndicator size="large" color={c.green} /></View>;
}
export const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  line: { flexDirection: "row", alignItems: "center", gap: 10 }, round: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" }, tag: { borderRadius: 999, paddingHorizontal: 13, paddingVertical: 4 },
});
