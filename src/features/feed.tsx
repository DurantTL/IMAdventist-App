import { useState } from "react";
import { View } from "react-native";
import { topics, type Post } from "@/contract/events";
import { newRid, useDo, useRead, useWaiting } from "@/data/app";
import { ReportSheet, type Reported } from "@/features/report";
import { Avatar, Btn, Card, Chips, Empty, Field, Loaded, Pill, Txt, s } from "@/ui/kit";
import { Sheet } from "@/ui/shell";
import { useLook } from "@/ui/theme";
import { ago, shortDay } from "@/ui/when";

const names = { GENERAL: "General", QUESTIONS: "Questions", RIDES: "Rides", PRAYER: "Prayer" } as const;

type Where = { eventId?: string; topic?: keyof typeof names };
/** One page of posts. The button at its end opens the next, older one under it. */
function Page({ where, before, onReport }: { where: Where; before?: string; onReport: (r: Reported) => void }) {
  const page = useRead("events", "feed", { ...where, ...(before ? { before } : {}) }, before ? {} : { every: 30_000 });
  const [more, setMore] = useState(false);
  return (
    <Loaded from={page}>{({ posts, olderThan }) => <View style={{ gap: 14 }}>
      {posts.length ? posts.map((p) => <PostCard key={p.id} post={p} onReport={onReport} />) : before ? null : <Card><Empty icon="chat">No posts here yet.</Empty></Card>}
      {!olderThan ? null : more ? <Page where={where} before={olderThan} onReport={onReport} /> : <Btn label="Show older posts" onPress={() => setMore(true)} />}
    </View>}</Loaded>
  );
}

/** Posts from the communities a person belongs to, or from one event. */
export function Feed({ eventId }: { eventId?: string }) {
  const feed = useRead("events", "feed", eventId ? { eventId } : {}, { every: 30_000 });
  const waiting = useWaiting("post");
  const [topic, setTopic] = useState<"ALL" | keyof typeof names>("ALL");
  const [writing, setWriting] = useState(false);
  const [report, setReport] = useState<Reported | null>(null);
  return (
    <Loaded from={feed}>{({ spaces }) => {
      const mine = spaces.filter((x) => !eventId || x.eventId === eventId);
      if (!mine.length) return <Card><Empty icon="chat">When you register for an event, its community opens here for you.</Empty></Card>;
      const open = mine.filter((x) => !x.paused);
      const where: Where = { ...(eventId ? { eventId } : {}), ...(topic === "ALL" ? {} : { topic }) };
      return (
        <View style={{ gap: 14, width: "100%", maxWidth: 760, alignSelf: "center" }}>
          {open.length ? <Btn wide icon="chat" label="Share a post, question, ride or prayer" onPress={() => setWriting(true)} /> : <Card tone="gold"><Txt>New posts are paused for now. You can still read.</Txt></Card>}
          <Chips label="Topic" value={topic} onChange={setTopic} options={[["ALL", "All"], ...topics.map((t) => [t, names[t]] as const)]} />
          {waiting.map((w) => <Card key={w.id} tone="gold"><Txt>{String(w.input.body)}</Txt><Pill tone="warn">Waiting to send</Pill></Card>)}
          <Page key={topic} where={where} onReport={setReport} />
          {eventId ? <Txt kind="small" soft center>This community closes {shortDay(mine[0]!.closesAt)}.</Txt> : null}
          {writing && open.length ? <Write spaces={open} onClose={() => setWriting(false)} /> : null}
          <ReportSheet what={report} onClose={() => setReport(null)} />
        </View>
      );
    }}</Loaded>
  );
}

