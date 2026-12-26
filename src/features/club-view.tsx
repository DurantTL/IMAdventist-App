import { useEffect, useState, type ReactNode } from "react";
import { View } from "react-native";
import { dropClubs, useDo, useRead } from "@/data/app";
import { Btn, Card, IconDot, Loaded, Txt } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { clock } from "@/ui/when";

/**
 * A youth admin sees clubs only for two hours at a time, after starting a view that the system records.
 * The system decides who needs one, and checks it again on every request.
 */
export function useClubView(enabled = true) {
  const view = useRead("events", "clubView", {}, { enabled });
  const until = view.data?.until ?? null;
  const [over, setOver] = useState<string | null>(null);
  useEffect(() => {
    if (!until) return;
    const t = setTimeout(() => { setOver(until); dropClubs(); }, Math.max(0, Date.parse(until) - Date.now()));
    return () => clearTimeout(t);
  }, [until]);
  return { view, until, open: !!view.data && (!view.data.needed || (!!until && until !== over)) };
}

export function ClubView({ children }: { children: ReactNode }) {
  const { view, open } = useClubView();
  const start = useDo("events", "startClubView", { done: "Your club view has started." });
  if (open) return children;
  return (
    <Screen title="Clubs">
      <Loaded from={view}>{() => (
        <Card style={{ alignItems: "center", paddingVertical: 28, maxWidth: 560, width: "100%", alignSelf: "center" }}>
          <IconDot name="club" size={72} />
          <Txt kind="h2" center>Look at the clubs</Txt>
          <Txt center>You can look at every club for two hours. You can’t change anything. IMAdventist keeps a record of when you start and stop.</Txt>
          <Btn wide label="Start two-hour view" tone="gold" onPress={() => start.run({})} busy={start.busy} />
        </Card>
      )}</Loaded>
    </Screen>
  );
}

/** Says when the view ends, with a way to end it now. Nothing shows for people who don't need one. */
export function ClubViewBar() {
  const { until } = useClubView();
  const again = useDo("events", "startClubView", { done: "You have a new two hours." });
  const stop = useDo("events", "stopClubView", { done: "Your club view has ended." });
  if (!until) return null;
  return (
    <Card tone="gold">
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        {/* The buttons drop under the words when there is no room beside them. */}
        <Txt style={{ flexGrow: 1, flexShrink: 1, flexBasis: 210 }}>{`View only until ${clock(until)}`}</Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", flexShrink: 1, gap: 10 }}>
          <Btn small label="Start again" hint="Ends this view and gives a new two hours" busy={again.busy} onPress={() => again.run({})} />
          <Btn small label="Stop viewing" busy={stop.busy} onPress={async () => { if (await stop.run({})) dropClubs(); }} />
        </View>
      </View>
    </Card>
  );
}
