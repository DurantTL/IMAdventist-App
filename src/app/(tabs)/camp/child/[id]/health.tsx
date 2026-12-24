import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import type { HealthForm } from "@/contract/camp";
import { newRid, say, useDo, useRead } from "@/data/app";
import { useSession } from "@/data/session";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Btn, Card, Check, Chips, Cols, Field, Loaded, Txt } from "@/ui/kit";
import { useGoBack } from "@/ui/go-back";
import { Screen } from "@/ui/shell";
import { SignBox, type Signed } from "@/ui/sign";

export default function Health() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const form = useRead("camp", "health", { childId: id });
  return <StepIn why="Sign in to open the health form."><StepUp why="Health information needs a second step."><Screen title="Camp health form" detail="Only your family, the camp nurse and the camp director see all of it.">
    <Loaded from={form}>{(d) => <Edit id={id} start={d.form} signed={d.signed} />}</Loaded>
  </Screen></StepUp></StepIn>;
}
const times = ["8:00 AM", "12:00 PM", "6:00 PM", "9:00 PM", "As needed"].map((t) => [t, t] as const);
function Edit({ id, start, signed }: { id: string; start: HealthForm; signed: string | null }) {
  const goBack = useGoBack();
  const session = useSession();
  const save = useDo("camp", "saveHealth", { done: "Saved and signed. The camp nurse can see it." });
  const [f, setF] = useState(start), [sign, setSign] = useState<Signed>({ name: session?.name ?? "", drawing: "" }), [ok, setOk] = useState(false);
  const line = (key: Exclude<keyof HealthForm, "medicines">, label: string, hint?: string, area = false) => <Field label={label} hint={hint} area={area} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} />;
  const med = (i: number, m: Partial<HealthForm["medicines"][number]>) => setF({ ...f, medicines: f.medicines.map((x, j) => (j === i ? { ...x, ...m } : x)) });
  const go = async () => {
    if (!ok) { say("Tick the box to show this is right.", true); return; }
    if (sign.name.trim().length < 3) { say("Type your full name.", true); return; }
    if (await save.run({ childId: id, form: f, signature: sign })) goBack();
  };
  return (
    <Cols even>
      <View style={{ gap: 16 }}>
        <Card title="Health">{signed ? <Txt soft>Last signed: {signed.toLowerCase()}</Txt> : null}{line("allergies", "Allergies", "Foods, medicines, stings. Leave blank for none.")}{line("food", "Food needs")}{line("limits", "Limits on activity")}{line("doNotGive", "Medicines camp should not give")}{line("notes", "Anything else the nurse should know", undefined, true)}</Card>
        <Card title="Shots and insurance">{line("tetanus", "Date of last tetanus shot")}{line("insurance", "Insurance plan and member number")}</Card>
      </View>
      <View style={{ gap: 16 }}>
        <Card title="Medicines at camp">{f.medicines.map((m, i) => <Card key={m.id} title={m.name || "New medicine"}><Field label="Name" value={m.name} onChangeText={(name) => med(i, { name })} /><Field label="Dose" value={m.dose} onChangeText={(dose) => med(i, { dose })} /><Chips label="Time" value={m.time} onChange={(time) => med(i, { time })} options={times} /><Btn small tone="link" label="Remove this medicine" onPress={() => setF({ ...f, medicines: f.medicines.filter((_, j) => j !== i) })} /></Card>)}{f.medicines.length < 12 ? <Btn icon="plus" label="Add a medicine" onPress={() => setF({ ...f, medicines: [...f.medicines, { id: newRid(), name: "", dose: "", time: "8:00 AM" }] })} /> : null}</Card>
        <Card title="Sign"><Check on={ok} onChange={setOk}>I am the parent or guardian, and this is right today.</Check><SignBox value={sign} onChange={setSign} /><Btn wide tone="gold" label="Save and sign" busy={save.busy} onPress={go} /><Txt kind="small" soft>This form stays with camp. It is not sent to your child’s club.</Txt></Card>
      </View>
    </Cols>
  );
}