function PostCard({ post: p, onReport }: { post: Post; onReport: (r: Reported) => void }) {
  const { c } = useLook();
  const amen = useDo("events", "amen"), send = useDo("events", "post", { label: "Reply in a community" }), remove = useDo("events", "deletePost", { done: "Deleted." });
  const [reply, setReply] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const words = (x: { state: Post["state"]; body: string }) => <Txt selectable soft={x.state !== "shown"}>{x.state === "shown" ? x.body : x.state === "deleted" ? "Post deleted" : "Removed by the conference"}</Txt>;
  return (
    <Card>
      <View style={s.line}><Avatar name={p.author.name} /><View style={s.flex}><Txt bold>{p.author.name}</Txt><Txt kind="small" soft>{p.eventName} · {ago(p.createdAt)}{p.edited ? " · edited" : ""}</Txt></View>{p.pinned ? <Pill tone="warn">Pinned</Pill> : p.topic === "GENERAL" ? null : <Pill>{names[p.topic]}</Pill>}</View>
      {words(p)}
      {p.state !== "shown" ? null : <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <Btn small tone={p.amen ? "green" : "plain"} icon="heart" label={p.amens ? `Amen ${p.amens}` : "Amen"} onPress={() => amen.run({ eventId: p.eventId, postId: p.id, on: !p.amen })} />
        {p.canReply ? <Btn small label="Reply" onPress={() => setReply(reply === null ? "" : null)} /> : null}
        {p.isOwn ? <Btn small tone={sure ? "red" : "link"} label={sure ? "Yes, delete" : "Delete"} onPress={() => (sure ? remove.run({ eventId: p.eventId, postId: p.id }) : setSure(true))} /> : p.reported ? <Txt kind="small" soft>Reported</Txt> : <Btn small tone="link" label="Report" onPress={() => onReport({ kind: "post", id: p.id, eventId: p.eventId, author: p.author })} />}
      </View>}
      {p.replies.map((r) => <View key={r.id} style={{ flexDirection: "row", gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.line }}><Avatar name={r.author.name} size={34} /><View style={s.flex}><Txt bold kind="small">{r.author.name} · {ago(r.createdAt)}{r.edited ? " · edited" : ""}</Txt>{words(r)}{r.state !== "shown" ? null : r.isOwn ? <Btn small tone="link" label="Delete" onPress={() => remove.run({ eventId: p.eventId, postId: r.id })} /> : <Btn small tone="link" label="Report" onPress={() => onReport({ kind: "post", id: r.id, eventId: p.eventId, author: r.author })} />}</View></View>)}
      {reply !== null ? <View style={{ gap: 8 }}><Field label="Your reply" area value={reply} onChangeText={setReply} maxLength={1500} /><Btn tone="navy" label="Send reply" busy={send.busy} disabled={reply.trim().length < 2} onPress={async () => { if (await send.run({ eventId: p.eventId, body: reply, topic: p.topic, parentId: p.id, rid: newRid() })) setReply(null); }} /></View> : null}
    </Card>
  );
}

function Write({ spaces, onClose }: { spaces: { eventId: string; name: string; conduct: string; conductVersion: number; accepted: boolean }[]; onClose: () => void }) {
  const [where, setWhere] = useState(spaces[0]!.eventId);
  const [topic, setTopic] = useState<(typeof topics)[number]>("GENERAL");
  const [body, setBody] = useState("");
  const [rid] = useState(newRid);
  const send = useDo("events", "post", { label: "Community post", done: "Posted." }), accept = useDo("events", "acceptConduct");
  const space = spaces.find((x) => x.eventId === where) ?? spaces[0]!;
  return (
    <Sheet open title={space.accepted ? "New post" : "Before you post"} onClose={onClose}>
      {space.accepted ? <>
        {spaces.length > 1 ? <Chips label="Where" value={where} onChange={setWhere} options={spaces.map((x) => [x.eventId, x.name] as const)} /> : <Txt soft>Everyone going to {space.name} can see this.</Txt>}
        <Chips label="Topic" value={topic} onChange={setTopic} options={topics.map((t) => [t, names[t]] as const)} />
        <Field label="What would you like to say?" area value={body} onChangeText={setBody} maxLength={1500} autoFocus />
        <Btn wide tone="gold" label="Post" busy={send.busy} disabled={body.trim().length < 2} onPress={async () => { if (await send.run({ eventId: space.eventId, body, topic, parentId: null, rid })) onClose(); }} />
      </> : <>{spaces.length > 1 ? <Txt bold>{space.name}</Txt> : null}<Txt>{space.conduct}</Txt><Btn wide tone="gold" label="I agree" busy={accept.busy} onPress={() => accept.run({ eventId: space.eventId, version: space.conductVersion })} /></>}
    </Sheet>
  );
}
