import { useLocalSearchParams } from "expo-router";
import { CheckPanel } from "@/features/check-panel";
import { CampJob } from "@/features/camp-job";
import { useGoBack } from "@/ui/go-back";
import { Screen } from "@/ui/shell";

export default function OneCamper() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goBack = useGoBack();
  return <CampJob page="arrive"><Screen><CheckPanel key={id} camperId={id} onDone={goBack} /></Screen></CampJob>;
}
