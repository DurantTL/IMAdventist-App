import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import type { Camper } from "@/contract/camp";
import { useRead, useWaiting } from "@/data/app";
import { useMayShow } from "@/data/session";
import { usePerson } from "@/data/person";
import { Avatar, Btn, Card, Loaded, Row, Txt, Wrap, s } from "@/ui/kit";
import { useLook } from "@/ui/theme";
import { count } from "@/ui/when";

/** Counts work that is waiting on this device as done, so a camper is not checked in or a medicine counted twice. */
export function useCampers() {
  const list = useRead("camp", "campers", {}, { every: 20_000 });
  const ins = useWaiting("checkIn").filter((w) => !w.refused).map((w) => w.input.camperId), outs = useWaiting("checkOut").filter((w) => !w.refused).map((w) => w.input.camperId);
  const counted = useWaiting("countMedicines"), added = useWaiting("addMedicine"), returned = useWaiting("returnMedicines");
  const medicines = (k: Camper) => {
    if (!k.medicines) return null;
    const count = counted.find((w) => w.input.camperId === k.id), brought = count ? Object.values(count.input.counts as Record<string, number>).filter((n) => n > 0).length : 0;
    const back = returned.filter((w) => w.input.camperId === k.id).reduce((n, w) => n + (w.input.medicineIds as string[]).length, 0);
    return { toCount: count ? 0 : k.medicines.toCount, toReturn: Math.max(0, k.medicines.toReturn + brought + added.filter((w) => w.input.camperId === k.id).length - back) };
  };
  const campers = list.data?.campers.map((k): Camper & { waiting: boolean } => ({ ...k, medicines: medicines(k), waiting: ins.includes(k.id) || outs.includes(k.id), status: outs.includes(k.id) ? "home" : k.status === "coming" && ins.includes(k.id) ? "here" : k.status }));
  return { ...list, campers };
}

/** When camp asks for the second step, names and faces wait for it. Until then, only the counts show. */
export function CampBoard() {
  const router = useRouter();
  const mayShow = useMayShow("camp");
  const today = useRead("camp", "today", {});
  if (mayShow) return <Board />;
  const n = today.data?.counts;
  return n ? <Card title={n.coming ? `${count(n.coming, "camper")} still to come` : "Everyone has arrived"} end={<Btn small label="Show campers" onPress={() => router.navigate("/campers")} />}><Txt soft>{n.here} here now{n.home ? ` · ${n.home} gone home` : ""}</Txt></Card> : null;
}

function Board() {
  const router = useRouter();
  const { c } = useLook();
  const { tabs } = usePerson();
  const { campers, ...list } = useCampers();
  const desk = tabs.main.some((t) => t.id === "arrive");
  return (
    <Loaded from={{ ...list, data: campers }}>{(all) => {
      const coming = all.filter((k) => k.status === "coming").length, here = all.filter((k) => k.status === "here").length;
      const cabins = [...new Set(all.map((k) => k.cabin))].sort();
      return (
        <Card title={coming ? `${count(coming, "camper")} still to come` : "Everyone has arrived"} end={desk ? <Btn small tone={coming ? "gold" : "plain"} label="Check in" onPress={() => router.navigate("/arrive")} /> : undefined}>
          <Txt kind="small" soft>{here} here now</Txt>
          {cabins.map((n) => <View key={n} style={{ gap: 9 }}><Txt kind="label">{n}</Txt><Wrap gap={14}>{all.filter((k) => k.cabin === n).map((k) => (
            <Pressable key={k.id} accessibilityRole="button" accessibilityLabel={`${k.name}, ${k.status === "here" ? "here" : k.status === "home" ? "gone home" : "not here yet"}`} onPress={() => router.navigate(desk ? `/arrive/${k.id}` : "/campers")} style={{ alignItems: "center", gap: 3, minWidth: 62 }}>
              <View><Avatar name={k.name} size={56} dim={k.status !== "here"} />{k.status === "here" ? <View style={{ position: "absolute", right: -3, bottom: -2, width: 23, height: 23, borderRadius: 12, borderWidth: 2, borderColor: c.card, backgroundColor: c.green, alignItems: "center", justifyContent: "center" }}><Txt color="#fff" bold style={{ fontSize: 12, lineHeight: 15 }}>✓</Txt></View> : null}</View>
              <Txt kind="small">{k.name.split(" ")[0]}</Txt>
            </Pressable>
          ))}</Wrap></View>)}
        </Card>
      );
    }}</Loaded>
  );
}

export function DayPlan() {
  const { c } = useLook();
  const today = useRead("camp", "today", {});
  const plan = today.data?.plan ?? [];
  if (!plan.length) return null;
  return <Card title="Today at camp">{plan.map((x) => <View key={x.id} accessible accessibilityLabel={`${x.time}, ${x.title}${x.now ? ", now" : ""}`} style={[s.line, { gap: 13, minHeight: 40 }, x.now && { backgroundColor: c.goldSoft, borderRadius: 14, marginHorizontal: -8, paddingHorizontal: 8 }]}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: x.now ? c.gold : c.edge }} /><Txt kind="label" color={c.dark ? c.greenText : c.green} style={{ width: 74 }}>{x.time}</Txt><Txt bold={x.now} style={s.flex}>{x.title}</Txt></View>)}</Card>;
}

export const Care = ({ care }: { care: Camper["care"] }) => {
  if (!care) return null;
  const rows = ([["Allergies", care.allergies, "alert"], ["Food needs", care.food, "doc"], ["Limits", care.limits, "shield"]] as const).filter(([, v]) => v);
  return rows.length ? <View>{rows.map(([t, v, icon], i) => <Row key={t} first={i === 0} icon={icon} title={v!} detail={t} />)}</View> : <Txt soft>No allergies, food needs or limits listed.</Txt>;
};
