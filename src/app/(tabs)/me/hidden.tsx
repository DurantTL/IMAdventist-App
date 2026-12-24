import { useDo, useRead } from "@/data/app";
import { StepIn } from "@/features/step-in";
import { Avatar, Btn, Card, Empty, Loaded, Row } from "@/ui/kit";
import { Screen } from "@/ui/shell";

export default function Hidden() {
  const list = useRead("events", "blocks", {});
  const block = useDo("events", "block", { done: "You’ll see them again." });
  return <StepIn why="Sign in to see this."><Screen title="People I’ve hidden" detail="You don’t see what they write. They are not told."><Loaded from={list}>{({ people }) => <Card>{people.length ? people.map((p, i) => <Row key={p.id} first={i === 0} lead={<Avatar name={p.name} />} title={p.name} end={<Btn small label="Show again" onPress={() => block.run({ personId: p.id, on: false })} />} />) : <Empty icon="shield">Nobody is hidden.</Empty>}</Card>}</Loaded></Screen></StepIn>;
}
