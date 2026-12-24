import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import { Chat } from "@/features/chat";
import { StepIn } from "@/features/step-in";
import { Screen } from "@/ui/shell";
import { useLayout } from "@/ui/theme";

export default function GroupPage() {
  const { group } = useLocalSearchParams<{ group: string }>();
  const router = useRouter();
  const { gutter } = useLayout();
  return <StepIn why="Sign in to read your groups."><Screen plain><View style={{ flex: 1, marginHorizontal: -gutter }}><Chat groupId={group} onLeft={() => router.back()} /></View></Screen></StepIn>;
}
