import { useState } from "react";
import { View } from "react-native";
import { newRid, useDo, useRead, useWaiting } from "@/data/app";
import { StepUp } from "@/features/step-up";
import { StepIn } from "@/features/step-in";
import { Refusal, type Out } from "@/contract/core";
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
  const save = useDo("events", "attendance", { label: `Attendance, ${club.name}`, done: "Attendance saved." }), answer = useDo("events", "answerSignup");
  // A day can have more than one meeting, each with its own note.
  const [pick, setPick] = useState<string | null>(null);
  const note = club.meetings.find((m) => m.id === pick) ?? club.meetings[0];
  const today = new Date();
  const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  // Attendance for this meeting that still has to send. It shows as marked, and can change again once it is sent.
  const waiting = useWaiting("attendance").find((w) => !w.refused && w.input.clubId === club.id && w.input.day === day && w.input.meetingId === (note?.id ?? null));
  const sending = waiting && (waiting.input.members as { id: string; present: boolean }[]).filter((m) => m.present).map((m) => m.id);
  const saved = sending ?? note?.present ?? [], version = note?.version ?? "";
  // Marks not saved yet, and the version they started from. When someone else saves first, theirs shows instead.
  const [here, setHere] = useState<{ version: string; ids: string[] } | null>(null);
  const late = !!here && here.version !== version;
  const now = here && !late ? here.ids : saved;
  const missing = club.members.filter((m) => !m.slip).length;
  const reply = async (x: Club["signups"][number], accept: boolean) => {
    try { await answer.ask({ clubId: club.id, signupId: x.id, version: x.version, accept }); } catch (e) { if (e instanceof Refusal && e.code === "USE_WEBSITE") await web("club:signups"); }
  };
  return (
    <Cols>
      <View style={{ gap: 16 }}>
        {club.signups.map((x) => <Card key={x.id} title={`${x.child} wants to join`}><Txt soft>{x.level} · asked by {x.by}, {x.relation.toLowerCase()}</Txt><View style={{ flexDirection: "row", gap: 9 }}><Btn tone="gold" label="Accept" busy={answer.busy} onPress={() => reply(x, true)} /><Btn label="Decline" busy={answer.busy} onPress={() => reply(x, false)} /></View></Card>)}
        <Card title="Who’s here today" end={<Pill tone={waiting ? "warn" : undefined}>{waiting ? "Waiting to send" : `${now.length} of ${club.members.length}`}</Pill>}>
          {club.meetings.length > 1 ? <Chips label="Which meeting" value={note!.id} onChange={(id) => { setPick(id); setHere(null); }} options={club.meetings.map((m) => [m.id, m.title] as const)} /> : null}
          {waiting ? <Txt soft>{`${now.length} of ${club.members.length} marked here. You can change it once it sends.`}</Txt> : null}
          {late ? <Txt>Someone else saved attendance just now. This is what they saved.</Txt> : null}
          <Grid min={210}>{club.members.map((m) => <Toggle key={m.id} on={now.includes(m.id)} label={m.name} detail={m.level} disabled={!!waiting} onPress={() => setHere({ version, ids: now.includes(m.id) ? now.filter((x) => x !== m.id) : [...now, m.id] })} />)}</Grid>
          <Btn tone="gold" label="Save attendance" busy={save.busy} disabled={!here || late || !!waiting} onPress={async () => { if (await save.run({ clubId: club.id, day, meetingId: note?.id ?? null, version, members: club.members.map((m) => ({ id: m.id, present: now.includes(m.id) })), rid: newRid() })) setHere(null); }} />
        </Card>
      </View>
      <View style={{ gap: 16 }}>
        {club.packet ? <Card title={club.packet.eventName}><View style={s.line}><Ring value={club.packet.ready} of={club.packet.total} /><Txt style={s.flex}>{missing ? `${count(missing, "family still needs", "families still need")} to sign.` : "Every slip is signed."}</Txt></View>{missing ? <View>{club.members.filter((m) => !m.slip).map((m, i) => <Row key={m.id} first={i === 0} lead={<Avatar name={m.name} size={36} />} title={m.name} />)}</View> : null}</Card> : null}
        <Card title="On the website">{([["club:roster", "Roster", "users", "Add, edit and move members"], ["club:reports", "Monthly record", "doc", ({ sent: "Sent", reviewed: "Reviewed", "not started": "Not sent yet", started: "Not sent yet", other: "See where it stands" } as const)[club.record.status]], ["club:forms", "Forms and slips", "doc", "Make and send forms"], ["club:money", "Dues and money", "cash", "Ledger and receipts"]] as const).map(([to, t, icon, d], i) => <Row key={to} first={i === 0} icon={icon} title={t} detail={d} onPress={() => { void web(to); }} />)}</Card>
      </View>
    </Cols>
  );
}
