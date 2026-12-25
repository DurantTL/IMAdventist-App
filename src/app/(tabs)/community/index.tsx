import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useRead } from "@/data/app";
import { usePerson } from "@/data/person";
import { Chat } from "@/features/chat";
import { Feed } from "@/features/feed";
import { Groups } from "@/features/groups";
import { StepIn } from "@/features/step-in";
import { Card, Chips, Empty, Txt } from "@/ui/kit";
import { Screen } from "@/ui/shell";
import { useLayout } from "@/ui/theme";

export default function Community() {
  const { show } = useLocalSearchParams<{ show?: string }>();
  const router = useRouter();
  const { split } = useLayout();
  const { roles, campRole, visitor } = usePerson();
  const teen = roles.includes("teen");
  const feed = useRead("events", "feed", {}, { enabled: !visitor && !teen && !campRole });
  const [picked, setPicked] = useState<"feed" | "chats" | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  // Teens, camp staff and anyone not yet in an event community start with chats, where their messages are.
  const part = teen ? "chats" : picked ?? (show === "chats" || campRole || feed.data?.spaces.length === 0 ? "chats" : "feed");
  const chips = teen ? null : <Chips label="Community" value={part} onChange={setPicked} options={[["feed", "Feed"], ["chats", "Chats"]]} />;
  const top = <View style={{ gap: 12 }}><Txt kind="h1">Community</Txt>{chips}</View>;
  if (part === "chats" && split) return (
    <StepIn why="Your event communities and groups are here.">
      <Screen plain>
        <View style={{ flex: 1, flexDirection: "row", gap: 18, paddingVertical: 16 }}>
          <View style={{ width: 340, gap: 14 }}>{top}<Groups scroll current={open} onOpen={setOpen} /></View>
          <Card style={{ flex: 1, padding: 0, overflow: "hidden" }}>{open ? <Chat key={open} groupId={open} onLeft={() => setOpen(null)} /> : <View style={{ flex: 1, justifyContent: "center" }}><Empty icon="chat">Choose a group to read it here.</Empty></View>}</Card>
        </View>
      </Screen>
    </StepIn>
  );
  return <StepIn why="Your event communities and groups are here."><Screen>{top}{part === "feed" ? <Feed /> : <Groups current={null} onOpen={(id) => router.push(`/community/${id}`)} />}</Screen></StepIn>;
}
