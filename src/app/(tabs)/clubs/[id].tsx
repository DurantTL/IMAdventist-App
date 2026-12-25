import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Avatar, Btn, Card, Cols, Empty, Grid, Loaded, Pill, Row, Search, Txt } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useWebPage } from "@/ui/web-page";
import { count, shortDay } from "@/ui/when";

const said = { "not started": "Not started", started: "Started, not sent", sent: "Sent", reviewed: "Reviewed" } as const;

export default function OneClub() {
  return <StepIn why="Sign in to see the clubs you look after."><StepUp why="Club records need a second step."><Inside /></StepUp></StepIn>;
}
function Inside() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const web = useWebPage();
  const club = useRead("events", "areaClub", { clubId: id });
  const [q, setQ] = useState("");
  return (
    <Screen title={club.data?.name ?? "Club"} detail={club.data?.church}>
      <Loaded from={club}>{(c) => {
        const hit = c.list.filter((m) => `${m.name} ${m.level}`.toLowerCase().includes(q.trim().toLowerCase()));
        return (
          <Cols>
            <View style={{ gap: 16 }}>
              <Card title="Members" end={<Pill>{String(c.members)}</Pill>}>
                <Txt soft>View only. The club’s own leaders keep this list.</Txt>
                {c.list.length > 6 ? <Search label="Name or class" value={q} onChange={setQ} /> : null}
                {hit.length ? <Grid min={230}>{hit.map((m) => <Row key={m.id} first lead={<Avatar name={m.name} size={40} />} title={m.name} detail={m.level} />)}</Grid> : <Empty icon="find">{c.list.length ? "No one matches." : "No members are listed yet."}</Empty>}
              </Card>
            </View>
            <View style={{ gap: 16 }}>
              <Card title="Monthly Record">
                {c.late.map((m, i) => <Row key={m} first={i === 0} icon="alert" title={m} detail="Past due" end={<Pill tone="warn">Late</Pill>} />)}
                <Row first={!c.late.length} icon="doc" title="This month" detail={said[c.record.status]} />
              </Card>
              <Card title="Next club event">{c.next ? <Row first icon="events" title={c.next.name} detail={`${shortDay(c.next.startsAt)} · ${c.next.going ? `${count(c.next.going, "person", "people")} signed up` : "No one signed up yet"}`} /> : <Txt soft>Nothing is coming up for this club.</Txt>}</Card>
              <Btn icon="globe" label="Open on the website" onPress={() => web(`area:club:${c.id}`)} />
            </View>
          </Cols>
        );
      }}</Loaded>
    </Screen>
  );
}
