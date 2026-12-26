import { useState } from "react";
import { View } from "react-native";
import { screeningQuestions, type Camper } from "@/contract/camp";
import { newRid, say, useDo, useRead } from "@/data/app";
import { usePerson } from "@/data/person";
import { Care, named, useCampers } from "@/features/camp-parts";
import { AddMedicine, CountMedicines, ReturnMedicines } from "@/features/medicines";
import { Avatar, Btn, Card, Check, Chips, Empty, Field, Loaded, Pill, Row, Txt, s } from "@/ui/kit";
import { SignBox } from "@/ui/sign";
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
            : k.status === "coming" ? <In camperId={k.id} name={k.name} age={k.age} missing={k.missing} toCount={k.medicines?.toCount ?? 0} nurse={nurse} onDone={onDone} />
            : k.status === "here" ? <Out camperId={k.id} first={k.name.split(" ")[0]!} pickup={k.pickup ?? []} toCount={k.medicines?.toCount ?? 0} toReturn={k.medicines?.toReturn ?? 0} nurse={nurse} onDone={onDone} />
            : <Card title="Gone home"><Txt>Left with {k.leftWith}.</Txt></Card>}
          {!k.waiting && k.status !== "coming" ? <Btn tone="link" label={k.status === "home" ? "Undo going home" : "Undo check-in"} busy={undo.busy} onPress={() => undo.run({ camperId: k.id, step: k.status === "home" ? "checkOut" : "checkIn" })} /> : null}
        </View>
      );
    }}</Loaded>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  const { c } = useLook();
  return <Card><View style={s.line}><View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: done ? c.green : c.press }}><Txt bold color={done ? "#fff" : c.text}>{done ? "✓" : n}</Txt></View><Txt kind="h2" style={s.flex}>{title}</Txt></View>{children}</Card>;
}

function In({ camperId, name, age, missing, toCount, nurse, onDone }: { camperId: string; name: string; age: number; missing: Camper["missing"]; toCount: number; nurse: boolean; onDone: () => void }) {
  const first = name.split(" ")[0]!;
  const info = useRead("camp", "info", {}).data;
  const send = useDo("camp", "checkIn", { label: `Check-in, ${first}`, done: `${first} is checked in.` });
  const [filled, setFilled] = useState<{ signature?: string; activity?: string; photo?: "yes" | "no" }>({});
  const [answers, setAnswers] = useState<(boolean | null)[]>(screeningQuestions.map(() => null));
  const [note, setNote] = useState("");
  const [sign, setSign] = useState("");
  const [rid] = useState(newRid);
  const all = answers.every((a) => a !== null), worry = answers.includes(true);
  const unfinished = missing.some((m) => m.key === "form");
  const okMissing = missing.every((m) => m.key === "form" ? false : m.key === "signature" ? (filled.signature ?? "").trim().length >= 3 : !!filled[m.key]);
  // Stays on the page after counting, so the steps keep their numbers.
  const [hadMedicines] = useState(toCount > 0);
  const showMedicines = nurse || hadMedicines || toCount > 0;
  const steps = (missing.length ? 1 : 0) + (showMedicines ? 1 : 0);
  const go = async () => {
    const why = unfinished ? "The family finishes the health form on the camp website first." : !okMissing ? "Fill in what is missing in step 1." : toCount ? (nurse ? "Count the medicines and save the count first." : "The nurse or camp director counts the medicines first.") : !all ? "Answer each health question." : worry && !note.trim() ? "Write down what you saw." : sign.trim().length < 3 ? "The parent types their full name to sign." : null;
    if (!info) { say("Camp’s statement has not loaded yet. Try again in a moment.", true); return; }
    if (why) { say(why, true); return; }
    if (await send.run({ camperId, filledIn: { signature: filled.signature, activity: filled.activity, photo: filled.photo && { choice: filled.photo, version: info.wording.photo.version } }, careVersion: info.wording.care.version, screening: answers.map(Boolean), note, signature: { name: sign }, rid, doneAt: new Date().toISOString() })) onDone();
  };
  return (
    <View style={{ gap: 16 }}>
      {missing.length ? <Step n={1} title="Fill in with the family" done={okMissing}>
        {missing.map((m) => <View key={m.key} style={{ gap: 7 }}>{m.key === "form" ? <Txt>The health form is not finished. The family finishes it on the camp website, and check-in opens here after that.</Txt>
          : m.key === "signature" ? <SignBox who={m.title} value={filled.signature ?? ""} onChange={(signature) => setFilled({ ...filled, signature })} />
          : m.key === "activity" ? <><Txt kind="label">{m.title}</Txt><Chips label={m.title} value={filled.activity ?? ""} onChange={(activity) => setFilled({ ...filled, activity })} options={(info?.activities ?? []).filter((a) => age >= a.minAge).map((a) => [a.id, a.name] as const)} /></>
          : <><Txt kind="label">{m.title}</Txt>{info ? <Txt>{named(info.wording.photo.text, name)}</Txt> : null}<Chips label={m.title} value={filled.photo ?? ""} onChange={(v) => setFilled({ ...filled, photo: v as "yes" | "no" })} options={[["yes", "Yes"], ["no", "No"]]} /></>}</View>)}
      </Step> : null}
      {showMedicines ? <Step n={missing.length ? 2 : 1} title="Medicines" done={!toCount}>
        {toCount ? nurse ? <CountMedicines camperId={camperId} name={first} /> : <Txt>{first} has medicines to count. Send the family to the nurse. Check-in opens here when they are counted.</Txt> : <Txt soft>{hadMedicines ? "Counted." : "None on the form."}</Txt>}
        {nurse ? <AddMedicine camperId={camperId} name={first} /> : null}
      </Step> : null}
      <Step n={steps + 1} title="Health questions" done={all && (!worry || !!note.trim())}>
        {screeningQuestions.map((q, i) => <View key={q} style={{ gap: 7 }}><Txt>{q}</Txt><Chips label={q} value={answers[i] === null ? "" : answers[i] ? "yes" : "no"} onChange={(v) => setAnswers(answers.map((a, j) => (j === i ? v === "yes" : a)))} options={[["no", "No"], ["yes", "Yes"]]} /></View>)}
        {worry ? <Field label="What did you see?" area value={note} onChangeText={setNote} maxLength={500} /> : null}
      </Step>
      <Step n={steps + 2} title="Parent signs" done={sign.trim().length >= 3}><Txt soft>Read this with the parent before they type their name.</Txt><Txt>{info ? named(info.wording.care.text, name) : "Loading camp’s statement"}</Txt><SignBox who="Parent’s full name" value={sign} onChange={setSign} /></Step>
      <Btn wide tone="gold" label={`Check ${first} in`} busy={send.busy} disabled={toCount > 0 || unfinished} onPress={go} />
    </View>
  );
}

