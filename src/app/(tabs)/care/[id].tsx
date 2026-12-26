import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { healthFields, type HealthField } from "@/contract/camp";
import { useDo, useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Btn, Card, Cols, Field, Loaded, Row, Txt } from "@/ui/kit";
import { Screen, Sheet } from "@/ui/shell";

const words: Record<HealthField, string> = { allergies: "Allergies", food: "Food needs", limits: "Limits on activity", doNotGive: "Medicines camp should not give", tetanus: "Last tetanus shot", insurance: "Insurance", notes: "Other notes" };
export default function FormPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <StepIn why="Sign in with your camp staff account."><StepUp system="camp" why="Health information needs a second step."><Inside key={id} id={id} /></StepUp></StepIn>;
}

function Inside({ id }: { id: string }) {
  const form = useRead("camp", "form", { camperId: id });
  const [fix, setFix] = useState<{ field: HealthField; value: string } | null>(null);
  return (
    <Screen title={form.data?.camper ?? "Health form"} detail="The whole health form. Camp keeps a record of who opens it.">
      <Loaded from={form}>{(d) => <Cols>
        <Card title="Health form"><Txt soft>{d.signed ? `Signed: ${d.signed.toLowerCase()}` : "Not signed yet"}</Txt><View>{healthFields.map((f, i) => <Row key={f} first={i === 0} title={d.form[f] || "Nothing listed"} detail={words[f]} end={<Btn small label="Correct" hint={words[f]} onPress={() => setFix({ field: f, value: d.form[f] })} />} />)}</View></Card>
        <View style={{ gap: 16 }}>
          <Card title="Medicines">{d.form.medicines.length ? d.form.medicines.map((m, i) => <Row key={m.id} first={i === 0} icon="med" title={m.name} detail={`${m.dose} · ${m.time}`} />) : <Txt soft>None listed.</Txt>}</Card>
          <Card title="Corrections">{d.corrections.length ? d.corrections.map((x, i) => <Row key={x.id} first={i === 0} icon="doc" title={words[x.field as HealthField] ?? x.field} detail={`${x.why} · ${x.by}, ${x.when}`} />) : <Txt soft>None.</Txt>}</Card>
        </View>
      </Cols>}</Loaded>
      {fix ? <Fix camperId={id} {...fix} onClose={() => setFix(null)} /> : null}
    </Screen>
  );
}

function Fix({ camperId, field, value, onClose }: { camperId: string; field: HealthField; value: string; onClose: () => void }) {
  const save = useDo("camp", "correctForm", { done: "Corrected. Camp keeps the old answer too." });
  const [now, setNow] = useState(value), [why, setWhy] = useState("");
  return (
    <Sheet open title={`Correct ${words[field].toLowerCase()}`} onClose={onClose}>
      <Field label={words[field]} area value={now} onChangeText={setNow} maxLength={1000} />
      <Field label="Why is it changing?" hint="Such as: the parent told me at check-in." value={why} onChangeText={setWhy} maxLength={300} />
      <Btn wide tone="gold" label="Save correction" busy={save.busy} disabled={now.trim() === value.trim() || why.trim().length < 3} onPress={async () => { if (await save.run({ camperId, field, value: now, why })) onClose(); }} />
    </Sheet>
  );
}
