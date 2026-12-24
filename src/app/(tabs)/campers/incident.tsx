import { useState } from "react";
import { View } from "react-native";
import { newRid, useDo } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { Btn, Card, Field, Txt } from "@/ui/kit";
import { useGoBack } from "@/ui/go-back";
import { Screen } from "@/ui/shell";

export default function Incident() {
  const goBack = useGoBack();
  const send = useDo("camp", "incident", { label: "Incident report", done: "Sent to the camp director." });
  const [who, setWho] = useState(""), [what, setWhat] = useState(""), [done, setDone] = useState(""), [rid] = useState(newRid);
  return (
    <StepIn why="Sign in with your camp staff account.">
      <Screen title="Incident report" detail="The camp director reads these. In an emergency call 911 first, then the camp director.">
        <View style={{ width: "100%", maxWidth: 680 }}><Card>
          <Field label="Who was it about?" value={who} onChangeText={setWho} maxLength={120} />
          <Field label="What happened?" hint="Where, when and what you saw. Facts only." area value={what} onChangeText={setWhat} maxLength={2000} />
          <Field label="What did you do?" area value={done} onChangeText={setDone} maxLength={1000} />
          <Btn wide tone="gold" label="Send report" busy={send.busy} disabled={who.trim().length < 2 || what.trim().length < 5} onPress={async () => { if (await send.run({ who, what, done, rid })) goBack(); }} />
          <Txt kind="small" soft>You can’t change a report after it is sent. Write another to add to it.</Txt>
        </Card></View>
      </Screen>
    </StepIn>
  );
}