function Out({ camperId, first, pickup, toCount, toReturn, nurse, onDone }: { camperId: string; first: string; pickup: string[]; toCount: number; toReturn: number; nurse: boolean; onDone: () => void }) {
  const send = useDo("camp", "checkOut", { label: `Going home, ${first}`, done: `${first} is signed out.` });
  const [who, setWho] = useState("");
  const [id, setId] = useState(false);
  const [sign, setSign] = useState("");
  const [hadMedicines] = useState(toCount + toReturn > 0);
  const [rid] = useState(newRid);
  const clear = toCount + toReturn === 0, showMedicines = hadMedicines || !clear;
  const go = async () => {
    const why = !who ? "Choose who is picking up." : !id ? "Check their photo ID first." : !clear ? "The nurse or camp director returns the medicines first." : sign.trim().length < 3 ? "The person picking up types their full name to sign." : null;
    if (why) { say(why, true); return; }
    if (await send.run({ camperId, who, idChecked: true, signature: { name: sign }, rid, doneAt: new Date().toISOString() })) onDone();
  };
  return (
    <View style={{ gap: 16 }}>
      <Step n={1} title={`Who is taking ${first} home?`} done={!!who && id}>
        <Chips label="Pickup list" value={who} onChange={(w) => { setWho(w); setId(false); setSign(""); }} options={pickup.map((p) => [p, p] as const)} />
        <Txt kind="small" soft>Not on this list? Do not release the camper. Call the camp director.</Txt>
        {who ? <Check on={id} onChange={setId}>{`I checked ${who}’s photo ID`}</Check> : null}
      </Step>
      {showMedicines ? <Step n={2} title="Return medicines" done={clear}>
        {clear ? <Txt soft>Returned.</Txt> : !nurse ? <Txt>The nurse or camp director returns the medicines. You can finish here after that.</Txt> : toCount ? <CountMedicines camperId={camperId} name={first} /> : <ReturnMedicines camperId={camperId} name={first} />}
      </Step> : null}
      <Step n={showMedicines ? 3 : 2} title="Sign" done={sign.trim().length >= 3 && !!who}><SignBox who="Person picking up" value={sign} onChange={setSign} /></Step>
      <Btn wide tone="gold" label={`Send ${first} home`} busy={send.busy} disabled={!clear} onPress={go} />
      {pickup.length ? null : <Row icon="alert" title="No pickup list" detail="Call the family before anyone leaves." />}
    </View>
  );
}
