import { useState } from "react";
import { reportReasons } from "@/contract/events";
import { useDo } from "@/data/app";
import { Btn, Check, Chips, Field, Txt } from "@/ui/kit";
import { Sheet } from "@/ui/shell";

export type Reported = { author: { name: string } } & ({ kind: "post"; id: string; eventId: string } | { kind: "message"; id: string; groupId: string });
const words = { CONDUCT: "Unkind", HARASSMENT: "Harassment", PRIVACY: "Shares private details", SPAM: "Spam", OTHER: "Something else" } as const;

export function ReportSheet({ what, onClose }: { what: Reported | null; onClose: () => void }) {
  const [reason, setReason] = useState<(typeof reportReasons)[number]>("CONDUCT");
  const [detail, setDetail] = useState("");
  const [hide, setHide] = useState(false);
  const post = useDo("events", "reportPost"), message = useDo("events", "reportMessage", { done: null }), block = useDo("events", "block");
  if (!what) return null;
  const send = async () => {
    const ok = what.kind === "post" ? await post.run({ eventId: what.eventId, postId: what.id, reason, detail }) : await message.run({ groupId: what.groupId, messageId: what.id, reason, detail });
    if (ok && hide) await block.run({ from: what.kind === "post" ? { kind: "post", eventId: what.eventId, postId: what.id } : { kind: "message", groupId: what.groupId, messageId: what.id } });
    if (ok) { setDetail(""); setHide(false); onClose(); }
  };
  return (
    <Sheet open title="Report this" onClose={onClose}>
      <Txt soft>The conference reviews every report. {what.author.name} is not told who sent it.</Txt>
      <Chips label="What is wrong" value={reason} onChange={setReason} options={reportReasons.map((r) => [r, words[r]] as const)} />
      <Field label="Anything to add?" area value={detail} onChangeText={setDetail} maxLength={500} />
      <Check on={hide} onChange={setHide}>{`Also hide everything from ${what.author.name}`}</Check>
      <Btn wide tone="gold" label="Send report" busy={post.busy || message.busy || block.busy} onPress={send} />
      <Txt kind="small" soft>If someone is in danger, call 911 first.</Txt>
    </Sheet>
  );
}
