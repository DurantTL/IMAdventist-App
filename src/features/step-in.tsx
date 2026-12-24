import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { useSession } from "@/data/session";
import { Btn, Card, Empty } from "@/ui/kit";
import { Screen } from "@/ui/shell";

/** For pages that belong to a signed-in person. */
export function StepIn({ children, why }: { children: ReactNode; why: string }) {
  const session = useSession();
  const router = useRouter();
  if (session) return <>{children}</>;
  return <Screen><Card><Empty icon="key" action={<Btn tone="gold" label="Sign in" onPress={() => router.push("/sign-in")} />}>{why}</Empty></Card></Screen>;
}
