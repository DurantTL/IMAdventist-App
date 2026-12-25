import { useRouter, type Href } from "expo-router";
import { useDo, useRead } from "@/data/app";
import { linkOpen } from "@/data/areas";
import { useSession } from "@/data/session";
import { Btn, Card, Empty, Loaded, Pill, Row } from "@/ui/kit";
import { PopUp } from "@/ui/pop-up";
import { Screen } from "@/ui/shell";
import { ago } from "@/ui/when";

export default function Notices() { return <PopUp><Page /></PopUp>; }

function Page() {
  const router = useRouter();
  const session = useSession();
  const list = useRead("events", "notices", {});
  const read = useDo("events", "readNotices");
  const some = list.data?.notices.some((n) => !n.read);
  if (session === null) return <Screen back title="Alerts"><Card><Empty icon="bell" action={<Btn tone="gold" label="Sign in" onPress={() => router.push("/sign-in")} />}>Sign in to see your alerts.</Empty></Card></Screen>;
  return (
    <Screen back title="Alerts" end={some ? <Btn small label="Mark all read" busy={read.busy} onPress={() => read.run({})} /> : null}>
      <Loaded from={list}>{({ notices }) => <Card>{notices.length ? notices.map((n, i) => <Row key={n.id} first={i === 0} icon="bell" title={n.text} detail={ago(n.at)} end={n.read ? undefined : <Pill tone="warn">New</Pill>} onPress={linkOpen(n.link) ? () => { router.dismissTo("/"); router.navigate(n.link as Href); } : undefined} />) : <Empty icon="bell">Nothing new. Alerts show up here.</Empty>}</Card>}</Loaded>
    </Screen>
  );
}
