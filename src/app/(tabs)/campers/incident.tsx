import { useState } from "react";
import { View } from "react-native";
import { incidentKinds } from "@/contract/camp";
import { newRid, useDo } from "@/data/app";
import { PickCamper } from "@/features/pick-camper";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Btn, Card, Chips, Field, Txt } from "@/ui/kit";
import { useGoBack } from "@/ui/go-back";
import { Screen } from "@/ui/shell";

const words = { injury: "Injury", illness: "Illness", behavior: "Behavior", safety: "Safety", property: "Property", other: "Something else" } as const;
export default function IncidentPage() { return <StepIn why="Sign in with your camp staff account."><StepUp system="camp" why="Camper lists need a second step."><Inside /></StepUp></StepIn>; }

function Inside() {
  const goBack = useGoBack();
  const send = useDo("camp", "incident", { label: "Incident report", done: "Sent to the camp director." });
  const [kind, setKind] = useState<"" | (typeof incidentKinds)[number]>(""), [about, setAbout] = useState<"camper" | "other">("camper"), [who, setWho] = useState("");
  const [what, setWhat] = useState(""), [done, setDone] = useState(""), [rid] = useState(newRid);
  const ready = !!kind && (about === "other" || !!who) && what.trim().length >= 5 && done.trim().length >= 2;
  return (
    <Screen title="Incident report" detail="The camp director reads these. In an emergency call 911 first, then the camp director.">
      <View style={{ width: "100%", maxWidth: 680 }}><Card>
        <Txt kind="label">What kind?</Txt><Chips label="Kind of incident" value={kind} onChange={setKind} options={incidentKinds.map((k) => [k, words[k]] as const)} />
        <Txt kind="label">Who was it about?</Txt><Chips label="About" value={about} onChange={setAbout} options={[["camper", "A camper"], ["other", "Staff or a visitor"]]} />
        {about === "camper" ? <PickCamper value={who} onChange={setWho} /> : null}
        <Field label="What happened?" hint={about === "other" ? "Say who it was, where, when and what you saw. Facts only." : "Where, when and what you saw. Facts only."} area value={what} onChangeText={setWhat} maxLength={2000} />
        <Field label="What did you do?" area value={done} onChangeText={setDone} maxLength={1000} />
        <Btn wide tone="gold" label="Send report" busy={send.busy} disabled={!ready} onPress={async () => { if (kind && await send.run({ kind, camperId: about === "camper" ? who : null, what, done, rid, doneAt: new Date().toISOString() })) goBack(); }} />
        <Txt kind="small" soft>You can’t change a report after it is sent. Write another to add to it.</Txt>
      </Card></View>
    </Screen>
  );
}
