import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import type { AreaClub } from "@/contract/events";
import { useRead } from "@/data/app";
import { usePerson } from "@/data/person";
import { ClubView, ClubViewBar } from "@/features/club-view";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Card, Chips, Cols, Empty, Loaded, Pill, Row, Search } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useWebPage } from "@/ui/web-page";
import { count, monthName } from "@/ui/when";

export default function Clubs() {
  return <StepIn why="Sign in to see the clubs you look after."><StepUp why="Club records need a second step."><ClubView><Inside /></ClubView></StepUp></StepIn>;
}
const kinds = [["all", "All"], ["pathfinder", "Pathfinder"], ["adventurer", "Adventurer"]] as const;
const pastDue = (c: AreaClub) => c.months.filter((m) => m.pastDue).reverse();
/** Each kind of report once, with its months. */
const behindOn = (c: AreaClub) => [...new Set(pastDue(c).map((m) => m.report))].map((r) => `${r} for ${pastDue(c).filter((m) => m.report === r).map((m) => monthName(m.month)).join(", ")} is past due`).join(". ");

function Inside() {
  const router = useRouter();
  const web = useWebPage();
  const { roles } = usePerson();
  const clubs = useRead("events", "areaClubs", {});
  const [q, setQ] = useState(""), [kind, setKind] = useState<(typeof kinds)[number][0]>("all");
  const open = (c: AreaClub) => router.push(`/clubs/${c.id}`);
  const site = [["area:records", "Monthly Records", "doc"], ...(roles.includes("youthAdmin") ? [["youth", "Youth directory", "users"]] : [])] as [string, string, string][];
  return (
    <Screen title="Clubs" detail={clubs.data ? `${clubs.data.scope} · ${clubs.data.clubs.length}` : undefined}>
      <ClubViewBar />
      <Loaded from={clubs}>{({ clubs: all }) => {
        const behind = all.filter((c) => pastDue(c).length);
        const hit = all.filter((c) => (kind === "all" || c.kind === kind) && `${c.name} ${c.church}`.toLowerCase().includes(q.trim().toLowerCase()));
        return (
          <Cols>
            <View style={{ gap: 16 }}>
              <Card title={behind.length ? "Needs attention" : "Nothing is past due"}>
                {behind.length ? <View>{behind.map((c, i) => <Row key={c.id} first={i === 0} icon="alert" title={c.name} detail={behindOn(c)} onPress={() => open(c)} />)}</View> : <Empty>Every report that was due is in.</Empty>}
              </Card>
              <Search label="Club or church" value={q} onChange={setQ} />
              {new Set(all.map((c) => c.kind)).size > 1 ? <Chips label="Kind of club" value={kind} onChange={setKind} options={kinds} /> : null}
              <Card title="All clubs">
                {hit.length ? <View>{hit.map((c, i) => <Row key={c.id} first={i === 0} icon="club" title={c.name} detail={[c.church, count(c.members, "person", "people")].filter(Boolean).join(" · ")} end={pastDue(c).length ? <Pill tone="warn">Past due</Pill> : undefined} onPress={() => open(c)} />)}</View> : <Empty icon="find">No club matches.</Empty>}
              </Card>
            </View>
            <Card title="On the website">{site.map(([to, title, icon], i) => <Row key={to} first={i === 0} icon={icon} title={title} onPress={() => { void web(to); }} />)}</Card>
          </Cols>
        );
      }}</Loaded>
    </Screen>
  );
}
