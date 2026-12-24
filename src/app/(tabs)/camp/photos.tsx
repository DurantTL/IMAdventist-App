import { Image } from "expo-image";
import { useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { Card, Empty, Grid, Loaded, Txt, picture } from "@/ui/kit";
import { Screen } from "@/ui/shell";

export default function Photos() {
  const list = useRead("camp", "photos", {}, { every: 120_000 });
  return (
    <StepIn why="Sign in to see your family’s photos.">
      <Screen title="Photos from camp" detail="Only your family sees these. A picture shows when every family in it has said yes.">
        <Loaded from={list}>{({ photos }) => photos.length ? <Grid min={280}>{photos.map((p) => <Card key={p.id} style={{ padding: 0, overflow: "hidden", gap: 0 }}><Image source={picture(p.image)} style={{ width: "100%", aspectRatio: 1.4 }} contentFit="cover" accessibilityLabel={p.title} /><Txt kind="h3" style={{ paddingHorizontal: 16, paddingTop: 12 }}>{p.title}</Txt><Txt kind="small" soft style={{ paddingHorizontal: 16, paddingBottom: 14 }}>{p.children.join(" and ")}</Txt></Card>)}</Grid> : <Card><Empty icon="photo">No photos yet. Check that your photo choice is Yes.</Empty></Card>}</Loaded>
      </Screen>
    </StepIn>
  );
}
