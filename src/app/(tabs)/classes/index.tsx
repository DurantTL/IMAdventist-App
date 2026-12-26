import { View } from "react-native";
import { newRid, useDo, useRead, useWaiting } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Avatar, Btn, Card, Empty, Grid, Loaded, Pill, Row, Txt, s } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useLook } from "@/ui/theme";

export default function Classes() { return <StepIn why="Sign in to see your classes."><StepUp why="Class lists need a second step."><Inside /></StepUp></StepIn>; }

function Inside() {
  const { c } = useLook();
  const list = useRead("events", "classes", {});
  const mark = useDo("events", "markStudent", { label: "Class mark" });
  const waiting = useWaiting("markStudent");
  return (
      <Screen title="Classes" detail={list.data?.teaching ? "Mark who is here and who finished." : "Your honor classes."}>
        <Loaded from={list}>{({ classes, teaching }) => classes.length ? <Grid min={340}>{classes.map((k) => (
          <Card key={k.id} title={k.name} end={teaching ? <Pill>{`${k.students.length} of ${k.seats}`}</Pill> : undefined}>
            <View><Row first icon="clock" title={k.when} detail={k.eventName} /><Row icon="pin" title={k.place} /></View>
            {teaching && k.marking === "locked" && k.students.length ? <Txt soft>Marking is closed for this class. Ask the conference if something needs to change.</Txt> : null}
            {teaching ? k.students.map((x) => {
              const sent = waiting.filter((w) => w.input.classId === k.id && w.input.studentId === x.id).at(-1);
              const now = (sent?.input.mark as typeof x.mark | undefined) ?? x.mark;
              const set = (m: typeof x.mark) => mark.run({ classId: k.id, studentId: x.id, mark: m === now ? "none" : m, rid: newRid() });
              return <View key={x.id} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 11, gap: 9 }}><View style={s.line}><Avatar name={x.name} /><View style={s.flex}><Txt bold>{x.name}</Txt><Txt kind="small" soft>{x.club}{x.locked ? " · in the honor record" : sent ? " · waiting to send" : ""}</Txt></View></View><View style={{ flexDirection: "row", gap: 8 }}><Btn small disabled={k.marking === "locked" || x.locked} tone={now === "here" ? "green" : "plain"} label={now === "here" ? "✓ Here" : "Here"} onPress={() => set("here")} /><Btn small disabled={k.marking === "locked" || x.locked} tone={now === "done" ? "green" : "plain"} label={now === "done" ? "✓ Finished" : "Finished"} onPress={() => set("done")} /></View></View>;
            }) : null}
            {teaching && !k.students.length ? <Txt soft>Nobody has signed up yet.</Txt> : null}
          </Card>
        ))}</Grid> : <Card><Empty icon="star">No classes yet.</Empty></Card>}</Loaded>
      </Screen>
  );
}
