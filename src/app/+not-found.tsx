import { useRouter } from "expo-router";
import { Btn, Card, Empty } from "@/ui/kit";
import { Screen } from "@/ui/shell";

export default function NotFound() {
  const router = useRouter();
  return <Screen back><Card><Empty icon="find" action={<Btn tone="gold" label="Go home" onPress={() => router.replace("/")} />}>That page is not in the app.</Empty></Card></Screen>;
}
