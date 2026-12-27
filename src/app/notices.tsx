import { useRouter, type Href } from "expo-router";
import { linkOpen } from "@/data/areas";
import { useNotices } from "@/data/notices";
import { useSession } from "@/data/session";
import { Btn, Card, Empty, Loaded, Pill, Row } from "@/ui/kit";
import { PopUp } from "@/ui/pop-up";
import { Screen } from "@/ui/shell";
import { ago } from "@/ui/when";

export default function Notices() { return <PopUp><Page /></PopUp>; }

function Page() {
  const router = useRouter();
  const session = useSession();
  const { list, unread, markRead, opened, busy } = useNotices();
  if (session === null) return <Screen back title="Alerts"><Card><Empty icon="bell" action={<Btn tone="gold" label="Sign in" onPress={() => router.push("/sign-in")} />}>Sign in to see your alerts.</Empty></Card></Screen>;
  return (
    <Screen back title="Alerts" end={unread ? <Btn small label="Mark all read" busy={busy} onPress={markRead} /> : null}>
      <Loaded from={list}>{(notices) => <Card>{notices.length ? notices.map((n, i) => <Row key={`${n.system}-${n.id}`} first={i === 0} icon="bell" title={n.text} detail={ago(n.at)} status={n.read ? undefined : "New"} end={n.read ? undefined : <Pill tone="warn">New</Pill>} onPress={linkOpen(n.link) ? () => { opened(n); router.dismissTo("/"); router.navigate(n.link as Href); } : undefined} />) : <Empty icon="bell">Nothing new. Alerts show up here.</Empty>}</Card>}</Loaded>
    </Screen>
  );
}
