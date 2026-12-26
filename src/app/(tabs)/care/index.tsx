import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { newRid, useDo, useRead, useWaiting } from "@/data/app";
import { saysNone } from "@/features/camp-parts";
import { CountMedicines } from "@/features/medicines";
import { PickCamper } from "@/features/pick-camper";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Avatar, Btn, Card, Check, Chips, Cols, Empty, Field, Loaded, Meter, Pill, Row, Txt, s } from "@/ui/kit";
import { Screen, Sheet } from "@/ui/shell";
import { useLook } from "@/ui/theme";

export default function CarePage() { return <StepIn why="Sign in with your camp staff account."><StepUp system="camp" why="Health information needs a second step."><Inside /></StepUp></StepIn>; }

function Inside() {
  const router = useRouter();
  const care = useRead("camp", "care", {}, { every: 30_000 });
  const read = useDo("camp", "readChange");
  const counted = useWaiting("countMedicines").filter((w) => !w.refused).map((w) => w.input.camperId);
  const [visit, setVisit] = useState(false);
  const [count, setCount] = useState<{ camperId: string; camper: string } | null>(null);
  // A link can open another camper's page. A count left open on top of it could be taken for that camper.
  useFocusEffect(useCallback(() => () => setCount(null), []));
  return (
    <Screen title="Health" detail="Only the nurse and camp director can open this.">
      <Cols>
        <Round />
        <View style={{ gap: 16 }}>
          <Loaded from={care}>{(d) => { const uncounted = d.uncounted.filter((k) => !counted.includes(k.camperId)); return <>
            {uncounted.length ? <Card tone="gold" title="Medicines to count">{uncounted.map((k, i) => <Row key={k.camperId} first={i === 0} lead={<Avatar name={k.camper} />} title={k.camper} detail={`${k.cabin} · check-in waits for this`} end={<Btn small tone="navy" label="Count" onPress={() => setCount(k)} />} />)}</Card> : null}
            {d.notBrought.length ? <Card title="Not brought">{d.notBrought.map((k, i) => <Row key={k.camperId + k.medicine} first={i === 0} icon="alert" title={k.medicine} detail={`${k.camper} · call the family`} />)}</Card> : null}
            {d.changes.length ? <Card title="Changes from families">{d.changes.map((x) => <View key={x.id} style={{ gap: 8 }}><Txt bold>{x.camper}</Txt><Txt>{x.text}</Txt><View style={s.between}><Txt kind="small" soft>{x.when}</Txt><Btn small label="Mark read" busy={read.busy} onPress={() => read.run({ changeId: x.id })} /></View></View>)}</Card> : null}
            <Card title="Nurse log" end={<Btn small icon="plus" label="Add" onPress={() => setVisit(true)} />}>{d.visits.length ? d.visits.map((v, i) => <Row key={v.id} first={i === 0} icon="med" title={`${v.camper}: ${v.text}`} detail={`${v.care} · ${v.when} · ${v.by}${v.familyTold ? " · family told" : ""}`} />) : <Txt soft>No visits yet.</Txt>}</Card>
          </>; }}</Loaded>
          <Btn icon="med" label="Open a health form" onPress={() => router.navigate("/campers")} />
          <Btn icon="alert" label="Write an incident report" onPress={() => router.navigate("/campers/incident")} />
        </View>
      </Cols>
      {visit ? <Visit choices={care.data?.careGiven ?? []} onClose={() => setVisit(false)} /> : null}
      {count ? <Count camper={count} onClose={() => setCount(null)} /> : null}
    </Screen>
  );
}

