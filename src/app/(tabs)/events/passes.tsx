import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { Btn, Card, Chips, Cols, Empty, Loaded, Pill, Row, Txt } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { Qr } from "@/ui/sign";
import { useWebPage } from "@/ui/web-page";
import { money, range } from "@/ui/when";

export default function Passes() {
  const { event } = useLocalSearchParams<{ event?: string }>();
  const list = useRead("events", "registrations", {});
  const web = useWebPage();
  const [pick, setPick] = useState("");
  return (
    <StepIn why="Your passes and sign-ups are kept here.">
      <Screen title="My passes" detail="They open without a signal once you’ve seen them here.">
        <Loaded from={list}>{({ registrations }) => {
          const mine = registrations.filter((r) => r.status !== "cancelled" && (!event || r.eventId === event));
          if (!mine.length) return <Card><Empty icon="pass">No passes yet. Register for an event and they show up here.</Empty></Card>;
          return mine.map((r) => {
            const p = r.people.find((x) => x.id === pick) ?? r.people[0]!; const owed = r.totalCents === null || r.paidCents === null ? null : r.totalCents - r.paidCents;
            return <Cols key={r.id}>
              <Card style={{ alignItems: "center", gap: 14 }}><Txt kind="h2" center>{r.eventName}</Txt>{p.pass ? <Qr value={p.pass} /> : null}<Txt kind="h3" center>{p.name}</Txt>{p.checkedInAt ? <Pill tone="ok">Checked in</Pill> : <Txt soft center>{p.pass ? "Show this at the welcome table." : r.status === "waitlisted" ? "You’re on the waitlist. A pass shows here if a place opens." : r.status === "other" ? "See the website for where this sign-up stands." : "The pass shows here when it is ready."}</Txt>}{r.people.length > 1 ? <Chips label="Whose pass" value={p.id} onChange={setPick} options={r.people.map((x) => [x.id, x.name] as const)} /> : null}</Card>
              <Card title={r.label}><View><Row first icon="events" title={range(r.startsAt, r.endsAt)} detail={r.place} /><Row icon="home" title={r.lodging} /><Row icon="doc" title={r.id} detail="Registration number" />{owed === null ? r.payText ? <Row icon="cash" title={r.payText} /> : null : <Row icon="cash" title={r.payText || (owed > 0 ? `${money(owed)} to pay` : "Paid")} detail={`${money(r.totalCents!)} total`} />}</View>{owed && owed > 0 ? <Btn tone="gold" icon="web" label="Pay on the website" onPress={() => web(`pay:${r.id}`)} /> : null}</Card>
            </Cols>;
          });
        }}</Loaded>
      </Screen>
    </StepIn>
  );
}
