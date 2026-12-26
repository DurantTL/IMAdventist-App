import { useRouter } from "expo-router";
import { useRead } from "@/data/app";
import { usePerson } from "@/data/person";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Card, Cols, Empty, Loaded, Row, Txt } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useWebPage } from "@/ui/web-page";
import { shortDay } from "@/ui/when";

export default function Office() { return <StepIn why="Sign in with your conference account."><StepUp why="Office tools need a second step."><Inside /></StepUp></StepIn>; }
function Inside() {
  const router = useRouter();
  const web = useWebPage();
  const staff = usePerson().roles.includes("staff");
  const desks = useRead("events", "desks", {}), review = useRead("events", "review", {}, { enabled: staff });
  const n = (review.data?.reports.length ?? 0) + (review.data?.requests.length ?? 0);
  return (
    <Screen title="Office" detail="What conference staff need away from a desk.">
      <Cols even>
        <Card title="Check people in"><Loaded from={desks}>{({ events: list }) => list.length ? <>{list.map((e, i) => <Row key={e.id} first={i === 0} icon="scan" title={e.name} detail={`${e.place} · ${shortDay(e.startsAt)}`} onPress={() => router.push(`/office/desk/${e.id}`)} />)}</> : <Empty icon="events">You have no events to check people in for.</Empty>}</Loaded></Card>
        {staff ? <Card title="Look after"><Row first icon="shield" title="Reports and group requests" detail={n ? "Waiting for a person" : "Nothing waiting"} badge={n} onPress={() => router.push("/office/review")} /><Row icon="doc" title="Monthly Records" detail="On the website" onPress={() => { void web("records"); }} /><Txt kind="small" soft>Setting up events, forms, prices and messages to many people stays on the website.</Txt></Card> : null}
      </Cols>
    </Screen>
  );
}
