import { Image } from "expo-image";
import { usePathname, useRouter, type Href } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ComponentRef, type ReactNode } from "react";
import { Animated, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, type ScrollViewProps, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { queries, toast, useNoSignal, useRead, useStepWanted, useWaiting } from "@/data/app";
import { useNotices } from "@/data/notices";
import { useSession } from "@/data/session";
import { Icon } from "./icons";
import { Avatar, Badge, RoundBtn, Txt, Typing, type Caret, s } from "./kit";
import { isWeb, useLayout, useLook } from "./theme";
import { useWebPage } from "./web-page";
import { sideOf, usePerson, type Tab } from "@/data/person";
import { setPrefs, type Side } from "@/data/prefs";

/** An app window on an iPad has round close and resize buttons in its top corner. This says how far to stay from them, down or across. */
const onPad = Platform.OS === "ios" && Platform.isPad;
function useCorner(way: "vertical" | "horizontal") {
  const clear = useSafeAreaInsets({ cornerAdaptation: way }), plain = useSafeAreaInsets();
  return onPad ? clear : plain;
}

/* ---------- the menu: along the bottom, down the side as icons, or a full side menu ---------- */
export function Menu({ current, onPick }: { current: string; onPick: (t: Tab) => void }) {
  const { c } = useLook();
  const { nav } = useLayout();
  const inset = useSafeAreaInsets();
  const { top } = useCorner("vertical");
  const { tabs, both } = usePerson();
  // A link can open a page on the other side. The menu follows it there.
  useEffect(() => { const side = sideOf(current); if (both && side) setPrefs({ side }); }, [current, both]);
  const groups = useRead("events", "groups", {}, { every: 60_000 });
  const unread = groups.data?.groups.reduce((n, g) => n + (g.muted ? 0 : g.unread), 0) ?? 0;
  const side = nav === "side";
  const item = (t: Tab) => {
    const on = t.id === current, badge = t.id === "community" ? unread : 0;
    return (
      <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={badge ? `${t.label}, ${badge} new` : t.label} onPress={() => onPick(t)}
        style={({ pressed }) => [nav === "bar" ? { flex: 1, minHeight: 56 } : side ? { minHeight: 50, borderRadius: 16, paddingHorizontal: 14 } : { minHeight: 62, width: 80 }, { flexDirection: side ? "row" : "column", alignItems: "center", justifyContent: side ? "flex-start" : "center", gap: side ? 13 : 2, backgroundColor: side && on ? c.greenSoft : "transparent", opacity: pressed ? 0.6 : 1 }]}>
        <View style={side ? undefined : { paddingHorizontal: 17, paddingVertical: 4, borderRadius: 999, backgroundColor: on ? c.greenSoft : "transparent" }}><Icon name={t.icon} size={24} color={on ? c.greenText : c.soft} />{badge && !side ? <Badge n={badge} float /> : null}</View>
        <Txt kind="label" lines={1} color={on ? c.greenText : c.text} style={side ? { flex: 1, fontSize: 15.5 } : { fontSize: 12, lineHeight: 16 }}>{t.label}</Txt>
        {badge && side ? <Badge n={badge} /> : null}
      </Pressable>
    );
  };
  if (nav === "bar") return <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: c.card, paddingBottom: Math.max(inset.bottom, 6), paddingTop: 5, borderTopWidth: 1, borderTopColor: c.line }}>{tabs.main.map(item)}</View>;
  return (
    <View accessibilityRole="tablist" style={{ width: (side ? 232 : 92) + inset.left, paddingLeft: inset.left + (side ? 12 : 6), paddingRight: side ? 12 : 6, paddingTop: top, backgroundColor: c.card, borderRightWidth: 1, borderRightColor: c.line }}>
      {/* One dark strip behind the whole status bar. An iPad colors its clock and date together, so half white and half dark hides one of them. */}
      <View style={{ position: "absolute", top: 0, left: 0, right: -1, height: top, backgroundColor: c.bar }} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: side ? "flex-start" : "center", gap: 10, minHeight: 66, paddingLeft: side ? 6 : 0 }}><Logo />{side ? <Txt kind="h3" style={{ fontSize: 18 }}>IMAdventist</Txt> : null}</View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: side ? 3 : 5, paddingBottom: inset.bottom + 12, alignItems: side ? "stretch" : "center" }}>
        {tabs.main.map(item)}
        {tabs.more.length ? <View style={{ height: 1, backgroundColor: c.line, marginVertical: 8, alignSelf: "stretch" }} /> : null}
        {tabs.more.map(item)}
      </ScrollView>
    </View>
  );
}
const Logo = () => <View style={{ width: 40, height: 40, borderRadius: 11, backgroundColor: "#fff", padding: 3 }}><Image source={require("../../assets/images/logo.png")} style={{ flex: 1 }} contentFit="contain" accessible={false} /></View>;

