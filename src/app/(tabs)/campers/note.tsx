import { useState } from "react";
import { View } from "react-native";
import { newRid, useDo } from "@/data/app";
import { usePerson } from "@/data/person";
import { notesFrom } from "@/features/camp-parts";
import { PickCamper } from "@/features/pick-camper";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Btn, Card, Empty, Field, Txt } from "@/ui/kit";
import { useGoBack } from "@/ui/go-back";
import { Screen } from "@/ui/shell";

export default function NotePage() { return <StepIn why="Sign in with your camp staff account."><StepUp system="camp" why="Camper lists need a second step."><Inside /></StepUp></StepIn>; }

function Inside() {
  return notesFrom(usePerson().campRole) ? <Write /> : <Screen title="Behavior note"><Card><Empty icon="doc">Your camp job can’t write behavior notes.</Empty></Card></Screen>;
}

function Write() {
  const goBack = useGoBack();
  const send = useDo("camp", "behaviorNote", { label: "Behavior note", done: "Sent." });
  const [who, setWho] = useState(""), [text, setText] = useState(""), [rid] = useState(newRid);
  return (
    <Screen title="Behavior note" detail="The camp director and nurse read these.">
      <View style={{ width: "100%", maxWidth: 680 }}><Card>
        <Txt kind="label">Who is it about?</Txt><PickCamper value={who} onChange={setWho} />
        <Field label="What did you see?" hint="Where, when and what happened. Facts only." area value={text} onChangeText={setText} maxLength={1000} />
        <Btn wide tone="gold" label="Send note" busy={send.busy} disabled={!who || text.trim().length < 5} onPress={async () => { if (await send.run({ camperId: who, text, rid, doneAt: new Date().toISOString() })) goBack(); }} />
        <Txt kind="small" soft>The app does not show a note again after it is sent.</Txt>
      </Card></View>
    </Screen>
  );
}
