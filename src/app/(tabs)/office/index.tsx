import { useRouter } from "expo-router";
import { useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { Card, Cols, Loaded, Row, Txt } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useWebPage } from "@/ui/web-page";
import { shortDay } from "@/ui/when";

export default function Office() {
  const router = useRouter();
  const web = useWebPage();
  const events = useRead("events", "events", {}), review = useRead("events", "review", {});
  const n = (review.data?.reports.length ?? 0) + (review.data?.requests.length ?? 0);
  return (
    <StepIn why="Sign in with your conference account.">
      <Screen title="Office" detail="What conference staff need away from a desk.">
        <Cols even>
          <Card title="Check people in"><Loaded from={events}>{({ events: list }) => <>{list.map((e, i) => <Row key={e.id} first={i === 0} icon="scan" title={e.name} detail={`${e.place} · ${shortDay(e.startsAt)}`} onPress={() => router.push(`/office/desk/${e.id}`)} />)}</>}</Loaded></Card>
          <Card title="Look after"><Row first icon="shield" title="Reports and group requests" detail={n ? "Waiting for a person" : "Nothing waiting"} badge={n} onPress={() => router.push("/office/review")} /><Row icon="doc" title="Monthly Records" detail="On the website" onPress={() => { void web("records"); }} /><Txt kind="small" soft>Setting up events, forms, prices and messages to many people stays on the website.</Txt></Card>
        </Cols>
      </Screen>
    </StepIn>
  );
}
