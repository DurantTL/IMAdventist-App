import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";
import { newRid, useDo, useRead, useWaiting } from "@/data/app";
import { useCampers } from "@/features/camp-parts";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Avatar, Btn, Card, Check, Chips, Cols, Counter, Empty, Field, Loaded, Meter, Pill, Row, Txt, s } from "@/ui/kit";
import { Screen, Sheet } from "@/ui/shell";
import { useLook } from "@/ui/theme";

export default function CarePage() { return <StepIn why="Sign in with your camp staff account."><StepUp why="Health information needs a second step."><Inside /></StepUp></StepIn>; }

function Inside() {
  const router = useRouter();
  const care = useRead("camp", "care", {}, { every: 30_000 });
  const read = useDo("camp", "readChange");
  const [visit, setVisit] = useState(false);
  const [count, setCount] = useState<{ camperId: string; camper: string } | null>(null);
  return (
    <Screen title="Health" detail="Only the nurse and camp director can open this.">
      <Cols>
        <Round />
        <View style={{ gap: 16 }}>
          <Loaded from={care}>{(d) => <>
            {d.uncounted.length ? <Card tone="gold" title="Medicines to count">{d.uncounted.map((k, i) => <Row key={k.camperId} first={i === 0} lead={<Avatar name={k.camper} />} title={k.camper} detail={`${k.cabin} · checked in by the office`} end={<Btn small tone="navy" label="Count" onPress={() => setCount(k)} />} />)}</Card> : null}
            {d.notBrought.length ? <Card title="Not brought">{d.notBrought.map((k, i) => <Row key={k.camperId + k.medicine} first={i === 0} icon="alert" title={k.medicine} detail={`${k.camper} · call the family`} />)}</Card> : null}
            {d.changes.length ? <Card title="Changes from families">{d.changes.map((x) => <View key={x.id} style={{ gap: 8 }}><Txt bold>{x.camper}</Txt><Txt>{x.text}</Txt><View style={s.between}><Txt kind="small" soft>{x.when}</Txt><Btn small label="Mark read" busy={read.busy} onPress={() => read.run({ changeId: x.id })} /></View></View>)}</Card> : null}
            <Card title="Nurse log" end={<Btn small icon="plus" label="Add" onPress={() => setVisit(true)} />}>{d.visits.length ? d.visits.map((v, i) => <Row key={v.id} first={i === 0} icon="med" title={`${v.camper}: ${v.text}`} detail={`${v.care} · ${v.when} · ${v.by}${v.familyTold ? " · family told" : ""}`} />) : <Txt soft>No visits yet.</Txt>}</Card>
          </>}</Loaded>
          <Btn icon="alert" label="Write an incident report" onPress={() => router.navigate("/campers/incident")} />
        </View>
      </Cols>
      {visit ? <Visit onClose={() => setVisit(false)} /> : null}
      {count ? <Count camper={count} onClose={() => setCount(null)} /> : null}
    </Screen>
  );
}

