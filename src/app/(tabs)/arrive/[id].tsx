import { useLocalSearchParams } from "expo-router";
import { CheckPanel } from "@/features/check-panel";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { useGoBack } from "@/ui/go-back";
import { Screen } from "@/ui/shell";

export default function OneCamper() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goBack = useGoBack();
  return <StepIn why="Sign in with your camp staff account."><StepUp system="camp" why="Camper lists need a second step."><Screen><CheckPanel key={id} camperId={id} onDone={goBack} /></Screen></StepUp></StepIn>;
}