/* ---------- typing on a phone ---------- */
/** The page or panel whose box was tapped last. A page under an open panel hears the keyboard too, and must stay where it is. */
let typingIn: object | null = null;

/** Scrolls like any page, and brings the box someone is typing in, with the button under it, above the keyboard. */
export function KeyScroll({ children, ...more }: ScrollViewProps) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null), at = useRef(0), tall = useRef(0), typing = useRef<Caret>("start");
  const soon = useRef<ReturnType<typeof setTimeout>>(undefined), going = useRef({ to: 0, until: 0 });
  const look = useCallback(() => {
    const box = isWeb || typingIn !== scroll || !Keyboard.isVisible() ? null : TextInput.State.currentlyFocusedInput(), page = scroll.current?.getInnerViewRef();
    if (box && page) box.measureLayout(page, (_x, y, _w, h) => {
      // While the page is still moving, judge from where it will stop.
      const from = Date.now() < going.current.until ? going.current.to : at.current;
      const go = (to: number) => { going.current = { to, until: Date.now() + 400 }; scroll.current?.scrollTo({ y: to, animated: true }); };
      const high = Math.max(0, y - 36);
      if (h + 60 > tall.current && typing.current !== "start") {
        // Longer than the space there is: follow the last line as it grows, and leave someone alone who is changing the middle.
        const last = y + h + 24 - tall.current;
        if (typing.current === "end" && from < last) go(last);
        return;
      }
      const low = y + h + 110 - tall.current;
      if (from < low || from > high) go(Math.min(Math.max(low, 0), high));
    }, () => {});
  }, []);
  // Moving from one box to the next sends several signs at once, the first of them about the old box. One look after the last is enough.
  const reveal = useCallback(() => { clearTimeout(soon.current); soon.current = setTimeout(look, 60); }, [look]);
  useEffect(() => () => clearTimeout(soon.current), []);
  const asked = useCallback((caret: Caret) => { typingIn = scroll; typing.current = caret; reveal(); }, [reveal]);
  useEffect(() => { const up = Keyboard.addListener("keyboardDidShow", reveal); return () => up.remove(); }, [reveal]);
  return (
    <Typing.Provider value={asked}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={(e) => { at.current = e.nativeEvent.contentOffset.y; }} onLayout={(e) => {
        const { height } = e.nativeEvent.layout, less = height < tall.current;
        tall.current = height;
        // Less room can hide the box. More room, as when the keyboard closes, can't.
        if (less) reveal();
      }} {...more}>{children}</ScrollView>
    </Typing.Provider>
  );
}

/* ---------- one screen ---------- */
export function Screen({ title, detail, hero, children, foot, back, wide, plain, end, signingIn }: { title?: string; detail?: string; hero?: ReactNode; children: ReactNode; foot?: ReactNode; back?: boolean; wide?: boolean; plain?: boolean; end?: ReactNode; signingIn?: boolean }) {
  const { c, scale } = useLook();
  const l = useLayout();
  const inset = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const pad = { paddingLeft: l.gutter + (l.nav === "bar" ? inset.left : 0), paddingRight: l.gutter + inset.right };
  // On a narrow screen with large words, what sits beside the title goes under it, so no word of the title breaks.
  const under = !!end && l.width < 300 * scale;
  const refresh = async () => { setBusy(true); await queries.invalidateQueries(); setBusy(false); };
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar back={back} signingIn={signingIn} />
      {back ? null : <SideSwitch />}
      <SignalNote />
      {plain ? <View style={[{ flex: 1 }, pad]}>{children}</View> : (
        <KeyScroll keyboardDismissMode="interactive" contentContainerStyle={{ paddingBottom: 30 }} refreshControl={<RefreshControl refreshing={busy} onRefresh={() => { void refresh(); }} tintColor={c.green} />}>
          {hero}
          <View style={[pad, { gap: 16, paddingTop: hero ? 4 : 18, width: "100%", maxWidth: wide ? undefined : l.maxWidth, alignSelf: "center" }]}>
            {title ? <View style={under ? { gap: 10 } : s.between}><View style={[under ? null : s.flex, { gap: 3 }]}><Txt kind="h1">{title}</Txt>{detail ? <Txt soft>{detail}</Txt> : null}</View>{end}</View> : null}
            {children}
          </View>
        </KeyScroll>
      )}
      {back ? <Toaster /> : null}
      {foot ? <View style={[pad, { paddingVertical: 10, backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.line, boxShadow: c.shadow }]}><View style={{ width: "100%", maxWidth: l.maxWidth, alignSelf: "center" }}>{foot}</View></View> : null}
    </KeyboardAvoidingView>
  );
}

