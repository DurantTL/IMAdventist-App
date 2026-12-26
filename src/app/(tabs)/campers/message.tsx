import { useState } from "react";
import { View } from "react-native";
import type { ThreadDesk } from "@/contract/camp";
import { newRid, useDo } from "@/data/app";
import { usePerson } from "@/data/person";
import { PickCamper } from "@/features/pick-camper";
import { CampJob } from "@/features/camp-job";
import { Btn, Card, Field, Txt } from "@/ui/kit";
import { useGoBack } from "@/ui/go-back";
import { Screen } from "@/ui/shell";

export default function WritePage() { return <CampJob page="families"><Inside /></CampJob>; }

function Inside() {
  const { campRole } = usePerson();
  // Only the jobs that answer families open this page.
  return <Screen title="Write to a family" detail="The family can answer in the app.">{campRole ? <Write to={campRole as ThreadDesk} /> : null}</Screen>;
}

function Write({ to }: { to: ThreadDesk }) {
  const goBack = useGoBack();
  const send = useDo("camp", "message", { label: "Message to a family", done: "Sent." });
  const [who, setWho] = useState(""), [text, setText] = useState(""), [rid] = useState(newRid);
  return (
    <View style={{ width: "100%", maxWidth: 680 }}><Card>
      <Txt kind="label">Which camper is it about?</Txt><PickCamper value={who} onChange={setWho} />
      <Field label="Message" area value={text} onChangeText={setText} maxLength={1000} />
      <Btn wide tone="gold" label="Send" busy={send.busy} disabled={!who || !text.trim()} onPress={async () => { if (await send.run({ threadId: null, childId: who, to, body: text, rid })) goBack(); }} />
    </Card></View>
  );
}
