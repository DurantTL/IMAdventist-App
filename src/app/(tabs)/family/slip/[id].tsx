import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { newRid, say, useDo, useRead, useWaiting } from "@/data/app";
import { useSession } from "@/data/session";
import { Btn, Card, Check, Cols, Empty, Loaded, Pill, Txt } from "@/ui/kit";
import { useGoBack } from "@/ui/go-back";
import { Screen } from "@/ui/shell";
import { SignBox, type Signed } from "@/ui/sign";
import { shortDay } from "@/ui/when";

export default function Slip() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goBack = useGoBack();
  const session = useSession();
  const family = useRead("events", "family", {});
  const send = useDo("events", "signSlip", { label: "Permission slip", done: "Signed. Your club can see it." });
  const waiting = useWaiting("signSlip").some((w) => w.input.slipId === id);
  const [sign, setSign] = useState<Signed>({ name: session?.name ?? "", drawing: "" });
  const [read, setRead] = useState(false);
  const [rid] = useState(newRid);
  const go = async () => {
    if (!read) { say("Tick the box to show you have read it.", true); return; }
    if (sign.name.trim().length < 3) { say("Type your full name.", true); return; }
    if (await send.run({ slipId: id, signature: sign, rid })) goBack();
  };
  return (
    <Screen>
      <Loaded from={family}>{({ children }) => {
        const child = children.find((k) => k.slips.some((x) => x.id === id)); const slip = child?.slips.find((x) => x.id === id);
        if (!child || !slip) return <Card><Empty icon="doc">That slip was not found.</Empty></Card>;
        return <><Txt kind="h1">{slip.title}</Txt><Txt soft>For {child.name} · {child.clubName}</Txt><Cols even>
          <Card title="Please read"><Txt selectable>{slip.text}</Txt></Card>
          {slip.signedAt ? <Card title="Signed"><Pill tone="ok">{`${slip.signedBy}, ${shortDay(slip.signedAt)}`}</Pill></Card> : waiting ? <Card tone="gold" title="Waiting to send"><Txt>You signed this without a signal. It will send by itself.</Txt></Card>
            : <Card title="Sign"><Check on={read} onChange={setRead}>I am the parent or guardian, and I have read this.</Check><SignBox value={sign} onChange={setSign} /><Btn wide tone="gold" label="Sign and send" busy={send.busy} onPress={go} /></Card>}
        </Cols></>;
      }}</Loaded>
    </Screen>
  );
}