function TopBar({ back, signingIn }: { back?: boolean; signingIn?: boolean }) {
  const { c } = useLook();
  const l = useLayout();
  const inset = useSafeAreaInsets();
  const { left } = useCorner("horizontal");
  const router = useRouter();
  const path = usePathname();
  const session = useSession();
  const n = useNotices().unread;
  const [, tab, ...inside] = path.split("/");
  const goBack = () => { if (router.canGoBack()) router.back(); else router.replace((inside.length ? `/${tab}` : "/") as Href); };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: c.bar, paddingTop: inset.top + (l.short ? 4 : 9), paddingBottom: l.short ? 4 : 9, paddingLeft: 13 + (l.nav === "bar" ? left : 0), paddingRight: 13 + inset.right }}>
      {back || inside.length ? <RoundBtn icon="back" label="Back" color="#fff" bg="rgba(255,255,255,0.14)" onPress={goBack} /> : l.nav === "bar" ? <Logo /> : null}
      <View style={{ flex: 1 }} />
      {session ? (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={`${session.name}. Open my page`} onPress={() => router.navigate("/me")} style={{ flexDirection: "row", alignItems: "center", gap: 9, minHeight: 46, flexShrink: 1, maxWidth: 230, paddingLeft: 5, paddingRight: 14, borderRadius: 999, borderWidth: 1.5, borderColor: c.gold, backgroundColor: "rgba(255,255,255,0.1)" }}><Avatar name={session.name} size={34} /><Txt kind="label" color="#fff" lines={1} style={{ flexShrink: 1 }}>{session.name}</Txt></Pressable>
          <RoundBtn icon="bell" label="Alerts" badge={n} color="#fff" bg="rgba(255,255,255,0.14)" onPress={() => router.push("/notices")} />
        </>
      ) : signingIn ? <View style={{ minHeight: 46 }} /> : <Pressable accessibilityRole="button" onPress={() => router.push("/sign-in")} style={{ minHeight: 46, justifyContent: "center", paddingHorizontal: 20, borderRadius: 999, backgroundColor: c.gold }}><Txt kind="label" color={c.onGold}>Sign in</Txt></Pressable>}
    </View>
  );
}

/** Clubs or Camp, for someone who works in both. It changes the menu and starts at that side's home. */
function SideSwitch() {
  const { c } = useLook();
  const l = useLayout();
  const router = useRouter();
  const { both, side } = usePerson();
  const [, tab, ...inside] = usePathname().split("/");
  // A phone on its side has little height, so there it shows on Home only.
  if (!both || inside.length || (l.short && tab)) return null;
  const pick = (to: Side) => { if (to === side) return; setPrefs({ side: to }); router.navigate("/"); };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Which work to show" style={{ flexDirection: "row", justifyContent: "center", gap: 6, backgroundColor: c.bar, paddingHorizontal: 13, paddingBottom: 9 }}>
      {([["clubs", "Clubs", "club"], ["camp", "Camp", "camp"]] as const).map(([id, label, icon]) => { const on = id === side; return (
        <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={() => pick(id)} style={{ flex: 1, maxWidth: 220, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 999, backgroundColor: on ? c.gold : "rgba(255,255,255,0.14)" }}><Icon name={icon} size={20} color={on ? c.onGold : "#fff"} /><Txt kind="label" color={on ? c.onGold : "#fff"}>{label}</Txt></Pressable>
      ); })}
    </View>
  );
}