// What the waiting list calls each entry. No camper is named there.
const waits = { given: "Medicine given", refused: "Medicine refused", missed: "Medicine missed", due: "Medicine undone" } as const;
const words = { given: "Given", refused: "Refused", missed: "Missed" } as const;
function Round() {
  const { c } = useLook();
  const round = useRead("camp", "round", {}, { every: 20_000 });
  const record = useDo("camp", "recordDose", { label: (d) => waits[d.status] });
  const waiting = useWaiting("recordDose");
  // One answer at a time for each dose, however fast the taps come.
  const saving = useRef(new Set<string>());
  const dose = async (d: { id: string; givenToday: number }, status: "given" | "refused" | "missed" | "due") => {
    const doseId = d.id, day = round.data?.day;
    if (!day) return;
    if (saving.current.has(doseId)) return;
    saving.current.add(doseId);
    await record.run({ doseId, day, seen: d.givenToday, status, rid: newRid(), doneAt: new Date().toISOString() });
    saving.current.delete(doseId);
  };
  // An as-needed dose already given today always asks before one more. Camp has not set how long to wait between them.
  const [again, setAgain] = useState<string | null>(null);
  const [which, setWhich] = useState<"due" | "all">("due");
  return (
    <Loaded from={round}>{({ doses: raw }) => {
      const doses = raw.map((d) => {
        const mine = waiting.filter((x) => x.input.doseId === d.id), w = mine.at(-1);
        if (d.asNeeded) return { ...d, givenToday: Math.max(0, mine.reduce((n, x) => n + (x.input.status === "given" ? 1 : -1), d.givenToday)), late: !!w, undone: w?.input.status === "due" };
        return w ? { ...d, status: w.input.status as typeof d.status, when: "waiting to send", late: true, undone: false } : { ...d, late: false, undone: false };
      });
      const planned = doses.filter((d) => !d.asNeeded);
      const shown = doses.filter((d) => which === "all" || d.status === "due");
      const times = [...new Set(shown.map((d) => d.time))];
      return (
        <View style={{ gap: 14 }}>
          <Meter value={planned.filter((d) => d.status !== "due").length} of={planned.length} label="medicines done today" />
          <Chips label="Which medicines" value={which} onChange={setWhich} options={[["due", "Still to give"], ["all", "All today"]]} />
          {!shown.some((d) => !d.asNeeded) ? <Card><Empty>{planned.length ? "Every medicine is done for today." : "No medicines are checked in yet."}</Empty></Card> : null}
          {times.map((t) => <Card key={t} title={t}>{shown.filter((d) => d.time === t).map((d, i) => (
            <View key={d.id} style={{ gap: 11, paddingTop: i ? 13 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
              <View style={[s.line, { alignItems: "flex-start", gap: 13 }]}><Avatar name={d.camper} size={62} /><View style={[s.flex, { gap: 3 }]}><Txt kind="h3">{d.camper}</Txt><Txt>{d.medicine} · {d.dose}</Txt><Txt kind="small" soft>{d.cabin}</Txt>{!d.allergies ? <Pill tone="warn">Allergies not answered</Pill> : saysNone(d.allergies) ? null : <Pill tone="bad">{`Allergy: ${d.allergies}`}</Pill>}</View></View>
              {d.asNeeded ? <View style={{ gap: 9 }}><Txt soft>{d.givenToday ? `Given ${d.givenToday === 1 ? "once" : `${d.givenToday} times`} today${d.undone ? ". An undo is waiting to send" : d.late ? ", last one waiting to send" : `, last at ${d.when}`}` : d.late ? "Undo is waiting to send" : "Not given today"}</Txt>{again === d.id && d.givenToday ? <><Txt bold>{d.undone ? "One was given earlier today." : d.late ? "One was given and is waiting to send." : `One was given at ${d.when}.`} Record one more?</Txt><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}><Btn label="No, go back" onPress={() => setAgain(null)} /><Btn tone="gold" label="Yes, one more was given" onPress={() => { setAgain(null); return dose(d, "given"); }} /></View></>
                : <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}><Btn tone="gold" label="Record one given" onPress={() => (d.givenToday ? setAgain(d.id) : dose(d, "given"))} />{d.givenToday ? <Btn tone="link" label="Undo last" onPress={() => dose(d, "due")} /> : null}</View>}</View>
                : d.status === "due" ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}><Btn tone="gold" label="Given" onPress={() => dose(d, "given")} /><Btn label="Refused" onPress={() => dose(d, "refused")} /><Btn label="Missed" onPress={() => dose(d, "missed")} /></View>
                : <View style={s.between}><Pill tone={d.late ? "warn" : d.status === "given" ? "ok" : "bad"}>{`${words[d.status]} ${d.when}`}</Pill>{d.late ? null : <Btn small tone="link" label="Undo" onPress={() => dose(d, "due")} />}</View>}
            </View>
          ))}</Card>)}
        </View>
      );
    }}</Loaded>
  );
}

function Visit({ choices, onClose }: { choices: string[]; onClose: () => void }) {
  const add = useDo("camp", "addVisit", { label: "Nurse log", done: "Added to the nurse log." });
  const [who, setWho] = useState(""), [text, setText] = useState(""), [care, setCare] = useState(""), [told, setTold] = useState(false), [rid] = useState(newRid);
  return (
    <Sheet open title="Add to the nurse log" onClose={onClose}>
      <PickCamper here value={who} onChange={setWho} />
      <Field label="What happened?" area value={text} onChangeText={setText} maxLength={1000} />
      <Chips label="Care given" value={care} onChange={setCare} options={choices.map((x) => [x, x] as const)} />
      <Check on={told} onChange={setTold}>The family has been told</Check>
      <Txt kind="small" soft>This only records it. The app sends the family nothing, so call them first.</Txt>
      <Btn wide tone="gold" label="Add" busy={add.busy} disabled={!who || !care || text.trim().length < 3} onPress={async () => { if (await add.run({ camperId: who, text, care, familyTold: told, rid, doneAt: new Date().toISOString() })) onClose(); }} />
    </Sheet>
  );
}

function Count({ camper, onClose }: { camper: { camperId: string; camper: string }; onClose: () => void }) {
  return <Sheet open title={`Count for ${camper.camper}`} onClose={onClose}><CountMedicines camperId={camper.camperId} name={camper.camper} onDone={onClose} /></Sheet>;
}
