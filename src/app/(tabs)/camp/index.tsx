import { useRouter } from "expo-router";
import { View } from "react-native";
import { useRead } from "@/data/app";
import { usePerson } from "@/data/person";
import { Avatar, Btn, Card, Cols, Empty, Grid, Hero, Loaded, Pill, Quick, Ring, Row, Txt, s } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useWebPage } from "@/ui/web-page";
import { plainDay } from "@/ui/when";

const stage = { none: "Not signed up", before: "Going to camp", at: "At camp now", after: "Home from camp" } as const;
export default function Camp() {
  const router = useRouter();
  const web = useWebPage("camp");
  const { campFamily, visitor } = usePerson();
  const info = useRead("camp", "info", {});
  const news = useRead("camp", "news", {}, { enabled: campFamily });
  const kids = useRead("camp", "children", {}, { enabled: campFamily });
  return (
    <Screen hero={<Hero image="dock" title="Camp Heritage" detail="Summer camp on the lake" />}>
      {campFamily ? <>
        <Loaded from={kids}>{({ children }) => <Grid min={320}>{children.map((k) => {
          const done = k.steps.filter((x) => x.done).length;
          return <Card key={k.id}><View style={s.line}><Avatar name={k.first} photo={k.picture} size={72} /><View style={[s.flex, { gap: 4 }]}><Txt kind="h2">{k.first}</Txt><Txt kind="small" soft>{k.week ? `${k.week.name} · ${plainDay(k.week.startsOn)} – ${plainDay(k.week.endsOn)}` : "Pick a week"}</Txt><Pill tone={k.waitlisted ? "warn" : k.stage === "none" ? undefined : "ok"}>{k.waitlisted ? "On the waitlist" : stage[k.stage]}</Pill></View>{k.stage === "before" ? <Ring value={done} of={k.steps.length} size={72} /> : null}</View><Btn wide tone={k.week ? "gold" : "plain"} label={k.week ? `Open ${k.first}’s summer` : `Sign ${k.first} up`} onPress={() => router.push(k.week ? `/camp/child/${k.id}` : `/camp/sign-up?child=${k.id}`)} /></Card>;
        })}</Grid>}</Loaded>
        <Card style={{ paddingVertical: 18 }}><Quick items={[{ icon: "plus", label: "Sign up", onPress: () => router.push("/camp/sign-up") }, { icon: "mail", label: "Messages", onPress: () => router.push("/camp/messages") }, { icon: "photo", label: "Photos", onPress: () => router.push("/camp/photos") }]} /></Card>
        {news.data?.news.length ? <Card title="News from camp">{news.data.news.map((n, i) => <Row key={n.id} first={i === 0} icon="bell" title={n.title} detail={`${n.week ? `For ${n.week}. ` : ""}${n.text} ${n.when}`} />)}</Card> : null}
      </> : null}
      <Loaded from={info}>{(d) => <Cols>
        <Card title="Camp weeks">{d.weeks.map((w, i) => { const left = w.seatsLeft.female + w.seatsLeft.male, apply = w.how === "website", state = !w.open ? "Closed" : apply ? "Apply" : left ? "Open" : "Waitlist"; return <Row key={w.id} first={i === 0} icon="camp" title={w.name} detail={`${/^\d/.test(w.ages) ? `Ages ${w.ages}` : w.ages} · ${plainDay(w.startsOn)} – ${plainDay(w.endsOn)}${w.open && !apply && left ? ` · Places left: ${w.seatsLeft.female} female, ${w.seatsLeft.male} male` : ""}${w.open && apply ? " · Apply on the camp website" : ""}`} status={state} end={<Pill tone={!w.open ? undefined : apply || left ? "ok" : "warn"}>{state}</Pill>} onPress={campFamily && w.open ? () => { if (apply) void web(`apply:${w.id}`); else router.push(`/camp/sign-up?week=${w.id}`); } : undefined} />; })}{visitor ? <Btn tone="gold" label="Sign in to sign up" onPress={() => router.push("/sign-in")} /> : null}</Card>
        <View style={{ gap: 16 }}>
          <Card title="About camp"><Txt>{d.about}</Txt><View><Row first icon="phone" title={d.phone} /><Row icon="pin" title={d.address} /></View></Card>
          <Card title="Activities">{d.activities.length ? d.activities.map((a, i) => <Row key={a.id} first={i === 0} icon="star" title={a.name} detail={a.rule} />) : <Empty icon="star">Coming soon.</Empty>}</Card>
        </View>
      </Cols>}</Loaded>
    </Screen>
  );
}
