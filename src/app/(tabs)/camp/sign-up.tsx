import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { newRid, say, useDo, useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { Btn, Card, Chips, Cols, Field, Loaded, Txt } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { plainDay } from "@/ui/when";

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
  const [first, setFirst] = useState(""), [last, setLast] = useState(""), [age, setAge] = useState("");
  const [week, setWeek] = useState(from.week ?? ""), [village, setVillage] = useState<"" | "female" | "male">(""), [rid] = useState(newRid);
  const years = Number(age || known?.age || 0);
  const go = async () => {
    const why = !known && (!first.trim() || !last.trim()) ? "Add your child’s first and last name." : !years ? "Add their age on the first day of camp." : !village ? "Choose a village. It decides which cabins they can be in." : !week ? "Pick a week." : null;
    if (why || !village) { say(why ?? "", true); return; }
    try {
      const made = await send.ask({ childId: known?.id ?? null, first, last, age: years, village, weekId: week, rid });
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
            <Chips label="Child" value={who} onChange={setChild} options={[...free.map((k) => [k.id, k.first] as const), ["new", "Another child"]]} />
            {known ? null : <><Field label="First name" value={first} onChangeText={setFirst} autoCapitalize="words" /><Field label="Last name" value={last} onChangeText={setLast} autoCapitalize="words" /></>}
            <Field label="Age on the first day of camp" value={age} onChangeText={setAge} placeholder={known ? String(known.age) : ""} keyboardType="number-pad" maxLength={2} />
            <Txt kind="label">Village</Txt><Chips label="Village" value={village} onChange={setVillage} options={[["female", "Female"], ["male", "Male"]]} />
          </Card>
          <View style={{ gap: 16 }}>
            <Card title="Which week?"><Chips label="Week" value={week} onChange={setWeek} options={weeks.filter((w) => w.open && (!years || (years >= w.minAge && years <= w.maxAge))).map((w) => [w.id, `${w.name}, ${plainDay(w.startsOn)}${w.seatsLeft ? "" : " (waitlist)"}`] as const)} />{years && !weeks.some((w) => w.open && years >= w.minAge && years <= w.maxAge) ? <Txt soft>No open week fits age {years}.</Txt> : null}</Card>
            <Btn wide tone="gold" label="Sign up" busy={send.busy} onPress={go} /><Txt kind="small" soft>Payment is on the camp website. Forms and activities come next.</Txt>
          </View>
        </Cols>}</Loaded>
      </Screen>
    </StepIn>
  );
}
