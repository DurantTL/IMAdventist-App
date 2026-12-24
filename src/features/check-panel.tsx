import { useState } from "react";
import { View } from "react-native";
import { screeningQuestions } from "@/contract/camp";
import { newRid, say, useDo, useRead } from "@/data/app";
import { usePerson } from "@/data/person";
import { Care, useCampers } from "@/features/camp-parts";
import { Avatar, Btn, Card, Check, Chips, Counter, Empty, Field, Loaded, Pill, Row, Txt, s } from "@/ui/kit";
import { SignBox, type Signed } from "@/ui/sign";
import { useLook } from "@/ui/theme";

/** One camper at the desk: arriving, or going home. */
export function CheckPanel({ camperId, onDone }: { camperId: string; onDone: () => void }) {
  const { campers, ...list } = useCampers();
  const { campRole } = usePerson();
  const nurse = campRole === "nurse" || campRole === "director";
  const undo = useDo("camp", "undoArrival", { done: "Undone." });
  return (
    <Loaded from={{ ...list, data: campers }}>{(all) => {
      const k = all.find((x) => x.id === camperId);
      if (!k) return <Card><Empty icon="find">That camper was not found.</Empty></Card>;
      return (
        <View style={{ gap: 16 }}>
          <Card><View style={[s.line, { gap: 15 }]}><Avatar name={k.name} size={78} /><View style={s.flex}><Txt kind="h1">{k.name}</Txt><Txt soft>Age {k.age} · {k.cabin}</Txt></View><Pill tone={k.status === "here" ? "ok" : undefined}>{k.status === "here" ? "Here" : k.status === "home" ? "Gone home" : "Not here yet"}</Pill></View>{k.care ? <Care care={k.care} /> : null}</Card>
          {k.waiting ? <Card tone="gold" title="Waiting to send"><Txt>This was done without a signal. It sends by itself.</Txt></Card>
            : k.status === "coming" ? <In camperId={k.id} first={k.name.split(" ")[0]!} missing={k.missing} medicines={k.medicines} nurse={nurse} onDone={onDone} />
            : k.status === "here" ? <Out camperId={k.id} first={k.name.split(" ")[0]!} pickup={k.pickup} medicines={k.medicines} nurse={nurse} onDone={onDone} />
            : <Card title="Gone home"><Txt>Left with {k.leftWith}.</Txt></Card>}
          {!k.waiting && k.status !== "coming" ? <Btn tone="link" label={k.status === "home" ? "Undo going home" : "Undo check-in"} busy={undo.busy} onPress={() => undo.run({ camperId: k.id })} /> : null}
        </View>
      );
    }}</Loaded>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  const { c } = useLook();
  return <Card><View style={s.line}><View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: done ? c.green : c.press }}><Txt bold color={done ? "#fff" : c.text}>{done ? "✓" : n}</Txt></View><Txt kind="h2" style={s.flex}>{title}</Txt></View>{children}</Card>;
}

