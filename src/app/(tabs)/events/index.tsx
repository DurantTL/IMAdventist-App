import { useRouter } from "expo-router";
import { useDeferredValue, useState } from "react";
import { useRead } from "@/data/app";
import { useSession } from "@/data/session";
import { Btn, Card, Chips, Empty, Grid, Loaded, Poster, Search } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { shortDay, until } from "@/ui/when";

export default function Events() {
  const router = useRouter();
  const session = useSession();
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"all" | "mine">("all");
  const words = useDeferredValue(q.trim().toLowerCase());
  const list = useRead("events", "events", {});
  return (
    <Screen title="Events" detail="Register, plan your weekend and keep your passes." end={session ? <Btn small icon="pass" label="Passes" onPress={() => router.navigate("/events/passes")} /> : null}>
      <Search label="Search events" value={q} onChange={setQ} />
      {session ? <Chips label="Which events" value={show} onChange={setShow} options={[["all", "All"], ["mine", "I’m going"]]} /> : null}
      <Loaded from={list}>{({ events }) => {
        const found = events.filter((e) => (show === "all" || e.myRegistrationId) && `${e.name} ${e.place} ${e.summary}`.toLowerCase().includes(words));
        return found.length ? <Grid min={290}>{found.map((e) => <Poster key={e.id} image={e.image} title={e.name} detail={`${e.place} · ${shortDay(e.startsAt)} · ${e.priceText}`} tag={until(e.startsAt)} mark={e.myRegistrationId ? "✓ Going" : undefined} height={236} onPress={() => router.push(`/events/${e.id}`)} />)}</Grid>
          : <Card><Empty icon="events">{words ? "No events match." : "You haven’t registered for an event yet."}</Empty></Card>;
      }}</Loaded>
    </Screen>
  );
}
