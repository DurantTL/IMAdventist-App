import { useState } from "react";
import { View } from "react-native";
import { newRid, useDo, useRead, useWaiting } from "@/data/app";
import { Btn, Check, Chips, Counter, Field, Loaded, Row, Txt, s } from "@/ui/kit";

/**
 * Counting medicines in and handing them back. The desk and the Health page both use these. Nurse and camp director only.
 * The labels show in the waiting list, so they never say whose medicine it is.
 */

const now = () => new Date().toISOString();

/** This camper's medicines, with counts and additions that are still waiting to send. */
function useMedicines(camperId: string) {
  const list = useRead("camp", "arrival", { camperId });
  const mine = <T,>(all: { refused?: string | null; input: { camperId?: string } }[]) => all.filter((w) => !w.refused && w.input.camperId === camperId).map((w) => w.input as T);
  const counts = mine<{ counts: Record<string, number> }>(useWaiting("countMedicines")).at(-1)?.counts ?? {};
  const added = mine<{ name: string; dose: string; time: string; brought: number }>(useWaiting("addMedicine"));
  return { added, list: { ...list, data: list.data?.medicines.map((m) => (counts[m.id] === undefined ? m : { ...m, counted: true, brought: counts[m.id]! })) } };
}

export function CountMedicines({ camperId, onDone }: { camperId: string; onDone?: () => void }) {
  const list = useRead("camp", "arrival", { camperId });
  const save = useDo("camp", "countMedicines", { label: "Medicine count", done: "Counted." });
  const [counts, setCounts] = useState<Record<string, number>>({}), [rid] = useState(newRid);
  return (
    <Loaded from={list}>{({ medicines, countsSaved }) => {
      const left = medicines.filter((m) => !m.counted);
      if (!left.length) return <Txt soft>{medicines.length ? "Every medicine is counted." : "No medicines are on the form."}</Txt>;
      const set = (id: string, n: number) => setCounts({ ...counts, [id]: n });
      return (
        <View style={{ gap: 12 }}>
          <Txt soft>Count what was brought, or tap Not brought. Check-in waits for this.</Txt>
          {left.map((m) => <View key={m.id} style={s.between}><View style={s.flex}><Txt bold>{m.name}</Txt><Txt kind="small" soft>{m.dose} · {m.time}</Txt></View>{counts[m.id] === undefined ? <View style={{ flexDirection: "row", gap: 7 }}><Btn small label="Not brought" onPress={() => set(m.id, 0)} /><Btn small tone="navy" label="Count" onPress={() => set(m.id, 1)} /></View> : <Counter label={m.name} value={counts[m.id]!} onChange={(n) => set(m.id, n)} />}</View>)}
          <Btn tone="gold" label="Save count" busy={save.busy} disabled={left.some((m) => counts[m.id] === undefined)} onPress={async () => { if (await save.run({ camperId, counts, seen: countsSaved, rid, doneAt: now() })) onDone?.(); }} />
        </View>
      );
    }}</Loaded>
  );
}

/** What has been counted in for this camper, with any medicine added here that is still waiting to send. */
export function CountedMedicines({ camperId }: { camperId: string }) {
  const { list, added } = useMedicines(camperId);
  return (
    <Loaded from={list}>{(medicines) => {
      const all = [...medicines, ...added];
      return all.length ? <View>{all.map((m, i) => <Row key={i} first={i === 0} icon="med" title={m.name} detail={`${m.dose} · ${m.time} · ${m.brought ? `${m.brought} brought` : "Not brought"}`} />)}</View> : <Txt soft>None on the form.</Txt>;
    }}</Loaded>
  );
}

/** At check-in, for a medicine the family brought that is not on the form. */
export function AddMedicine({ camperId }: { camperId: string }) {
  const times = useRead("camp", "arrival", { camperId }).data?.times ?? [];
  const add = useDo("camp", "addMedicine", { label: "Added medicine", done: "Medicine added." });
  const [m, setM] = useState<{ name: string; dose: string; time: string; brought: number; rid: string } | null>(null);
  if (!m) return <Btn small icon="plus" label="Add one not on the form" onPress={() => setM({ name: "", dose: "", time: "", brought: 1, rid: newRid() })} />;
  return (
    <View style={{ gap: 12 }}>
      <Field label="Name of the medicine" value={m.name} onChangeText={(v) => setM({ ...m, name: v })} maxLength={80} />
      <Field label="Dose" value={m.dose} onChangeText={(v) => setM({ ...m, dose: v })} maxLength={80} />
      <Chips label="Time" value={m.time} onChange={(v) => setM({ ...m, time: v })} options={times.map((t) => [t, t] as const)} />
      <View style={s.between}><Txt bold>How many were brought</Txt><Counter label="brought" value={m.brought} onChange={(n) => setM({ ...m, brought: Math.max(1, n) })} /></View>
      <Txt soft>This changes the health form, so the parent signs it again.</Txt>
      <View style={{ flexDirection: "row", gap: 9 }}><Btn tone="navy" label="Add medicine" busy={add.busy} disabled={m.name.trim().length < 2 || !m.dose.trim() || !m.time} onPress={async () => { if (await add.run({ camperId, ...m, doneAt: now() })) setM(null); }} /><Btn tone="link" label="Cancel" onPress={() => setM(null)} /></View>
    </View>
  );
}

export function ReturnMedicines({ camperId }: { camperId: string }) {
  const { list, added } = useMedicines(camperId);
  const save = useDo("camp", "returnMedicines", { label: "Medicines returned", done: "Returned." });
  const [back, setBack] = useState<string[]>([]), [rid] = useState(newRid);
  return (
    <Loaded from={list}>{(medicines) => {
      const held = medicines.filter((m) => m.brought > 0 && !m.returned);
      return (
        <View style={{ gap: 10 }}>
          {held.map((m) => <Check key={m.id} on={back.includes(m.id)} onChange={(v) => setBack(v ? [...back, m.id] : back.filter((x) => x !== m.id))}>{`${m.name}, ${m.brought} brought`}</Check>)}
          {added.some((m) => m.brought) ? <Txt soft>One added here is still waiting to send. You can return it after that.</Txt> : null}
          <Btn tone="gold" label="Save as returned" busy={save.busy} disabled={!held.length || held.some((m) => !back.includes(m.id))} onPress={() => save.run({ camperId, medicineIds: held.map((m) => m.id), rid, doneAt: now() })} />
        </View>
      );
    }}</Loaded>
  );
}
