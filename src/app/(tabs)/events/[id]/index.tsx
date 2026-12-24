import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useRead } from "@/data/app";
import { useSession } from "@/data/session";
import { config } from "@/config";
import { Feed } from "@/features/feed";
import { Btn, Card, Chips, Cols, Hero, Loaded, Pill, Row, Txt, s } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useLook } from "@/ui/theme";
import { clock, range, until } from "@/ui/when";

type Part = "about" | "schedule" | "community" | "know";
export default function EventPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const session = useSession();
  const { c } = useLook();
  const event = useRead("events", "event", { eventId: id });
  const [part, setPart] = useState<Part>("about");
  const e = event.data;
  if (!e) return <Screen back><Loaded from={event}>{() => null}</Loaded></Screen>;
  const going = !!e.myRegistrationId;
  const days = [...new Set(e.schedule.map((x) => x.day))];
  const register = () => (session ? router.push(`/events/${id}/register`) : router.push("/sign-in"));
  const foot = (
    <View style={s.between}>
      {going ? <View><Pill tone="ok">You’re going</Pill></View> : <Txt bold style={s.flex}>{e.priceText}</Txt>}
      {going ? <Btn tone="gold" icon="pass" label="Show passes" onPress={() => router.push(`/events/passes?event=${id}`)} /> : e.registration === "open" ? <Btn tone="gold" label={session ? "Register" : "Sign in to register"} onPress={register} /> : <Pill>{e.registration === "soon" ? "Opens soon" : e.registration === "full" ? "Full" : "Registration closed"}</Pill>}
    </View>
  );
  const parts = [["about", "About"], ["schedule", "Schedule"], ...(going && config.areas.has("community") && e.communityOpen ? [["community", "Community"] as const] : []), ["know", "Good to know"]] as (readonly [Part, string])[];
  return (
    <Screen hero={<Hero image={e.image} title={e.name} detail={`${until(e.startsAt)} · ${e.place}`} />} foot={foot}>
      <Chips label="Parts of this page" value={part} onChange={setPart} options={parts} />
      {part === "about" ? <Cols>
        <Card title="About"><Txt>{e.summary}</Txt><View><Row first icon="events" title={range(e.startsAt, e.endsAt)} detail={`Starts at ${clock(e.startsAt)}`} /><Row icon="pin" title={e.place} /><Row icon="cash" title={e.priceText} /></View></Card>
        <Card title="Places to stay">{e.lodging.filter((l) => l.id !== "none").length ? e.lodging.filter((l) => l.id !== "none").map((l, i) => <Row key={l.id} first={i === 0} icon="home" title={l.label} detail={l.left === null ? undefined : l.left ? `${l.left} left` : "Full"} />) : <Txt soft>Lodging is not part of this event.</Txt>}</Card>
      </Cols> : null}
      {part === "schedule" ? <Cols even>{[0, 1].map((half) => <View key={half} style={{ gap: 14 }}>{days.filter((_, i) => i % 2 === half).map((d) => <Card key={d} title={d}>{e.schedule.filter((x) => x.day === d).map((x, i) => <View key={x.id} style={{ flexDirection: "row", gap: 14, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}><Txt kind="label" color={c.dark ? c.greenText : c.green} style={{ width: 78 }}>{x.time}</Txt><View style={s.flex}><Txt bold>{x.title}</Txt><Txt kind="small" soft>{x.place}</Txt></View></View>)}</Card>)}</View>)}</Cols> : null}
      {part === "community" ? <Feed eventId={id} /> : null}
      {part === "know" ? <View style={{ gap: 14 }}>{e.pages.map((x) => <Card key={x.id} title={x.title}><Txt selectable>{x.body}</Txt></Card>)}</View> : null}
    </Screen>
  );
}
