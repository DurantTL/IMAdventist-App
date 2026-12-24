import { noSignal, outbox, say, useNoSignal, useWaiting } from "@/data/app";
import { config } from "@/config";
import { Btn, Card, Empty, Row, Txt } from "@/ui/kit";
import { Screen } from "@/ui/shell";

export default function WaitingList() {
  const list = useWaiting();
  const off = useNoSignal();
  const bad = list.filter((w) => w.refused), good = list.filter((w) => !w.refused);
  const time = (at: number) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <Screen back title="Waiting to send" detail="Work you did without a signal. It sends by itself, in order, when the signal is back.">
      {bad.length ? <Card title="Needs a look" tone="red">{bad.map((w) => <Card key={w.id}><Txt bold>{w.label}</Txt><Txt kind="small" soft>{time(w.at)}</Txt><Txt>{w.refused}</Txt><Btn small label="I’ve handled it" onPress={() => outbox.drop(w.id)} /></Card>)}</Card> : null}
      <Card>{good.length ? good.map((w, i) => <Row key={w.id} first={i === 0} icon="clock" title={w.label} detail={time(w.at)} />) : <Empty>Everything has been sent.</Empty>}
        {good.length ? <Btn label="Try now" onPress={async () => { if (!await outbox.flush()) say("Still no signal. Your work is safe here."); }} /> : null}</Card>
      {config.practice ? <Card title="Practice"><Txt soft>Pretend there is no signal and keep working. Check-ins, medicines and messages wait here.</Txt><Btn tone={off ? "gold" : "plain"} label={off ? "Signal is back" : "Try with no signal"} onPress={() => noSignal.set(!off)} /></Card> : null}
    </Screen>
  );
}
