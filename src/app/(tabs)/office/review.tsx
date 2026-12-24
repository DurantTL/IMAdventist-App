import { View } from "react-native";
import { useDo, useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { Avatar, Btn, Card, Cols, Empty, Loaded, Pill, Txt, s } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { ago } from "@/ui/when";

const words: Record<string, string> = { CONDUCT: "Unkind", HARASSMENT: "Harassment", PRIVACY: "Private details", SPAM: "Spam", OTHER: "Something else" };
export default function Review() {
  const list = useRead("events", "review", {});
  const close = useDo("events", "closeReport", { done: "Closed." }), answer = useDo("events", "answerRequest", { done: "Answered." });
  return (
    <StepIn why="Sign in with your conference account.">
      <Screen title="Waiting for review" detail="You see a message only when someone has reported it.">
        <Loaded from={list}>{({ reports, requests }) => <Cols even>
          <View style={{ gap: 14 }}><Txt kind="h2">Reports</Txt>{reports.length ? reports.map((r) => <Card key={r.id}><View style={s.line}><Avatar name={r.author} /><View style={s.flex}><Txt bold>{r.author}</Txt><Txt kind="small" soft>{r.where} · {ago(r.at)}</Txt></View><Pill tone="bad">{words[r.reason] ?? "Report"}</Pill></View><Txt>{r.body}</Txt>{r.deletedByAuthor ? <Txt kind="small" soft>The person who wrote it has deleted it. It is kept until you close this.</Txt> : null}<View style={{ flexDirection: "row", gap: 9 }}><Btn small tone="red" label="Take it down" busy={close.busy} onPress={() => close.run({ reportId: r.id, decision: "remove" })} /><Btn small label="It’s fine" onPress={() => close.run({ reportId: r.id, decision: "keep" })} /></View></Card>) : <Card><Empty>No reports.</Empty></Card>}</View>
          <View style={{ gap: 14 }}><Txt kind="h2">Asking to join</Txt>{requests.length ? requests.map((r) => <Card key={r.id}><View style={s.line}><Avatar name={r.name} /><View style={s.flex}><Txt bold>{r.name}</Txt><Txt kind="small" soft>{r.role} · {r.group}</Txt></View></View><Pill tone={r.screening === "current" ? "ok" : "bad"}>{r.screening === "current" ? "Screening is current" : "Screening is not current"}</Pill><View style={{ flexDirection: "row", gap: 9 }}><Btn small tone="gold" label="Approve" disabled={r.screening !== "current"} busy={answer.busy} onPress={() => answer.run({ requestId: r.id, approve: true })} /><Btn small label="Decline" onPress={() => answer.run({ requestId: r.id, approve: false })} /></View></Card>) : <Card><Empty>Nobody is waiting.</Empty></Card>}</View>
        </Cols>}</Loaded>
      </Screen>
    </StepIn>
  );
}
