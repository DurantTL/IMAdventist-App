import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useDo, useRead } from "@/data/app";
import { Avatar, Btn, Card, Empty, Loaded, Pill, Row, Txt } from "@/ui/kit";
import { Sheet } from "@/ui/shell";
import { useLook } from "@/ui/theme";

export function Groups({ current, onOpen, scroll }: { current: string | null; onOpen: (id: string) => void; scroll?: boolean }) {
  const { c } = useLook();
  const list = useRead("events", "groups", {}, { every: 20_000 });
  const accept = useDo("events", "acceptAgreement"), ask = useDo("events", "askToJoin", { done: "Asked. The conference approves each person." });
  // What to do once the agreement is accepted.
  const [next, setNext] = useState<{ open?: string; join?: string } | null>(null);
  const body = (
    <Loaded from={list}>{({ groups, open, agreement }) => {
      const go = (n: { open?: string; join?: string }) => { if (n.open) onOpen(n.open); else if (n.join) void ask.run({ groupId: n.join, version: agreement.version }); };
      const start = (n: { open?: string; join?: string }) => (agreement.accepted ? go(n) : setNext(n));
      return (
        <View style={{ gap: 14 }}>
          <Card>{groups.length ? groups.map((g, i) => <View key={g.id} style={current === g.id ? { backgroundColor: c.greenSoft, borderRadius: 16, marginHorizontal: -8, paddingHorizontal: 8 } : undefined}><Row first={i === 0 || current === g.id} lead={<Avatar name={g.name} />} title={g.name} detail={g.preview} badge={g.muted ? undefined : g.unread} onPress={() => start({ open: g.id })} /></View>) : <Empty icon="chat">You’re not in a group yet.</Empty>}</Card>
          {open.length ? <Card title="Groups you can ask to join">{open.map((g, i) => <Row key={g.id} first={i === 0} lead={<Avatar name={g.name} />} title={g.name} detail={g.description} end={g.requested ? <Pill tone="warn">Asked</Pill> : <Btn small label="Ask" onPress={() => start({ join: g.id })} />} />)}</Card> : null}
          <Sheet open={!!next} title="Our chat agreement" onClose={() => setNext(null)}>
            {agreement.body.split("\n").map((line) => <Txt key={line}>•  {line}</Txt>)}
            <Btn wide tone="gold" label="I agree" busy={accept.busy} onPress={async () => { if (await accept.run({ version: agreement.version }) && next) { go(next); setNext(null); } }} />
          </Sheet>
        </View>
      );
    }}</Loaded>
  );
  return scroll ? <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>{body}</ScrollView> : body;
}
