import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import type { Camper } from "@/contract/camp";
import { CheckPanel } from "@/features/check-panel";
import { useCampers } from "@/features/camp-parts";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Avatar, Badge, Card, Chips, Cols, Empty, Loaded, Meter, Pill, Row, Search, Txt } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useLayout, useLook } from "@/ui/theme";
import { count } from "@/ui/when";

type K = Camper & { waiting: boolean };
export default function Arrive() { return <StepIn why="Sign in with your camp staff account."><StepUp system="camp" why="Camper lists need a second step."><Inside /></StepUp></StepIn>; }

function Inside() {
  const router = useRouter();
  const { content } = useLayout();
  const { c } = useLook();
  const side = content >= 860;
  const { campers, ...list } = useCampers();
  const [mode, setMode] = useState<"in" | "out">("in");
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const open = (id: string) => (side ? setPick(id) : router.push(`/arrive/${id}`));
  const lanes = (
    <Loaded from={{ ...list, data: campers }}>{(all) => {
      const hit = all.filter((k) => `${k.name} ${k.cabin}`.toLowerCase().includes(q.trim().toLowerCase()));
      const coming = hit.filter((k) => k.status === "coming"), here = hit.filter((k) => k.status === "here"), home = hit.filter((k) => k.status === "home");
      const lane = (title: string, note: string, some: K[], warn = false) => some.length ? (
        <Card key={title} title={title} end={<Badge n={some.length} />}><Txt kind="small" soft>{note}</Txt><View>{some.map((k, i) => <View key={k.id} style={pick === k.id && side ? { backgroundColor: c.greenSoft, borderRadius: 16, marginHorizontal: -9, paddingHorizontal: 9 } : undefined}><Row first={i === 0} lead={<Avatar name={k.name} size={50} />} title={k.name} detail={[k.cabin, mode === "in" && k.medicines?.toCount ? `${count(k.medicines.toCount, "medicine")} to count` : mode === "out" && k.status === "here" && k.medicines?.toReturn ? `${count(k.medicines.toReturn, "medicine")} to return` : "", warn ? `needs: ${k.missing.map((m) => m.title).join(", ").toLowerCase()}` : ""].filter(Boolean).join(" · ")} end={k.waiting ? <Pill tone="warn">Waiting</Pill> : k.status === "here" && mode === "in" ? <Pill tone="ok">{k.arrived ?? "Here"}</Pill> : undefined} onPress={() => open(k.id)} /></View>)}</View></Card>) : null;
      return (
        <View style={{ gap: 14 }}>
          <Meter value={all.filter((k) => (mode === "in" ? k.status !== "coming" : k.status === "home")).length} of={all.length} label={mode === "in" ? "arrived" : "gone home"} />
          <Chips label="Arriving or leaving" value={mode} onChange={(m) => { setMode(m); setPick(null); }} options={[["in", "Arriving"], ["out", "Going home"]]} />
          <Search label="Name or cabin" value={q} onChange={setQ} />
          {mode === "in" ? <>{side ? <>{lane("Fast lane", "Forms were finished at home.", coming.filter((k) => !k.missing.length))}{lane("Needs family", "Something is missing. Ask the parent to step to the table.", coming.filter((k) => k.missing.length), true)}</> : <Cols even>{lane("Fast lane", "Forms were finished at home.", coming.filter((k) => !k.missing.length))}{lane("Needs family", "Something is missing. Ask the parent to step to the table.", coming.filter((k) => k.missing.length), true)}</Cols>}{lane("Already here", "Tap a name to undo a mistake.", here)}</>
            : <>{lane("Ready to go home", "Return medicines and check photo ID.", here)}{lane("Gone home", "Signed out.", home)}</>}
          {!hit.length ? <Card><Empty icon="find">No campers match.</Empty></Card> : null}
        </View>
      );
    }}</Loaded>
  );
  if (!side) return <Screen title="Arrive and leave">{lanes}</Screen>;
  return (
    <Screen plain>
      <View style={{ flex: 1, flexDirection: "row", gap: 18 }}>
        <ScrollView style={{ width: 380, flexGrow: 0 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingVertical: 18 }}><Txt kind="h1">Arrive and leave</Txt>{lanes}</ScrollView>
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingVertical: 18 }}>{pick ? <CheckPanel key={`${pick}-${mode}`} camperId={pick} onDone={() => setPick(null)} /> : <Card><Empty icon="check">Choose a camper to start.</Empty></Card>}</ScrollView>
      </View>
    </Screen>
  );
}
