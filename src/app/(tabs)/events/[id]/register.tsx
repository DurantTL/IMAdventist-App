import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Refusal } from "@/contract/core";
import { explain, newRid, say, useDo, useRead } from "@/data/app";
import { groupOpen } from "@/data/areas";
import { useSession } from "@/data/session";
import { Btn, Card, Check, Chips, Cols, Field, Loaded, Row, Txt, s } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useWebPage } from "@/ui/web-page";

type P = { first: string; last: string; adult: boolean };
export default function Register() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const nav = useNavigation();
  const session = useSession();
  const web = useWebPage();
  const event = useRead("events", "event", { eventId: id });
  const send = useDo("events", "register", { done: null });
  const [first = "", ...rest] = (session?.name ?? "").split(" ");
  const [list, setList] = useState<P[]>([{ first, last: rest.join(" "), adult: true }]);
  const [room, setRoom] = useState("none");
  const [rid] = useState(newRid);
  const [tried, setTried] = useState(false);
  const edit = (i: number, p: Partial<P>) => setList(list.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const submit = async () => {
    setTried(true);
    if (list.some((p) => !p.first.trim() || !p.last.trim())) { say("Add a first and last name for each person.", true); return; }
    try {
      const mine = await send.ask({ eventId: id, people: list, lodgingId: room, rid });
      say(mine?.status === "waitlisted" ? "You’re on the waitlist." : "You’re registered.");
      if (nav.isFocused()) router.replace(`/events/passes?event=${id}`);
    } catch (e) {
      // Some events need their full form, which stays on the website.
      if (e instanceof Refusal && e.code === "USE_WEBSITE") { say(explain(e)); await web(`register:${id}`); }
    }
  };
  return (
    <Screen title="Register" detail={event.data?.name}>
      <Loaded from={event}>{(e) => !e.registerHere ? <Card title="Register on the website"><Txt>This event needs the full form, which is on the website. You will be signed in already.</Txt><Btn tone="gold" icon="web" label="Open the form" onPress={() => web(`register:${id}`)} /></Card> : <Cols>
        <View style={{ gap: 14 }}>
          {list.map((p, i) => <Card key={i} title={i ? `Person ${i + 1}` : "You"} end={i ? <Btn small tone="link" label="Remove" onPress={() => setList(list.filter((_, j) => j !== i))} /> : undefined}>
            <Field label="First name" value={p.first} onChangeText={(v) => edit(i, { first: v })} autoCapitalize="words" error={tried && !p.first.trim() ? "Add a first name." : null} />
            <Field label="Last name" value={p.last} onChangeText={(v) => edit(i, { last: v })} autoCapitalize="words" error={tried && !p.last.trim() ? "Add a last name." : null} />
            <Check on={p.adult} onChange={(adult) => edit(i, { adult })}>18 or older</Check>
          </Card>)}
          {list.length < 12 ? <Btn icon="plus" label="Add a person" onPress={() => setList([...list, { first: "", last: rest.join(" "), adult: false }])} /> : null}
        </View>
        <View style={{ gap: 14 }}>
          <Card title="Where will you stay?"><Chips label="Lodging" value={room} onChange={setRoom} options={e.lodging.filter((l) => l.left !== 0).map((l) => [l.id, l.left === null ? l.label : `${l.label} (${l.left} left)`] as const)} /></Card>
          <Card title="Review"><Row first icon="users" title={list.map((p) => p.first || "New person").join(", ")} detail={`${list.length} going`} /><Row icon="cash" title={e.priceText} detail={e.registration === "waitlist" ? "You pay nothing while you are on the waitlist." : "You can pay on the website after you register."} /><Btn wide tone="gold" label={e.registration === "waitlist" ? "Join the waitlist" : "Register"} busy={send.busy} onPress={submit} /></Card>
          {groupOpen("club") ? <View style={s.line}><Txt kind="small" soft style={s.flex}>Registering for a club? Use My Club, so your roster fills in by itself.</Txt></View> : null}
        </View>
      </Cols>}</Loaded>
    </Screen>
  );
}
