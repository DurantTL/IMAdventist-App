import { useRouter } from "expo-router";
import { config } from "@/config";
import { ScrollView, View } from "react-native";
import { useRead } from "@/data/app";
import { groupOpen, linkOpen } from "@/data/areas";
import { looksAfterClubs, usePerson } from "@/data/person";
import { steppedUp } from "@/data/session";
import type { Todo } from "@/contract/events";
import { useClubView } from "@/features/club-view";
import { CampBoard, DayPlan } from "@/features/camp-parts";
import { Avatar, Btn, Card, Cols, Empty, Grid, Hero, Loaded, Pill, Poster, Quick, Row, Txt, s } from "@/ui/kit";
import { Screen, useFollow } from "@/ui/shell";
import { useLayout, useLook } from "@/ui/theme";
import { ago, count, shortDay, until } from "@/ui/when";

export default function Home() {
  const p = usePerson();
  const home = useRead("events", "home", {}, { enabled: !p.visitor });
  const today = useRead("camp", "today", {}, { enabled: !!p.campRole });
  const mine = useClubsLine(p);
  if (p.visitor) return <Visitor />;
  const todos = gather(p, today.data?.todos ?? [], [...mine, ...(home.data?.todos ?? [])]);
  const now = today.data?.plan.find((x) => x.now);
  return (
    <Screen hero={p.atCamp ? <Hero image="dock" title={now?.title ?? "Good morning"} detail={today.data ? `${today.data.day} · ${today.data.week}` : "Camp Heritage"} />
      : <Hero image="sunset" title={home.data?.greeting ?? `Hi, ${p.session?.name.split(" ")[0] ?? ""}`} detail={p.me?.roleText} />}>
      <Cols>
        <View style={{ gap: 18 }}>
          {p.atCamp ? <CampBoard /> : null}
          {home.data || today.data ? <FirstUp todos={todos} /> : <Loaded from={home}>{() => null}</Loaded>}
          {p.atCamp || !groupOpen("events") ? null : <ComingUp />}
        </View>
        <View style={{ gap: 18 }}>
          {p.atCamp ? <DayPlan /> : null}
          {groupOpen("family") && (p.campFamily || p.roles.includes("parent")) ? <Children /> : null}
          <Shortcuts />
          {groupOpen("community") ? <WhatsNew /> : null}
        </View>
      </Cols>
    </Screen>
  );
}

/** How a leader's clubs are doing. What is past due waits for the second step, like the Clubs page itself. */
function useClubsLine(p: ReturnType<typeof usePerson>): Todo[] {
  const leads = looksAfterClubs(p.roles) && groupOpen("clubs");
  const { view, open } = useClubView(leads);
  const area = useRead("events", "areaClubs", {}, { enabled: leads && open });
  if (!leads) return [];
  const line = { id: "clubs", action: "See the clubs", icon: "club", link: "/clubs" };
  if (!steppedUp(p.session)) return [{ ...line, title: "Check on your clubs", detail: "Confirm it’s you to see what is past due" }];
  if (view.data && !open) return [{ ...line, title: "Check on your clubs", detail: "Start a two-hour view to see them" }];
  const n = area.data?.clubs.filter((c) => c.months.some((m) => m.pastDue)).length;
  return n ? [{ ...line, title: `${count(n, "club has", "clubs have")} a report past due`, detail: "Clubs you look after" }] : [];
}

/**
 * What needs this person, from both systems. With two jobs, each line says where it came from and the side
 * that is showing goes first. Camp health stays on the camp side: from the clubs side it is only "more in camp".
 */
function gather(p: ReturnType<typeof usePerson>, camp: Todo[], events: Todo[]) {
  const open = (list: Todo[]) => list.filter((t) => linkOpen(t.link));
  if (!p.both) return open([...camp, ...events]);
  const from = (where: string, list: Todo[]) => open(list).map((t) => ({ ...t, id: `${where}-${t.id}`, detail: `${where} · ${t.detail}` }));
  const clubs = from("Clubs and events", events);
  if (p.atCamp) return [...from("Camp", camp), ...clubs];
  const health = (t: Todo) => t.link.startsWith("/care"), more = open(camp).find(health);
  return [...clubs, ...from("Camp", camp.filter((t) => !health(t))), ...(more ? [{ id: "camp-more", title: "More is waiting in camp", detail: "Camp", action: "Open camp", icon: "camp", link: "/care" }] : [])];
}

/** One thing first, the rest quietly below. */
function FirstUp({ todos }: { todos: Todo[] }) {
  const { c } = useLook();
  const follow = useFollow();
  const [first, ...rest] = todos;
  if (!first) return <Card><Empty>You’re all caught up. New things show up here.</Empty></Card>;
  return (
    <Card style={{ padding: 20 }}>
      <Txt kind="label" color={c.dark ? c.greenText : c.green}>{rest.length ? `First of ${todos.length}` : "One thing left"}</Txt>
      <Txt kind="h2" style={{ fontSize: 24, lineHeight: 31 }}>{first.title}</Txt>
      <Txt soft>{first.detail}</Txt>
      <Btn wide tone="gold" label={first.action} onPress={() => follow(first.link)} />
      {rest.length ? <View>{rest.map((t, i) => <Row key={t.id + t.link} first={i === 0} icon={t.icon} title={t.title} detail={t.detail} onPress={() => follow(t.link)} />)}</View> : null}
    </Card>
  );
}

