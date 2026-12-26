import { useState } from "react";
import { View } from "react-native";
import { useCampers } from "@/features/camp-parts";
import { Chips, Search, Txt } from "@/ui/kit";

const MOST = 12;
/** Choose one camper by name. A long list shows the first few until something is typed. */
export function PickCamper({ value, onChange, here }: { value: string; onChange: (id: string) => void; here?: boolean }) {
  const { campers } = useCampers();
  const [q, setQ] = useState("");
  const all = (campers ?? []).filter((k) => !here || k.status === "here");
  const hit = all.filter((k) => k.id === value || `${k.name} ${k.cabin}`.toLowerCase().includes(q.trim().toLowerCase()));
  const shown = [...hit.filter((k) => k.id === value), ...hit.filter((k) => k.id !== value)].slice(0, MOST);
  return (
    <View style={{ gap: 10 }}>
      {all.length > MOST ? <Search label="Find a camper" value={q} onChange={setQ} /> : null}
      <Chips label="Camper" value={value} onChange={onChange} options={shown.map((k) => [k.id, k.name] as const)} />
      {campers && !shown.length ? <Txt soft>{here && !all.length ? "Nobody is checked in yet." : "No campers match."}</Txt> : null}
      {hit.length > MOST ? <Txt kind="small" soft>Type a name to see more.</Txt> : null}
    </View>
  );
}
