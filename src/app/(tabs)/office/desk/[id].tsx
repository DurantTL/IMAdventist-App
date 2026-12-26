import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { newRid, say, useDo, useRead, useWaiting } from "@/data/app";
import { Scanner } from "@/features/scanner";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Btn, Card, Empty, Field, Grid, Loaded, Meter, Pill, Search, Toggle, Txt } from "@/ui/kit";
import { Screen, Sheet } from "@/ui/shell";
import { clock, count } from "@/ui/when";

export default function Desk() { return <StepIn why="Sign in with your conference account."><StepUp why="Check-in lists need a second step."><Inside /></StepUp></StepIn>; }
function Inside() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const desk = useRead("events", "desk", { eventId: id }, { every: 15_000 });
  const check = useDo("events", "deskCheckIn", { label: "Event check-in", done: null }), undo = useDo("events", "deskUndo", { done: "Undone." });
  const waiting = useWaiting("deskCheckIn").filter((w) => w.input.eventId === id && !w.refused);
  const [q, setQ] = useState(""), [scan, setScan] = useState(false), [code, setCode] = useState("");
  const late = (p: { id: string }) => waiting.some((w) => (w.input.personIds as string[] | undefined)?.includes(p.id));
  // The list has no pass codes, so a scan can’t be matched to a name until it is sent.
  const scans = waiting.filter((w) => w.input.pass).length;
  const pass = async (value: string) => {
    try { const a = await check.ask({ eventId: id, pass: value.trim(), rid: newRid() }); if (a) say(a.already ? `${a.names.join(", ")} was already checked in.` : `${a.names.join(", ")} is checked in.`); setCode(""); return true; } catch { return false; }
  };
  return (
    <Screen title={desk.data?.eventName ?? "Check in"} detail="Scan a pass, or find the name." end={<Btn tone="gold" icon="scan" label="Scan" onPress={() => setScan(true)} />}>
      <Loaded from={desk}>{({ parties }) => {
        const all = parties.flatMap((r) => r.people), hit = parties.filter((r) => `${r.label} ${r.id} ${r.people.map((p) => p.name).join(" ")}`.toLowerCase().includes(q.trim().toLowerCase()));
        return <>
          <Meter value={all.filter((p) => p.checkedInAt || late(p)).length} of={all.length} label="checked in" />
          {scans ? <Pill tone="warn">{`${count(scans, "scanned pass", "scanned passes")} waiting to send`}</Pill> : null}
          <Search label="Name, club or number" value={q} onChange={setQ} />
          {hit.length ? <Grid min={340}>{hit.map((r) => { const left = r.people.filter((p) => !p.checkedInAt && !late(p)); return (
            <Card key={r.id} title={r.label} end={<Pill tone={left.length ? undefined : "ok"}>{left.length ? `${r.people.length - left.length} of ${r.people.length}` : "All here"}</Pill>}>
              <Txt kind="small" soft>{r.id} · {r.lodging}</Txt>
              <View style={{ gap: 8 }}>{r.people.map((p) => <Toggle key={p.id} on={!!p.checkedInAt || late(p)} disabled={late(p)} label={p.name} detail={late(p) ? "Waiting to send" : p.checkedInAt ? `Checked in at ${clock(p.checkedInAt)}. Tap to undo` : undefined} onPress={() => (p.checkedInAt ? undo.run({ eventId: id, personId: p.id }) : check.run({ eventId: id, personIds: [p.id], rid: newRid() }))} />)}</View>
              {left.length > 1 ? <Btn tone="gold" label={`Check in all ${left.length}`} busy={check.busy} onPress={() => check.run({ eventId: id, personIds: left.map((p) => p.id), rid: newRid() })} /> : null}
            </Card>); })}</Grid> : <Card><Empty icon="find">No one matches.</Empty></Card>}
        </>;
      }}</Loaded>
      <Sheet open={scan} title="Scan a pass" onClose={() => setScan(false)}>
        {scan ? <Scanner onCode={pass} /> : null}
        <Field label="Or type the pass code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} /><Btn label="Check in" disabled={!code.trim()} busy={check.busy} onPress={() => pass(code)} />
      </Sheet>
    </Screen>
  );
}