function ComingUp() {
  const router = useRouter();
  const { width, wide } = useLayout();
  const events = useRead("events", "events", {});
  return (
    <View style={{ gap: 10 }}>
      <View style={s.between}><Txt kind="h2">Coming up</Txt><Btn tone="link" label="All events" onPress={() => router.navigate("/events")} /></View>
      <Loaded from={events}>{({ events: list }) => {
        if (!list.length) return <Card><Empty icon="events">No events are posted yet.</Empty></Card>;
        const card = (e: (typeof list)[number]) => <Poster key={e.id} image={e.image} title={e.name} detail={`${e.place} · ${shortDay(e.startsAt)}`} tag={until(e.startsAt)} mark={e.myRegistrationId ? "✓ Going" : undefined} onPress={() => router.navigate(`/events/${e.id}`)} />;
        // A tablet shows whole cards. A phone shows a row that slides, with the edge of the next one as a hint.
        if (wide) return <Grid min={250}>{list.slice(0, 2).map(card)}</Grid>;
        return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 13 }}>{list.map((e) => <View key={e.id} style={{ width: Math.min(300, width * 0.76) }}>{card(e)}</View>)}</ScrollView>;
      }}</Loaded>
    </View>
  );
}

function Children() {
  const router = useRouter();
  const family = useRead("events", "family", {});
  const kids = family.data?.children ?? [];
  if (!kids.length) return null;
  return <View style={{ flexDirection: "row", gap: 13 }}>{kids.map((k) => { const n = k.slips.filter((x) => !x.signedAt).length; return <Card key={k.id} style={{ flex: 1, alignItems: "center", gap: 4 }}><Avatar name={k.name} size={74} /><Txt kind="h3" style={{ marginTop: 6 }}>{k.name}</Txt><Txt kind="small" soft center>{k.clubName}</Txt><Pill tone={n ? "warn" : "ok"}>{n ? `${count(n, "slip")} to sign` : "Up to date"}</Pill><Btn tone="link" label={`Open ${k.name}`} onPress={() => router.navigate("/family")} /></Card>; })}</View>;
}

function Shortcuts() {
  const router = useRouter();
  const p = usePerson();
  const groups = useRead("events", "groups", {});
  const unread = groups.data?.groups.reduce((n, g) => n + (g.muted ? 0 : g.unread), 0);
  const items = [
    ...(p.atCamp ? [{ icon: "alert", label: "Incident", onPress: () => router.navigate("/campers/incident") }] : groupOpen("events") ? [{ icon: "pass", label: "Passes", onPress: () => router.navigate("/events/passes") }] : []),
    ...((p.atCamp && (p.campRole === "director" || p.campRole === "nurse" || p.campRole === "office")) || p.campFamily ? [{ icon: "mail", label: "Camp mail", onPress: () => router.navigate("/camp/messages") }] : []),
    ...(p.campFamily ? [{ icon: "photo", label: "Photos", onPress: () => router.navigate("/camp/photos") }] : []),
    ...(groupOpen("community") ? [{ icon: "chat", label: "Chats", badge: unread, onPress: () => router.navigate("/community?show=chats") }] : []),
    ...p.tabs.more.slice(0, 1).map((t) => ({ icon: t.icon, label: t.label, onPress: () => router.navigate(t.href as "/") })),
  ].slice(0, 4);
  return !items.length ? null : <Card style={{ paddingVertical: 18 }}><Quick items={items} /></Card>;
}

function WhatsNew() {
  const router = useRouter();
  const feed = useRead("events", "feed", {});
  const posts = feed.data?.posts.slice(0, 3) ?? [];
  if (!posts.length) return null;
  return <Card title="What’s new">{posts.map((x, i) => <Row key={x.id} first={i === 0} lead={<Avatar name={x.author.name} />} title={x.body} detail={`${x.author.name} · ${x.eventName} · ${ago(x.createdAt)}`} onPress={() => router.navigate("/community")} />)}</Card>;
}

function Visitor() {
  const router = useRouter();
  return (
    <Screen hero={<Hero image="sunset" title="Iowa-Missouri Conference" detail="Events, clubs and camp in one place" />}>
      <Cols>
        <View style={{ gap: 18 }}>
          <Card style={{ padding: 20 }}><Txt kind="h2" style={{ fontSize: 24, lineHeight: 31 }}>Find your event, club or camp</Txt><Txt soft>Look around freely. Sign in to register, see your passes and join your groups.</Txt><Btn wide tone="gold" label="Sign in" onPress={() => router.push("/sign-in")} /></Card>
          {groupOpen("events") ? <ComingUp /> : null}
        </View>
        {config.areas.has("camp") ? <Poster image="dock" title="Camp Heritage" detail="Summer camp and retreats" height={230} onPress={() => router.navigate("/camp")} /> : null}
      </Cols>
    </Screen>
  );
}
