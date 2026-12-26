import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useRead } from "@/data/app";
import { ClubView, ClubViewBar } from "@/features/club-view";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Avatar, Btn, Card, Cols, Empty, Grid, Loaded, Pill, Row, Search, Txt } from "@/ui/kit";
import type { Out } from "@/contract/core";
import type { EventsContract } from "@/contract/events";
import { Screen } from "@/ui/shell";
import { useWebPage } from "@/ui/web-page";
import { count, monthName, shortDay } from "@/ui/when";

const said = { "not due yet": "Not due yet", "not submitted": "Not submitted", submitted: "Submitted", reviewed: "Reviewed", other: "See the website" } as const;
const kinds = { youth: "", adult: "Adult", staff: "Staff", other: "" } as const;

type Next = NonNullable<Out<EventsContract, "areaClub">["next"]>;
const signedUp = ({ status, going }: Next) => {
  const people = `${count(going, "person", "people")} signed up`;
  return { confirmed: people, submitted: `${people}, not confirmed yet`, waitlisted: "On the waitlist", draft: "Started, not sent yet", cancelled: "Cancelled", "not registered": "Not registered yet", other: "See the website" }[status];
};

export default function OneClub() {
  return <StepIn why="Sign in to see the clubs you look after."><StepUp why="Club records need a second step."><ClubView><Inside /></ClubView></StepUp></StepIn>;
}
function Inside() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const web = useWebPage();
  const club = useRead("events", "areaClub", { clubId: id });
  const [q, setQ] = useState("");
  return (
    <Screen title={club.data?.name ?? "Club"} detail={club.data?.church || undefined}>
      <ClubViewBar />
      <Loaded from={club}>{(c) => {
        const hit = c.list.filter((m) => `${m.name} ${m.level} ${kinds[m.as]}`.toLowerCase().includes(q.trim().toLowerCase()));
        return (
          <Cols>
            <View style={{ gap: 16 }}>
              <Card title="Members" end={<Pill>{String(c.members)}</Pill>}>
                <Txt soft>View only. The club’s own leaders keep this list.</Txt>
                {c.list.length > 6 ? <Search label="Name or class" value={q} onChange={setQ} /> : null}
                {hit.length ? <Grid min={230}>{hit.map((m) => <Row key={m.id} first lead={<Avatar name={m.name} size={40} />} title={m.name} detail={[kinds[m.as], m.level].filter(Boolean).join(" · ") || undefined} />)}</Grid> : <Empty icon="find">{c.list.length ? "No one matches." : "No members are listed yet."}</Empty>}
              </Card>
            </View>
            <View style={{ gap: 16 }}>
              <Card title="Monthly reports">
                <View>{c.months.map((m, i) => <Row key={m.month} first={i === 0} icon={m.pastDue ? "alert" : "doc"} title={monthName(m.month)} detail={`${m.report} · ${said[m.status].toLowerCase()}`} end={m.pastDue ? <Pill tone="warn">Past due</Pill> : undefined} />)}</View>
              </Card>
              <Card title="Next club event">{c.next ? <Row first icon="events" title={c.next.name} detail={`${shortDay(c.next.startsAt)} · ${signedUp(c.next)}`} /> : <Txt soft>Nothing is coming up for this club.</Txt>}</Card>
              <Btn icon="globe" label="Open on the website" onPress={() => web(`area:club:${c.id}`)} />
            </View>
          </Cols>
        );
      }}</Loaded>
    </Screen>
  );
}