function In({ camperId, first, missing, medicines, nurse, onDone }: { camperId: string; first: string; missing: string[]; medicines: number; nurse: boolean; onDone: () => void }) {
  const meds = useRead("camp", "arrival", { camperId }, { enabled: nurse && medicines > 0 });
  const send = useDo("camp", "checkIn", { label: `Check-in, ${first}`, done: `${first} is checked in.` });
  const [filled, setFilled] = useState<Record<string, string>>({});
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [answers, setAnswers] = useState<(boolean | null)[]>(screeningQuestions.map(() => null));
  const [note, setNote] = useState("");
  const [sign, setSign] = useState<Signed>({ name: "", drawing: "" });
  const [rid] = useState(newRid);
  const all = answers.every((a) => a !== null), worry = answers.includes(true);
  const okMissing = missing.every((m) => filled[m]?.trim()), list = meds.data?.medicines ?? [];
  const counted = !nurse || !medicines || (!!meds.data && list.every((m) => counts[m.id] !== undefined));
  const steps = (missing.length ? 1 : 0) + (medicines ? 1 : 0);
  const go = async () => {
    const why = !okMissing ? "Fill in what is missing in step 1." : !counted ? (meds.data ? "Count each medicine. Leave it at 0 if it was not brought." : "The medicine list has not loaded yet.") : !all ? "Answer each health question." : worry && !note.trim() ? "Write down what you saw." : sign.name.trim().length < 3 ? "The parent types their name and signs." : null;
    if (why) { say(why, true); return; }
    if (await send.run({ camperId, filledIn: filled, counts: nurse ? counts : null, screening: answers.map(Boolean), note, signature: sign, rid })) onDone();
  };
  return (
    <View style={{ gap: 16 }}>
      {missing.length ? <Step n={1} title="Fill in with the family" done={okMissing}>{missing.map((m) => <Field key={m} label={m} value={filled[m] ?? ""} onChangeText={(v) => setFilled({ ...filled, [m]: v })} />)}</Step> : null}
      {medicines ? <Step n={missing.length ? 2 : 1} title="Medicines" done={counted}>
        {nurse ? <Loaded from={meds}>{({ medicines: ms }) => <View style={{ gap: 12 }}><Txt soft>Count what was brought. Enter 0 if it was not.</Txt>{ms.map((m) => <View key={m.id} style={s.between}><View style={s.flex}><Txt bold>{m.name}</Txt><Txt kind="small" soft>{m.dose} · {m.time}</Txt></View>{counts[m.id] === undefined ? <View style={{ flexDirection: "row", gap: 7 }}><Btn small label="Not brought" onPress={() => setCounts({ ...counts, [m.id]: 0 })} /><Btn small tone="navy" label="Count" onPress={() => setCounts({ ...counts, [m.id]: 1 })} /></View> : <Counter label={m.name} value={counts[m.id]!} onChange={(n) => setCounts({ ...counts, [m.id]: n })} />}</View>)}</View>}</Loaded>
          : <Txt>{first} has medicines. Send the family to the nurse next. The nurse is told to count them.</Txt>}
      </Step> : null}
      <Step n={steps + 1} title="Health questions" done={all && (!worry || !!note.trim())}>
        {screeningQuestions.map((q, i) => <View key={q} style={{ gap: 7 }}><Txt>{q}</Txt><Chips label={q} value={answers[i] === null ? "" : answers[i] ? "yes" : "no"} onChange={(v) => setAnswers(answers.map((a, j) => (j === i ? v === "yes" : a)))} options={[["no", "No"], ["yes", "Yes"]]} /></View>)}
        {worry ? <Field label="What did you see?" area value={note} onChangeText={setNote} maxLength={500} /> : null}
      </Step>
      <Step n={steps + 2} title="Parent signs" done={sign.name.trim().length >= 3}><SignBox who="Parent’s full name" value={sign} onChange={setSign} /></Step>
      <Btn wide tone="gold" label={`Check ${first} in`} busy={send.busy} onPress={go} />
    </View>
  );
}

function Out({ camperId, first, pickup, medicines, nurse, onDone }: { camperId: string; first: string; pickup: string[]; medicines: number; nurse: boolean; onDone: () => void }) {
  const meds = useRead("camp", "arrival", { camperId }, { enabled: nurse && medicines > 0 });
  const send = useDo("camp", "checkOut", { label: `Going home, ${first}`, done: `${first} is signed out.` });
  const [who, setWho] = useState("");
  const [id, setId] = useState(false);
  const [back, setBack] = useState<string[]>([]);
  const [sign, setSign] = useState<Signed>({ name: "", drawing: "" });
  const [rid] = useState(newRid);
  const held = meds.data?.medicines.filter((m) => m.brought > 0 && !m.returned) ?? [];
  const unknown = nurse && medicines > 0 && !meds.data;
  const returned = !unknown && held.every((m) => back.includes(m.id));
  const go = async () => {
    const why = !who ? "Choose who is picking up." : !id ? "Check their photo ID first." : !returned ? "Return each medicine first." : sign.name.trim().length < 3 ? "The person picking up types their name and signs." : null;
    if (why) { say(why, true); return; }
    if (await send.run({ camperId, who, idChecked: true, returned: back, signature: sign, rid })) onDone();
  };
  return (
    <View style={{ gap: 16 }}>
      <Step n={1} title={`Who is taking ${first} home?`} done={!!who && id}>
        <Chips label="Pickup list" value={who} onChange={(w) => { setWho(w); setId(false); setSign({ name: w, drawing: "" }); }} options={pickup.map((p) => [p, p] as const)} />
        <Txt kind="small" soft>Not on this list? Do not release the camper. Call the camp director.</Txt>
        {who ? <Check on={id} onChange={setId}>{`I checked ${who}’s photo ID`}</Check> : null}
      </Step>
      {medicines ? <Step n={2} title="Return medicines" done={nurse && returned}>
        {nurse ? <Loaded from={meds}>{() => held.length ? <View>{held.map((m) => <Check key={m.id} on={back.includes(m.id)} onChange={(v) => setBack(v ? [...back, m.id] : back.filter((x) => x !== m.id))}>{`${m.name}, ${m.brought} brought`}</Check>)}</View> : <Txt soft>Nothing to return.</Txt>}</Loaded> : <Txt>The nurse or camp director returns medicines and finishes this.</Txt>}
      </Step> : null}
      <Step n={medicines ? 3 : 2} title="Sign" done={sign.name.trim().length >= 3 && !!who}><SignBox who="Person picking up" value={sign} onChange={setSign} /></Step>
      <Btn wide tone="gold" label={`Send ${first} home`} busy={send.busy} disabled={medicines > 0 && !nurse} onPress={go} />
      {pickup.length ? null : <Row icon="alert" title="No pickup list" detail="Call the family before anyone leaves." />}
    </View>
  );
}
