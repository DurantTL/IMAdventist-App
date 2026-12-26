import type { ReactNode } from "react";
import { useRead } from "@/data/app";
import { campCan, type CampPage } from "@/data/person";
import { StepIn } from "@/features/step-in";
import { StepUp } from "@/features/step-up";
import { Card, Empty, Loaded } from "@/ui/kit";
import { Screen } from "@/ui/shell";

/** A page for some camp jobs. `campCan` says which, for the menus and buttons as well as for a page opened by its address. */
export function CampJob({ page, why = "Camper lists need a second step.", children }: { page: CampPage; why?: string; children: ReactNode }) {
  return <StepIn why="Sign in with your camp staff account."><ForJob page={page}><StepUp system="camp" why={why}>{children}</StepUp></ForJob></StepIn>;
}

export function ForJob({ page, families, children }: { page: CampPage; families?: boolean; children: ReactNode }) {
  const me = useRead("camp", "me", {});
  if (me.data && (campCan(page, me.data) || (families && me.data.family))) return <>{children}</>;
  return <Screen><Loaded from={me}>{() => <Card><Empty icon="key">This page isn’t part of your camp job.</Empty></Card>}</Loaded></Screen>;
}
