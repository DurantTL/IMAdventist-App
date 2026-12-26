import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { healthFields, type HealthField } from "@/contract/camp";
import { useDo, useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Btn, Card, Cols, Field, Loaded, Row, Txt } from "@/ui/kit";
import { Screen, Sheet } from "@/ui/shell";

type Answers = Record<HealthField, string>;
const words: Answers = { allergies: "Allergies", food: "Food needs", limits: "Limits on activity" };
// At camp an empty answer means nobody answered. It is never the same as "None".
const said = (answer: string) => answer || "Not answered";
export default function FormPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <StepIn why="Sign in with your camp staff account."><StepUp system="camp" why="Health information needs a second step."><Inside key={id} id={id} /></StepUp></StepIn>;
}

function Inside({ id }: { id: string }) {
  const form = useRead("camp", "form", { camperId: id });
  const [fix, setFix] = useState<Answers | null>(null);
  return (
    <Screen title={form.data?.camper ?? "Health form"} detail="The whole health form. Camp keeps a record of who opens it.">
      <Loaded from={form}>{(d) => <Cols>
        <View style={{ gap: 16 }}>
          <Card title="Allergies, food and limits" end={<Btn small label="Correct" hint="Allergies, food needs and limits" onPress={() => setFix({ allergies: d.form.allergies, food: d.form.food, limits: d.form.limits })} />}>
            <Txt soft>{d.signed ? `Form signed: ${d.signed.toLowerCase()}` : "Form not signed yet"}</Txt>
            <View>{healthFields.map((f, i) => <Row key={f} first={i === 0} title={said(d.form[f])} detail={words[f]} />)}</View>
            {d.corrections.map((x) => <Txt key={x.id} kind="small" soft>{`Corrected by ${x.by}, ${x.when}`}</Txt>)}
          </Card>
          <Card title="Medicines">{d.form.medicines.length ? d.form.medicines.map((m, i) => <Row key={m.id} first={i === 0} icon="med" title={`${m.name}, ${m.dose}`} detail={`${m.time} · How it is taken: ${said(m.how).toLowerCase()} · Reason: ${said(m.reason).toLowerCase()} · Started: ${said(m.started).toLowerCase()}`} />) : <Txt soft>None listed.</Txt>}</Card>
        </View>
        <View style={{ gap: 16 }}>{d.form.sections.map((x) => <Card key={x.title} title={x.title}><View>{x.answers.map((a, i) => <Row key={a.question} first={i === 0} title={said(a.answer)} detail={a.question} />)}</View></Card>)}</View>
      </Cols>}</Loaded>
      {fix ? <Fix camperId={id} was={fix} onClose={() => setFix(null)} /> : null}
    </Screen>
  );
}

function Fix({ camperId, was, onClose }: { camperId: string; was: Answers; onClose: () => void }) {
  const save = useDo("camp", "correctForm", { done: "Corrected. Camp asks the family to check it." });
  const [now, setNow] = useState(was);
  const same = healthFields.every((f) => now[f].trim() === was[f].trim());
  return (
    <Sheet open title="Correct the health form" onClose={onClose}>
      <Txt soft>All three are saved together. Write None if there is nothing.</Txt>
      {healthFields.map((f) => <Field key={f} label={words[f]} area value={now[f]} onChangeText={(v) => setNow({ ...now, [f]: v })} maxLength={500} />)}
      <Btn wide tone="gold" label="Save correction" busy={save.busy} disabled={same || healthFields.some((f) => !now[f].trim())} onPress={async () => { if (await save.run({ camperId, ...now })) onClose(); }} />
    </Sheet>
  );
}