function SignalNote() {
  const { c } = useLook();
  const router = useRouter();
  const off = useNoSignal();
  const session = useSession();
  const wanted = useStepWanted();
  const list = useWaiting();
  const bad = list.filter((w) => w.refused).length;
  if (session?.ended) return <Pressable accessibilityRole="button" onPress={() => router.push("/sign-in")} style={{ minHeight: 48, padding: 10, alignItems: "center", justifyContent: "center", backgroundColor: c.goldSoft }}><Txt kind="label" center color={c.goldText}>Your sign-in has ended. Tap to sign in again.{list.length ? " Your saved work is kept." : ""}</Txt></Pressable>;
  if (!off && !list.length) return null;
  const words = bad ? `${bad} saved ${bad === 1 ? "change needs" : "changes need"} a look` : wanted && list.length ? "Confirm it’s you to send your saved work" : list.length ? `${list.length} saved ${list.length === 1 ? "change is" : "changes are"} waiting to send` : "Practicing with no signal";
  return <Pressable accessibilityRole="button" onPress={() => router.push("/waiting")} style={{ flexDirection: "row", gap: 9, alignItems: "center", justifyContent: "center", minHeight: 44, paddingHorizontal: 14, backgroundColor: bad ? c.redSoft : c.goldSoft }}><Icon name={bad ? "alert" : "clock"} size={19} color={bad ? c.redText : c.goldText} /><Txt kind="label" color={bad ? c.redText : c.goldText}>{words}</Txt></Pressable>;
}

/** True while a page waits behind the second step. A panel is its own layer on a phone, so it has to hide itself. */
export const Covered = createContext(false);

/** A panel that slides up on a phone and sits in the middle on a tablet. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { c } = useLook();
  const l = useLayout();
  const inset = useSafeAreaInsets();
  const covered = useContext(Covered);
  const middle = l.width >= 600;
  return (
    <Modal visible={open && !covered} transparent animationType={middle ? "fade" : "slide"} onRequestClose={onClose} supportedOrientations={["portrait", "landscape"]} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: middle ? "center" : "flex-end", alignItems: "center", backgroundColor: "rgba(0,20,33,0.55)" }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
        <View accessibilityViewIsModal style={{ width: "100%", maxWidth: middle ? 540 : undefined, maxHeight: "88%", backgroundColor: c.bg, borderRadius: 28, ...(c.dark ? { borderWidth: 1, borderColor: c.edge } : {}), ...(middle ? {} : { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }), overflow: "hidden" }}>
          <View style={[s.between, { paddingLeft: 20, paddingRight: 12, paddingTop: 14, paddingBottom: 6 }]}><Txt kind="h2" style={s.flex}>{title}</Txt><RoundBtn icon="close" label="Close" onPress={onClose} /></View>
          <KeyScroll contentContainerStyle={{ padding: 18, paddingTop: 6, gap: 14, paddingBottom: 18 + (middle ? 0 : inset.bottom) }}>{children}</KeyScroll>
        </View>
        <Toaster />
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Short messages, near the top so they never cover the button someone is about to press.
 *  A panel or a pop-up page is its own layer on a phone, so each of those has one too. */
export function Toaster() {
  const { c } = useLook();
  const inset = useSafeAreaInsets();
  const now = useSyncExternalStore(toast.watch, toast.get, toast.get);
  const [fade] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!now) return;
    // Each message clears only itself. A newer one may have taken its place while it faded.
    Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => Animated.timing(fade, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => { if (toast.get() === now) toast.set(null); }), now.bad ? 6500 : 3600);
    return () => clearTimeout(timer.current);
  }, [now, fade]);
  if (!now) return null;
  return <Animated.View pointerEvents="none" style={{ position: "absolute", left: 14, right: 14, top: inset.top + 72, alignItems: "center", opacity: fade }}><View accessibilityLiveRegion="assertive" accessibilityRole="alert" style={{ flexDirection: "row", gap: 10, alignItems: "center", maxWidth: 560, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 13, backgroundColor: now.bad ? c.redSoft : c.dark ? "#e4edf1" : "#00283f", borderWidth: now.bad ? 1.5 : 0, borderColor: c.red }}><Icon name={now.bad ? "alert" : "check"} size={21} color={now.bad ? c.redText : c.dark ? "#00283f" : c.gold} /><Txt bold color={now.bad ? c.redText : c.dark ? "#00283f" : "#fff"} style={{ flexShrink: 1 }}>{now.text}</Txt></View></Animated.View>;
}

/** Links the systems send: an app path, or `web:` for a page on the website. */
export function useFollow() {
  const router = useRouter();
  const web = useWebPage();
  return (link: string) => { if (link.startsWith("web:")) void web(link.slice(4)); else if (link.startsWith("/")) router.navigate(link as Href); };
}
