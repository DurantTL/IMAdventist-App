import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import type { Thread, ThreadDesk } from "@/contract/camp";
import { newRid, useDo, useRead, useWaiting } from "@/data/app";
import { usePerson } from "@/data/person";
import { ForJob } from "@/features/camp-job";
import { StepIn } from "@/features/step-in";
import { Avatar, Btn, Card, Chips, Cols, Empty, Field, Grid, Loaded, Pill, Txt, s } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useLook } from "@/ui/theme";

const desks = [["office", "Camp office"], ["nurse", "Camp nurse"], ["director", "Camp director"]] as const;
export default function Messages() {
  const router = useRouter();
  const { child } = useLocalSearchParams<{ child?: string }>();
  const { campFamily } = usePerson();
  const threads = useRead("camp", "threads", {}, { every: 20_000 });
  const list = <Loaded from={threads}>{({ threads: all }) => all.length ? <Grid min={330}>{all.map((t) => <One key={t.id} t={t} staff={!campFamily} />)}</Grid> : <Card><Empty icon="mail">No messages yet.</Empty></Card>}</Loaded>;
  return (
    <StepIn why="Sign in to message camp."><ForJob page="families" families>
      <Screen title="Messages with camp" detail={campFamily ? "Camp answers during the day. For something urgent, call." : "Families are waiting on the ones that need an answer."}>
        {campFamily ? <Cols even><New child={child ?? null} />{list}</Cols> : <><Btn icon="mail" label="Write to a family" onPress={() => router.push("/campers/message")} />{list}</>}
      </Screen>
    </ForJob></StepIn>
  );
}
function One({ t, staff }: { t: Thread; staff: boolean }) {
  const { c } = useLook();
  const send = useDo("camp", "message", { label: "Message with camp" });
  const waiting = useWaiting("message").filter((w) => w.input.threadId === t.id);
  const [text, setText] = useState("");
  return (
    <Card title={t.with} end={staff && !waiting.length && t.messages.at(-1)?.mine === false ? <Pill tone="warn">Needs an answer</Pill> : undefined}><Txt kind="small" soft>About {t.about}</Txt>
      {t.messages.map((m) => <View key={m.id} style={{ alignSelf: m.mine ? "flex-end" : "flex-start", maxWidth: "88%", backgroundColor: m.mine ? c.greenSoft : c.sunk, borderRadius: 18, padding: 12 }}><Txt color={m.mine ? c.greenText : undefined}>{m.body}</Txt><Txt kind="small" soft={!m.mine} color={m.mine ? c.greenText : undefined}>{m.author} · {m.when}</Txt></View>)}
      {waiting.map((w) => <View key={w.id} style={{ alignSelf: "flex-end", backgroundColor: c.goldSoft, borderRadius: 18, padding: 12 }}><Txt>{String(w.input.body)}</Txt><Txt kind="small" color={c.goldText}>Waiting to send</Txt></View>)}
      <Field label="Reply" area value={text} onChangeText={setText} maxLength={1000} style={{ minHeight: 60 }} /><Btn tone="navy" label="Send" busy={send.busy} disabled={!text.trim()} onPress={async () => { if (await send.run({ threadId: t.id, childId: null, to: t.to, body: text, rid: newRid() })) setText(""); }} />
    </Card>
  );
}
function New({ child }: { child: string | null }) {
  const kids = useRead("camp", "children", {});
  const send = useDo("camp", "message", { label: "Message to camp", done: "Sent." });
  const [who, setWho] = useState(child ?? ""), [to, setTo] = useState<ThreadDesk>("office"), [text, setText] = useState("");
  return (
    <Card title="New message"><View style={s.line}><Avatar name="Camp Heritage" /><Txt soft style={s.flex}>Only your family and camp see this.</Txt></View>
      <Chips label="To" value={to} onChange={setTo} options={desks} />
      <Chips label="About" value={who} onChange={setWho} options={kids.data?.children.map((k) => [k.id, k.first] as const) ?? []} />
      <Field label="Message" area value={text} onChangeText={setText} maxLength={1000} />
      <Btn tone="gold" label="Send" busy={send.busy} disabled={!who || !text.trim()} onPress={async () => { if (await send.run({ threadId: null, childId: who, to, body: text, rid: newRid() })) setText(""); }} />
    </Card>
  );
}
