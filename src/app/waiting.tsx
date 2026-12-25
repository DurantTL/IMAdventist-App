import { noSignal, outbox, say, useNoSignal, useStepWanted, useWaiting } from "@/data/app";
import { config } from "@/config";
import { steppedUp, useSession } from "@/data/session";
import { StepUp } from "@/features/step-up";
import { Btn, Card, Empty, Row, Txt, Wrap } from "@/ui/kit";
import { PopUp } from "@/ui/pop-up";
import { Screen } from "@/ui/shell";

export default function WaitingList() { return <PopUp><Page /></PopUp>; }

function Page() {
  const list = useWaiting();
  const off = useNoSignal();
  const session = useSession();
  const wanted = useStepWanted();
  const bad = list.filter((w) => w.refused), good = list.filter((w) => !w.refused);
  const time = (at: number) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  if (wanted && list.length && !steppedUp(session)) return <StepUp back why="Your saved work needs a second step before it can send.">{null}</StepUp>;
  return (
    <Screen back title="Waiting to send" detail="Work you did without a signal. It sends by itself, in order, when the signal is back.">
      {bad.length ? <Card title="Needs a look" tone="red">{bad.map((w) => <Card key={w.id}><Txt bold>{w.label}</Txt><Txt kind="small" soft>{time(w.at)}</Txt><Txt>{w.refused}</Txt><Wrap><Btn small tone="navy" label="Try again" onPress={() => { outbox.again(w.id); void outbox.flush(); }} /><Btn small label="I’ve handled it" onPress={() => outbox.drop(w.id)} /></Wrap></Card>)}</Card> : null}
      <Card>{good.length ? good.map((w, i) => <Row key={w.id} first={i === 0} icon="clock" title={w.label} detail={time(w.at)} />) : <Empty>Everything has been sent.</Empty>}
        {good.length ? <Btn label="Try now" onPress={async () => { if (!await outbox.flush()) say("Still no signal. Your work is safe here."); }} /> : null}</Card>
      {config.practice ? <Card title="Practice"><Txt soft>Pretend there is no signal and keep working. Check-ins, medicines and messages wait here.</Txt><Btn tone={off ? "gold" : "plain"} label={off ? "Signal is back" : "Try with no signal"} onPress={() => noSignal.set(!off)} /></Card> : null}
    </Screen>
  );
}
