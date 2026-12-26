import { View } from "react-native";
import { useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { Avatar, Card, Empty, Grid, Loaded, Pill, Ring, Row, Txt, Wrap, s } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useWebPage } from "@/ui/web-page";
import { usePerson } from "@/data/person";

export default function Family() {
  const web = useWebPage();
  const teen = usePerson().roles.includes("teen");
  const family = useRead("events", "family", {});
  return (
    <StepIn why="Your family’s club progress and permission slips are here.">
      <Screen title={teen ? "My progress" : "My family"} detail={teen ? "Your class, honors and what is next." : "Progress, permission slips and what is next."}>
        <Loaded from={family}>{({ children }) => children.length ? <Grid min={330}>{children.map((k) => (
          <Card key={k.id}>
            <View style={s.line}><Avatar name={k.name} size={66} /><View style={s.flex}><Txt kind="h2">{k.name}</Txt><Txt kind="small" soft>{k.clubName} · {k.level}</Txt></View><Ring value={k.requirementsDone} of={k.requirements} size={74} /></View>
            {k.slips.length ? <View><Txt kind="small" soft>Slips open on the website, where you read and sign them.</Txt>{k.slips.map((x, i) => <Row key={x.id} first={i === 0} icon="doc" title={x.title} detail={x.signedAt ? `Signed by ${x.signedBy}` : x.due} end={<Pill tone={x.signedAt ? "ok" : "warn"}>{x.signedAt ? "Signed" : "Sign"}</Pill>} onPress={() => { void web(`slip:${x.id}`); }} />)}</View> : null}
            <Txt kind="h3">Honors</Txt>
            {k.honors.length ? <Wrap>{k.honors.map((h) => <Pill key={h} tone="ok">{h}</Pill>)}</Wrap> : <Txt soft>None yet.</Txt>}
            <Txt kind="h3">What’s next</Txt>
            <View>{k.next.map((x, i) => <Row key={x.id} first={i === 0} icon="events" title={x.title} detail={x.when} />)}</View>
          </Card>
        ))}</Grid> : <Card><Empty icon="family">When a club links your child to your account, they show up here.</Empty></Card>}</Loaded>
      </Screen>
    </StepIn>
  );
}