const words = { given: "Given", refused: "Refused", missed: "Missed" } as const;
function Round() {
  const { c } = useLook();
  const round = useRead("camp", "round", {}, { every: 20_000 });
  const record = useDo("camp", "recordDose", { label: "Medicine" });
  const waiting = useWaiting("recordDose");
  // One answer at a time for each dose, however fast the taps come.
  const saving = useRef(new Set<string>());
  const dose = async (doseId: string, status: "given" | "refused" | "missed" | "due") => {
    if (saving.current.has(doseId)) return;
    saving.current.add(doseId);
    await record.run({ doseId, status, rid: newRid() });
    saving.current.delete(doseId);
  };
  const [which, setWhich] = useState<"due" | "all">("due");
  return (
    <Loaded from={round}>{({ doses: raw }) => {
      const doses = raw.map((d) => { const w = waiting.filter((x) => x.input.doseId === d.id).at(-1); return w ? { ...d, status: w.input.status as typeof d.status, when: "waiting to send", late: true } : { ...d, late: false }; });
      const shown = doses.filter((d) => which === "all" || d.status === "due");
      const times = [...new Set(shown.map((d) => d.time))];
      return (
        <View style={{ gap: 14 }}>
          <Meter value={doses.filter((d) => d.status !== "due").length} of={doses.length} label="medicines done today" />
          <Chips label="Which medicines" value={which} onChange={setWhich} options={[["due", "Still to give"], ["all", "All today"]]} />
          {!shown.length ? <Card><Empty>{doses.length ? "Every medicine is done for today." : "No medicines are checked in yet."}</Empty></Card> : null}
          {times.map((t) => <Card key={t} title={t}>{shown.filter((d) => d.time === t).map((d, i) => (
            <View key={d.id} style={{ gap: 11, paddingTop: i ? 13 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
              <View style={[s.line, { alignItems: "flex-start", gap: 13 }]}><Avatar name={d.camper} size={62} /><View style={[s.flex, { gap: 3 }]}><Txt kind="h3">{d.camper}</Txt><Txt>{d.medicine} · {d.dose}</Txt><Txt kind="small" soft>{d.cabin}</Txt>{d.allergies ? <Pill tone="bad">{`Allergy: ${d.allergies}`}</Pill> : null}</View></View>
              {d.status === "due" ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}><Btn tone="gold" label="Given" onPress={() => dose(d.id, "given")} /><Btn label="Refused" onPress={() => dose(d.id, "refused")} /><Btn label="Missed" onPress={() => dose(d.id, "missed")} /></View>
                : <View style={s.between}><Pill tone={d.late ? "warn" : d.status === "given" ? "ok" : "bad"}>{`${words[d.status]} ${d.when}`}</Pill>{d.late ? null : <Btn small tone="link" label="Undo" onPress={() => dose(d.id, "due")} />}</View>}
            </View>
          ))}</Card>)}
        </View>
      );
    }}</Loaded>
  );
}

function Visit({ onClose }: { onClose: () => void }) {
  const { campers } = useCampers();
  const add = useDo("camp", "addVisit", { label: "Nurse log", done: "Added to the nurse log." });
  const [who, setWho] = useState(""), [text, setText] = useState(""), [care, setCare] = useState("Rest"), [tell, setTell] = useState(false), [rid] = useState(newRid);
  return (
    <Sheet open title="Add to the nurse log" onClose={onClose}>
      <Chips label="Camper" value={who} onChange={setWho} options={(campers ?? []).filter((k) => k.status === "here").map((k) => [k.id, k.name] as const)} />
      <Field label="What happened?" area value={text} onChangeText={setText} maxLength={1000} />
      <Chips label="Care given" value={care} onChange={setCare} options={["Rest", "Bandage", "Ice", "Medicine", "Called the family"].map((x) => [x, x] as const)} />
      <Check on={tell} onChange={setTell}>Tell the family the nurse will call them</Check>
      <Btn wide tone="gold" label="Add" busy={add.busy} disabled={!who || text.trim().length < 3} onPress={async () => { if (await add.run({ camperId: who, text, care, tellFamily: tell, rid })) onClose(); }} />
    </Sheet>
  );
}

function Count({ camper, onClose }: { camper: { camperId: string; camper: string }; onClose: () => void }) {
  const meds = useRead("camp", "arrival", { camperId: camper.camperId });
  const save = useDo("camp", "countMedicines", { label: `Medicine count, ${camper.camper}`, done: "Counted." });
  const [counts, setCounts] = useState<Record<string, number>>({}), [rid] = useState(newRid);
  return (
    <Sheet open title={`Count for ${camper.camper}`} onClose={onClose}>
      <Loaded from={meds}>{({ medicines }) => <>{medicines.map((m) => <View key={m.id} style={s.between}><View style={s.flex}><Txt bold>{m.name}</Txt><Txt kind="small" soft>{m.dose} · {m.time}</Txt></View>{counts[m.id] === undefined ? <View style={{ flexDirection: "row", gap: 7 }}><Btn small label="Not brought" onPress={() => setCounts({ ...counts, [m.id]: 0 })} /><Btn small tone="navy" label="Count" onPress={() => setCounts({ ...counts, [m.id]: 1 })} /></View> : <Counter label={m.name} value={counts[m.id]!} onChange={(n) => setCounts({ ...counts, [m.id]: n })} />}</View>)}<Btn wide tone="gold" label="Save count" busy={save.busy} disabled={medicines.some((m) => counts[m.id] === undefined)} onPress={async () => { if (await save.run({ camperId: camper.camperId, counts, rid })) onClose(); }} /></>}</Loaded>
    </Sheet>
  );
}
