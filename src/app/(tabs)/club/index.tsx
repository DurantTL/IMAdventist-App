import { useState } from "react";
import { View } from "react-native";
import { newRid, useDo, useRead, useWaiting } from "@/data/app";
import { StepUp } from "@/features/step-up";
import { StepIn } from "@/features/step-in";
import type { Out } from "@/contract/core";
import type { EventsContract } from "@/contract/events";
import { Avatar, Btn, Card, Chips, Cols, Empty, Grid, Loaded, Pill, Ring, Row, Toggle, Txt, s } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useWebPage } from "@/ui/web-page";
import { count } from "@/ui/when";

type Club = Out<EventsContract, "club">["clubs"][number];
export default function MyClub() {
  return <StepIn why="Sign in to open your club."><StepUp why="Club rosters need a second step."><Inside /></StepUp></StepIn>;
}
function Inside() {
  const clubs = useRead("events", "club", {});
  const [pick, setPick] = useState<string | null>(null);
  return (
    <Screen title="My Club" detail="Quick jobs here. Bigger jobs open on the website, already signed in.">
      <Loaded from={clubs}>{({ clubs: list }) => {
        const club = list.find((c) => c.id === pick) ?? list[0];
        if (!club) return <Card><Empty icon="club">You’re not a director of a club this year.</Empty></Card>;
        return <>{list.length > 1 ? <Chips label="Which club" value={club.id} onChange={setPick} options={list.map((c) => [c.id, c.name] as const)} /> : null}<One key={club.id} club={club} /></>;
      }}</Loaded>
    </Screen>
  );
}
function One({ club }: { club: Club }) {
  const web = useWebPage();
  const save = useDo("events", "attendance", { label: `Attendance, ${club.name}`, done: "Attendance saved." }), answer = useDo("events", "answerSignup"), remind = useDo("events", "remindSlips");
  const waiting = useWaiting("attendance").some((w) => w.input.clubId === club.id);
  const saved = club.members.filter((m) => m.present).map((m) => m.id);
  const [here, setHere] = useState<string[] | null>(null);
  const now = here ?? saved;
  const missing = club.members.filter((m) => !m.slip).length;
  const today = new Date();
  const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return (
    <Cols>
      <View style={{ gap: 16 }}>
        {club.signups.map((x) => <Card key={x.id} title={`${x.child} wants to join`}><Txt soft>{x.level} · asked by {x.by}, {x.relation.toLowerCase()}</Txt><View style={{ flexDirection: "row", gap: 9 }}><Btn tone="gold" label="Accept" busy={answer.busy} onPress={() => answer.run({ clubId: club.id, signupId: x.id, accept: true })} /><Btn label="Decline" onPress={() => answer.run({ clubId: club.id, signupId: x.id, accept: false })} /></View></Card>)}
        <Card title="Who’s here today" end={<Pill tone={waiting ? "warn" : undefined}>{waiting ? "Waiting to send" : `${now.length} of ${club.members.length}`}</Pill>}>
          <Grid min={210}>{club.members.map((m) => <Toggle key={m.id} on={now.includes(m.id)} label={m.name} detail={m.level} onPress={() => setHere(now.includes(m.id) ? now.filter((x) => x !== m.id) : [...now, m.id])} />)}</Grid>
          <Btn tone="gold" label="Save attendance" busy={save.busy} disabled={!here} onPress={async () => { if (await save.run({ clubId: club.id, day, present: now, rid: newRid() })) setHere(null); }} />
        </Card>
      </View>
      <View style={{ gap: 16 }}>
        {club.packet ? <Card title={club.packet.eventName}><View style={s.line}><Ring value={club.packet.ready} of={club.packet.total} /><Txt style={s.flex}>{missing ? `${count(missing, "family still needs", "families still need")} to sign.` : "Every slip is signed."}</Txt></View>{missing ? <><View>{club.members.filter((m) => !m.slip).map((m, i) => <Row key={m.id} first={i === 0} lead={<Avatar name={m.name} size={36} />} title={m.name} />)}</View><Btn icon="bell" label="Remind these families" busy={remind.busy} onPress={() => remind.run({ clubId: club.id })} /></> : null}</Card> : null}
        <Card title="On the website">{([["club:roster", "Roster", "users", "Add, edit and move members"], ["club:reports", "Monthly record", "doc", club.record.status === "sent" ? "Sent" : "Not sent yet"], ["club:forms", "Forms and slips", "doc", "Make and send forms"], ["club:money", "Dues and money", "cash", "Ledger and receipts"]] as const).map(([to, t, icon, d], i) => <Row key={to} first={i === 0} icon={icon} title={t} detail={d} onPress={() => { void web(to); }} />)}</Card>
      </View>
    </Cols>
  );
}
