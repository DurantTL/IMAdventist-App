import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { usePerson } from "@/data/person";
import { Care, useCampers } from "@/features/camp-parts";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Avatar, Btn, Card, Chips, Empty, Grid, Loaded, Pill, Search, Txt, s } from "@/ui/kit";
import { Screen } from "@/ui/shell";

export default function CampersPage() { return <StepIn why="Sign in with your camp staff account."><StepUp system="camp" why="Camper lists need a second step."><Inside /></StepUp></StepIn>; }
function Inside() {
  const router = useRouter();
  const { campers, ...list } = useCampers();
  const { campRole, healthOff } = usePerson();
  const forms = !healthOff && (campRole === "nurse" || campRole === "director");
  const notes = campRole === "nurse" || campRole === "director" || campRole === "counselor";
  const [q, setQ] = useState(""), [cabin, setCabin] = useState("all");
  const cabins = [...new Set(campers?.map((k) => k.cabin))].sort();
  return (
    <Screen title="Campers" detail="You see what your camp job needs." end={<View style={{ gap: 7 }}><Btn small icon="alert" label="Incident" onPress={() => router.push("/campers/incident")} />{notes ? <Btn small icon="doc" label="Behavior note" onPress={() => router.push("/campers/note")} /> : null}</View>}>
      <Search label="Name or cabin" value={q} onChange={setQ} />
      <Chips label="Cabin" value={cabin} onChange={setCabin} options={[["all", "All"], ...cabins.map((n) => [n, n] as const)]} />
      <Loaded from={{ ...list, data: campers }}>{(all) => {
        const hit = all.filter((k) => (cabin === "all" || k.cabin === cabin) && `${k.name} ${k.cabin}`.toLowerCase().includes(q.trim().toLowerCase()));
        return hit.length ? <Grid min={300}>{hit.map((k) => <Card key={k.id}><View style={s.line}><Avatar name={k.name} size={56} /><View style={s.flex}><Txt kind="h3">{k.name}</Txt><Txt kind="small" soft>Age {k.age} · {k.cabin}</Txt></View><Pill tone={k.status === "here" ? "ok" : undefined}>{k.status === "here" ? "Here" : k.status === "home" ? "Home" : "Coming"}</Pill></View><Care care={k.care} />{forms ? <Btn small tone="link" icon="med" label="Whole health form" onPress={() => router.push(`/care/${k.id}`)} /> : null}</Card>)}</Grid> : <Card><Empty icon="find">No campers match.</Empty></Card>;
      }}</Loaded>
    </Screen>
  );
}
