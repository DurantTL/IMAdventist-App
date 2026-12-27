import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { incidentKinds } from "@/contract/camp";
import { newRid, useDo, useRead, useWaiting } from "@/data/app";
import { usePerson } from "@/data/person";
import { PickCamper } from "@/features/pick-camper";
import { incidentWords as words } from "@/features/camp-parts";
import { CampJob } from "@/features/camp-job";
import { Btn, Card, Chips, Field, Loaded, Pill, Txt, s } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { count, listed } from "@/ui/when";

export default function IncidentPage() { return <CampJob page="incident"><Inside /></CampJob>; }

function Inside() {
  const { write } = useLocalSearchParams<{ write?: string }>(), { campRole } = usePerson();
  // The director comes to read, and everyone else to write. Once a report is sent, it shows among the past ones.
  const [picked, setShow] = useState<"write" | "past" | null>(null), show = picked ?? (campRole === "director" && !write ? "past" : "write");
  useFocusEffect(useCallback(() => () => setShow(null), []));
  const send = useDo("camp", "incident", { label: "Incident report", done: "Sent to the camp director." });
  const [kind, setKind] = useState<"" | (typeof incidentKinds)[number]>(""), [about, setAbout] = useState<"camper" | "other">("camper"), [who, setWho] = useState("");
  const [what, setWhat] = useState(""), [done, setDone] = useState(""), [rid, setRid] = useState(newRid);
  const left = [!kind && "what kind it was", about === "camper" && !who && "the camper", what.trim().length < 5 && "what happened", done.trim().length < 2 && "what you did"].filter((x) => typeof x === "string");
  return (
    <Screen title="Incident reports" detail="The camp director reads these. In an emergency call 911 first, then the camp director.">
      <View style={{ width: "100%", maxWidth: 680, gap: 16 }}>
        <Chips label="Incident reports" value={show} onChange={setShow} options={[["write", "Write a report"], ["past", "Past reports"]]} />
        {show === "past" ? <Reports /> : <Card>
          <Txt kind="label">What kind?</Txt><Chips label="Kind of incident" value={kind} onChange={setKind} options={incidentKinds.map((k) => [k, words[k]] as const)} />
          <Txt kind="label">Who was it about?</Txt><Chips label="About" value={about} onChange={setAbout} options={[["camper", "A camper"], ["other", "Staff or a visitor"]]} />
          {about === "camper" ? <PickCamper value={who} onChange={setWho} /> : null}
          <Field label="What happened?" hint={about === "other" ? "Say who it was, where, when and what you saw. Facts only." : "Where, when and what you saw. Facts only."} area value={what} onChangeText={setWhat} maxLength={2000} />
          <Field label="What did you do?" area value={done} onChangeText={setDone} maxLength={1000} />
          <Btn wide tone="gold" label="Send report" busy={send.busy} disabled={!!left.length} onPress={async () => { if (kind && await send.run({ kind, camperId: about === "camper" ? who : null, what, done, rid, doneAt: new Date().toISOString() })) { setKind(""); setWho(""); setWhat(""); setDone(""); setRid(newRid()); setShow("past"); } }} />
          {left.length ? <Txt kind="small" soft>{`Before you can send it, add ${listed(left)}.`}</Txt> : null}
          <Txt kind="small" soft>You can’t change a report after it is sent. Write another to add to it.</Txt>
        </Card>}
      </View>
    </Screen>
  );
}

/** What was sent before. The camp director sees every report, and anyone else sees their own. */
function Reports() {
  const { campRole } = usePerson(), director = campRole === "director";
  const list = useRead("camp", "incidents", {}, { every: 30_000 });
  const read = useDo("camp", "readIncident");
  const waiting = useWaiting("incident").filter((w) => !w.refused).length;
  return (
    <Card title={director ? "All reports" : "Reports you sent"}>
      {waiting ? <Pill tone="warn">{`${count(waiting, "report")} waiting to send`}</Pill> : null}
      <Loaded from={list}>{({ reports }) => !reports.length ? <Txt soft>{director ? "No reports yet. Each one camp staff send shows here." : "None yet. Each one you send shows here."}</Txt> : <>{reports.map((x) => (
        <Card key={x.id} tone={director && !x.read ? "gold" : undefined} title={`${words[x.kind]}: ${x.about || "staff or a visitor"}`}>
          <View><Txt kind="label">What happened</Txt><Txt>{x.what}</Txt></View>
          <View><Txt kind="label">What was done</Txt><Txt>{x.done}</Txt></View>
          <View style={s.between}><Txt kind="small" soft style={s.flex}>{`${x.by} · ${x.when}`}</Txt>{x.read ? <Txt kind="small" soft>{director ? "Read" : "Read by the director"}</Txt> : director ? <Btn small label="Mark read" busy={read.busy} onPress={() => read.run({ reportId: x.id })} /> : null}</View>
        </Card>
      ))}</>}</Loaded>
    </Card>
  );
}
