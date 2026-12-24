import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import type { CampChild } from "@/contract/camp";
import { useDo, useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { Avatar, Btn, Card, Chips, Cols, Empty, Field, Hero, IconDot, Loaded, Ring, Row, Toggle, Txt, Wrap, s } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useWebPage } from "@/ui/web-page";
import { money, plainDay } from "@/ui/when";

export default function ChildSummer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const kids = useRead("camp", "children", {}, { every: 60_000 });
  const k = kids.data?.children.find((x) => x.id === id);
  return (
    <StepIn why="Sign in to see your child’s summer.">
      <Screen hero={k ? <Hero image="dock" title={`${k.first}’s summer`} detail={k.stage === "at" ? `At camp now · ${k.cabin}` : k.stage === "after" ? `Home from ${k.week?.name}` : k.week ? `${k.week.name} · ${plainDay(k.week.startsOn)}` : ""}><View style={{ borderWidth: 4, borderColor: "#fff", borderRadius: 50, alignSelf: "flex-start" }}><Avatar name={k.first} size={78} /></View></Hero> : undefined}>
        <Loaded from={kids}>{() => k ? <Page k={k} /> : <Card><Empty icon="family">That child was not found.</Empty></Card>}</Loaded>
      </Screen>
    </StepIn>
  );
}

function Page({ k }: { k: CampChild }) {
  const router = useRouter();
  const web = useWebPage("camp");
  const info = useRead("camp", "info", {});
  const pick = useDo("camp", "chooseActivity"), pack = useDo("camp", "setPacked"), people = useDo("camp", "setPickup", { done: "Pickup list saved." }), photos = useDo("camp", "setPhotos", { done: "Saved." }), limit = useDo("camp", "setStoreLimit", { done: "Saved." });
  const [name, setName] = useState("");
  const before = k.stage === "before", done = k.steps.filter((x) => x.done).length;
  const go = (key: string) => (key === "health" ? () => router.push(`/camp/child/${k.id}/health`) : undefined);
  return (
    <Cols>
      <View style={{ gap: 16 }}>
        {k.updates.length ? <Card title="News from camp">{k.updates.map((u, i) => <Row key={u.id} first={i === 0} icon="bell" title={u.text} detail={u.when} />)}</Card> : null}
        {before ? <Card><View style={s.line}><Ring value={done} of={k.steps.length} /><View style={s.flex}><Txt kind="h2">{done === k.steps.length ? `${k.first} is ready` : `Getting ${k.first} ready`}</Txt><Txt soft>{done === k.steps.length ? "Check-in will be quick." : "Finish at home and use the fast lane at check-in."}</Txt></View></View><View>{k.steps.map((x) => <Row key={x.key} lead={<IconDot name={x.done ? "check" : "doc"} />} title={x.title} detail={x.detail} onPress={go(x.key)} />)}</View></Card>
          : <Card title="Health form"><Row first icon="med" title="See or change the health form" onPress={() => router.push(`/camp/child/${k.id}/health`)} /></Card>}
        {before && info.data ? <Card title="Pick activities"><Txt soft>Choose up to two.</Txt><View style={{ gap: 9 }}>{info.data.activities.map((a) => { const on = k.activityIds.includes(a.id), young = k.age < a.minAge; return <Toggle key={a.id} on={on} disabled={pick.busy || young || (!on && !a.seatsLeft)} label={a.name} detail={young ? `${a.rule}. ${k.first} can when older` : on ? "Has a place" : a.seatsLeft ? `${a.rule} · ${a.seatsLeft} left` : "Full"} onPress={() => pick.run({ childId: k.id, activityId: a.id, on: !on })} />; })}</View></Card> : null}
      </View>
      <View style={{ gap: 16 }}>
        {before && info.data ? <Card title="Packing"><Wrap>{info.data.packing.map((x) => <Toggle key={x} on={k.packed.includes(x)} label={x} onPress={() => pack.run({ childId: k.id, packed: k.packed.includes(x) ? k.packed.filter((y) => y !== x) : [...k.packed, x] })} />)}</Wrap></Card> : null}
        <Card title={`Who can pick ${k.first} up`}><View>{k.pickup.map((p, i) => <Row key={p} first={i === 0} lead={<Avatar name={p} />} title={p} end={k.pickup.length > 1 && k.stage !== "after" ? <Btn small tone="link" label="Remove" onPress={() => people.run({ childId: k.id, people: k.pickup.filter((x) => x !== p) })} /> : <View />} />)}</View>{k.stage !== "after" ? <><Field label="Add a person" hint="They show photo ID at camp." value={name} onChangeText={setName} autoCapitalize="words" /><Btn small label="Add" disabled={name.trim().length < 3} busy={people.busy} onPress={async () => { if (await people.run({ childId: k.id, people: [...k.pickup, name.trim()] })) setName(""); }} /></> : null}</Card>
        <Card title="Camp store"><View style={s.between}><View><Txt kind="h1">{money(k.storeCents)}</Txt><Txt kind="small" soft>to spend</Txt></View><Btn tone="navy" icon="web" label="Add money" onPress={() => web(`store:${k.id}`)} /></View><Txt kind="label">Most {k.first} can spend in a day</Txt><Chips label="Daily limit" value={String(k.dailyLimitCents)} onChange={(v) => { void limit.run({ childId: k.id, cents: Number(v) }); }} options={[["0", "No limit"], ["300", "$3"], ["500", "$5"], ["1000", "$10"]]} />{k.purchases.map((x) => <Row key={x.id} icon="cash" title={x.item} detail={x.when} end={<Txt bold>{money(x.cents)}</Txt>} />)}{k.owedCents ? <Btn icon="web" label={`Pay ${money(k.owedCents)} camp fee`} onPress={() => web(`pay:${k.id}`)} /> : null}</Card>
        <Card title="Photos"><Txt soft>May camp share pictures of {k.first} with families in the same picture? Nothing is ever public.</Txt><Chips label="Photo choice" value={k.photos === "unanswered" ? "" : k.photos} onChange={(v) => { if (v) void photos.run({ childId: k.id, choice: v as "yes" | "no" }); }} options={[["yes", "Yes"], ["no", "No"]]} />{k.photos === "yes" ? <Btn tone="link" label="See photos" onPress={() => router.push("/camp/photos")} /> : null}<Txt kind="small" soft>Sample wording. The real wording waits for a legal check.</Txt></Card>
        <Btn icon="mail" label="Message camp" onPress={() => router.push(`/camp/messages?child=${k.id}`)} />
      </View>
    </Cols>
  );
}
