import { View } from "react-native";
import { useDo, useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Avatar, Btn, Card, Cols, Empty, Loaded, Pill, Txt, s } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useWebPage } from "@/ui/web-page";
import { ago } from "@/ui/when";

const words: Record<string, string> = { CONDUCT: "Unkind", HARASSMENT: "Harassment", PRIVACY: "Private details", SPAM: "Spam", OTHER: "Something else" };
export default function Review() { return <StepIn why="Sign in with your conference account."><StepUp why="Office tools need a second step."><Inside /></StepUp></StepIn>; }

function Inside() {
  const web = useWebPage();
  const list = useRead("events", "review", {});
  const close = useDo("events", "closeReport", { done: "Closed." }), decline = useDo("events", "declineRequest", { done: "Declined." });
  return (
      <Screen title="Waiting for review" detail="You see a message only when someone has reported it.">
        <Loaded from={list}>{({ reports, requests }) => <Cols even>
          <View style={{ gap: 14 }}><Txt kind="h2">Reports</Txt>{reports.length ? reports.map((r) => <Card key={r.id}><View style={s.line}><Avatar name={r.author} /><View style={s.flex}><Txt bold>{r.author}</Txt><Txt kind="small" soft>{r.where} · {ago(r.at)}</Txt></View><Pill tone="bad">{words[r.reason] ?? "Report"}</Pill></View><Txt>{r.body}</Txt>{r.deletedByAuthor ? <Txt kind="small" soft>The person who wrote it has deleted it. It is kept until you close this.</Txt> : null}<View style={{ flexDirection: "row", gap: 9 }}><Btn small tone="red" label="Take it down" busy={close.busy} onPress={() => close.run({ reportId: r.id, decision: "remove" })} /><Btn small label="It’s fine" onPress={() => close.run({ reportId: r.id, decision: "keep" })} /></View></Card>) : <Card><Empty>No reports.</Empty></Card>}</View>
          <View style={{ gap: 14 }}><Txt kind="h2">Asking to join</Txt>{requests.length ? requests.map((r) => <Card key={r.id}><View style={s.line}><Avatar name={r.name} /><View style={s.flex}><Txt bold>{r.name}</Txt><Txt kind="small" soft>{r.role} · {r.group}</Txt></View></View><View style={{ flexDirection: "row", gap: 9 }}><Btn small tone="gold" icon="web" label="Approve on the website" onPress={() => web("requests")} /><Btn small label="Decline" busy={decline.busy} onPress={() => decline.run({ requestId: r.id })} /></View></Card>) : <Card><Empty>Nobody is waiting.</Empty></Card>}</View>
        </Cols>}</Loaded>
      </Screen>
  );
}
