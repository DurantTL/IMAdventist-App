import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { newRid, say, useDo, useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { Btn, Card, Chips, Cols, Field, Loaded, Txt } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { ageOn, birthDay, plainDay } from "@/ui/when";

export default function CampSignUp() {
  const from = useLocalSearchParams<{ child?: string; week?: string }>();
  const router = useRouter();
  const nav = useNavigation();
  const info = useRead("camp", "info", {}), kids = useRead("camp", "children", {});
  const send = useDo("camp", "signUp");
  const free = kids.data?.children.filter((k) => !k.week) ?? [];
  const [child, setChild] = useState<string | null>(from.child ?? null);
  const who = child ?? free[0]?.id ?? "new";
  const known = free.find((k) => k.id === who);
  const [first, setFirst] = useState(""), [last, setLast] = useState(""), [typed, setTyped] = useState("");
  const [week, setWeek] = useState(from.week ?? ""), [village, setVillage] = useState<"" | "female" | "male">(""), [rid] = useState(newRid);
  const born = birthDay(typed);
  const full = (w: { seatsLeft: { female: number; male: number } }) => (village ? !w.seatsLeft[village] : !w.seatsLeft.female && !w.seatsLeft.male);
  // The age that counts is the one on the first day of each week.
  const fits = (w: { startsOn: string; minAge: number; maxAge: number }) => { const age = ageOn(born, w.startsOn); return age >= w.minAge && age <= w.maxAge; };
  // In a household week a grown-up goes first. The note goes once one has, or when this is one.
  const picked = info.data?.weeks.find((w) => w.id === week);
  const needsGrownUp = !!picked?.household && !(born && ageOn(born, picked.startsOn) >= 18) && !kids.data?.children.some((k) => k.grownUp && k.week?.id === picked.id);
  const go = async () => {
    const why = !known && (!first.trim() || !last.trim()) ? "Add their first and last name." : !born ? "Add their birth date, such as 6/30/2015." : !village ? "Choose a village. It decides which cabins they can be in." : !week ? "Pick a week." : null;
    if (why || !village) { say(why ?? "", true); return; }
    try {
      const made = await send.ask({ childId: known?.id ?? null, first, last, birthDate: born, village, weekId: week, rid });
      say(made?.waitlisted ? "That week is full, so they are on the waitlist." : "Signed up. Next, finish the forms.");
      if (!nav.isFocused()) return;
      router.dismissTo("/camp"); if (made && !made.waitlisted) router.push(`/camp/child/${made.childId}`);
    } catch { /* The reason is on screen. */ }
  };
  return (
    <StepIn why="Sign in to sign a child up for camp.">
      <Screen title="Sign up for camp">
        <Loaded from={info}>{({ weeks }) => <Cols even>
          <Card title="Who is going?">
            <Chips label="Person" value={who} onChange={(id) => { if (id === who) return; setChild(id); setTyped(""); setVillage(""); }} options={[...free.map((k) => [k.id, k.first] as const), ["new", "Another person"]]} />
            {known ? null : <><Field label="First name" value={first} onChangeText={setFirst} maxLength={40} autoCapitalize="words" /><Field label="Last name" value={last} onChangeText={setLast} maxLength={40} autoCapitalize="words" /></>}
            <Field label="Birth date" hint="Month, day and year, such as 6/30/2015" value={typed} onChangeText={setTyped} keyboardType="numbers-and-punctuation" autoComplete="off" maxLength={10} error={typed.trim().length > 7 && !born ? "That is not a date. Try 6/30/2015." : null} />
            <Txt kind="label">Village</Txt><Chips label="Village" value={village} onChange={setVillage} options={[["female", "Female"], ["male", "Male"]]} />
          </Card>
          <View style={{ gap: 16 }}>
            <Card title="Which week?"><Chips label="Week" value={week} onChange={setWeek} options={weeks.filter((w) => w.open && w.how === "app" && (!born || fits(w))).map((w) => [w.id, `${w.name}, ${plainDay(w.startsOn)}${full(w) ? " (waitlist)" : ""}`] as const)} />{born && !weeks.some((w) => w.open && w.how === "app" && fits(w)) ? <Txt soft>No open week fits their age.</Txt> : null}{needsGrownUp ? <Txt soft>Sign up a grown-up for this week first. Then add the children.</Txt> : null}</Card>
            <Btn wide tone="gold" label="Sign up" busy={send.busy} onPress={go} /><Txt kind="small" soft>Payment, rides, shirts and family rooms are on the camp website. Forms and activities come next.</Txt>
          </View>
        </Cols>}</Loaded>
      </Screen>
    </StepIn>
  );
}
