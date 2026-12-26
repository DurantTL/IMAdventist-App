import { useRef, useState } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";
import { reactions, type Message } from "@/contract/events";
import { newRid, useChat, useDo, useWaiting } from "@/data/app";
import { ReportSheet, type Reported } from "@/features/report";
import { Avatar, Btn, Chips, Loaded, Pill, RoundBtn, Txt, s } from "@/ui/kit";
import { Icon } from "@/ui/icons";
import { Sheet } from "@/ui/shell";
import { font, useLayout, useLook } from "@/ui/theme";
import { clock, shortDay } from "@/ui/when";

const faces = { like: "👍", love: "❤️", pray: "🙏", laugh: "😂", celebrate: "🎉" } as const;
const faceNames = { like: "Like", love: "Love", pray: "Praying", laugh: "Laugh", celebrate: "Celebrate" } as const;

export function Chat({ groupId, onLeft }: { groupId: string; onLeft: () => void }) {
  const { c, scale } = useLook();
  const { gutter } = useLayout();
  const { chat, newest, messages } = useChat(groupId);
  const send = useDo("events", "send", { label: "Chat message" });
  const waiting = useWaiting("send").filter((w) => w.input.groupId === groupId);
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState<Message | null>(null);
  const [open, setOpen] = useState<Message | null>(null);
  const [report, setReport] = useState<Reported | null>(null);
  const [settings, setSettings] = useState(false);
  const list = useRef<FlatList<Message>>(null);
  if (!newest) return <View style={{ padding: 16 }}><Loaded from={chat}>{() => null}</Loaded></View>;
  const { group, me, memberCount, pinned } = newest;
  const go = async () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    // Someone who has scrolled back sees their own message arrive.
    list.current?.scrollToOffset({ offset: 0, animated: true });
    if (await send.run({ groupId, body, replyToId: answer?.id ?? null, rid: newRid() })) setAnswer(null); else setText(body);
  };
  const why = me.readOnly ? "You can read this group as a parent. Only members post." : me.waiting ? "Posting waits until at least three members can use this group, including an adult." : group.closed ? "This group is closed." : group.announcementsOnly && !me.admin ? "Only group admins post here." : null;
  const older = () => { if (chat.hasNextPage && !chat.isFetchingNextPage) void chat.fetchNextPage(); };
  const newestFirst = [...messages].reverse();
  return (
    <View style={{ flex: 1 }}>
      <View style={[s.between, { paddingHorizontal: gutter, paddingVertical: 11, backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.line }]}>
        <Avatar name={group.name} /><View style={s.flex}><Txt kind="h3" lines={1}>{group.name}</Txt><Txt kind="small" soft lines={1}>{memberCount} members · {group.description}</Txt></View>
        <RoundBtn icon="gear" label="Group settings" onPress={() => setSettings(true)} />
      </View>
      {group.hasMinors ? <Note icon="shield" text="This group includes members under 18. Their parents can read it." /> : null}
      {pinned.map((m) => <Note key={m.id} icon="star" text={`${m.author.name}: ${m.body}`} />)}
      <FlatList ref={list} inverted data={newestFirst} keyExtractor={(m) => m.id} contentContainerStyle={{ padding: gutter, gap: 12 }} keyboardShouldPersistTaps="handled"
        onEndReachedThreshold={0.5} onEndReached={() => { if (!chat.isFetchNextPageError) older(); }}
        ListFooterComponent={chat.hasNextPage ? <View style={{ alignItems: "center", gap: 6, marginBottom: 8 }}>{chat.isFetchNextPageError ? <Txt kind="small" soft center>Older messages did not load.</Txt> : null}<Btn small label="Show older messages" busy={chat.isFetchingNextPage} onPress={older} /></View> : undefined}
        ListHeaderComponent={waiting.length ? <View style={{ gap: 8, marginBottom: 8 }}>{waiting.map((w) => <View key={w.id} style={{ alignSelf: "flex-end", maxWidth: "84%", backgroundColor: c.goldSoft, borderRadius: 20, padding: 13, gap: 5 }}><Txt>{String(w.input.body)}</Txt><Txt kind="small" color={c.goldText}>Waiting to send</Txt></View>)}</View> : undefined}
        renderItem={({ item: m, index }) => {
          const day = shortDay(m.createdAt), before = newestFirst[index + 1];
          return <View style={{ gap: 12 }}>{!before || shortDay(before.createdAt) !== day ? <Txt kind="small" soft center>{day}</Txt> : null}<Bubble m={m} onPress={() => setOpen(m)} /></View>;
        }} />
      {why ? <Note icon="chat" text={why} /> : (
        <View style={{ backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.line, paddingHorizontal: gutter, paddingVertical: 10, gap: 8 }}>
          {answer ? <View style={s.between}><Txt kind="small" soft lines={1} style={s.flex}>Answering {answer.author.name}: {answer.body}</Txt><RoundBtn icon="close" label="Stop answering" onPress={() => setAnswer(null)} /></View> : null}
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 9 }}>
            <TextInput keyboardAppearance={c.dark ? "dark" : "light"} accessibilityLabel="Message" placeholder="Message" placeholderTextColor={c.soft} value={text} onChangeText={setText} multiline maxLength={2000} style={{ flex: 1, minHeight: 48, maxHeight: 140, borderRadius: 24, borderWidth: 1.5, borderColor: c.edge, paddingHorizontal: 17, paddingVertical: 11, fontFamily: font.regular, fontSize: 16 * scale, color: c.text, backgroundColor: c.bg }} />
            <RoundBtn icon="send" label="Send" color="#00283f" bg={c.gold} onPress={() => { void go(); }} />
          </View>
        </View>
      )}
      {/* An iPhone drops a panel that opens while another is closing, so the report waits for it. */}
      <Actions m={open} groupId={groupId} admin={me.admin} canReact={!me.readOnly} onClose={() => setOpen(null)} onAnswer={(m) => { setAnswer(m); setOpen(null); }} onReport={(m) => { setOpen(null); setTimeout(() => setReport({ kind: "message", id: m.id, groupId, author: m.author }), 400); }} />
      <ReportSheet what={report} onClose={() => setReport(null)} />
      <Settings open={settings} groupId={groupId} level={me.notify} onClose={() => setSettings(false)} onLeft={onLeft} />
    </View>
  );
}

function Note({ icon, text }: { icon: string; text: string }) {
  const { c } = useLook();
  return <View style={{ flexDirection: "row", gap: 9, alignItems: "center", paddingHorizontal: 15, paddingVertical: 9, backgroundColor: c.greenSoft }}><Icon name={icon} size={18} color={c.greenText} /><Txt kind="small" color={c.greenText} style={s.flex}>{text}</Txt></View>;
}

function Bubble({ m, onPress }: { m: Message; onPress: () => void }) {
  const { c } = useLook();
  const own = m.isOwn, gone = m.state !== "shown";
  const bg = own ? (c.dark ? "#17506b" : "#d6e9f3") : c.card;
  return (
    <View style={{ flexDirection: "row", gap: 9, alignSelf: own ? "flex-end" : "flex-start", maxWidth: "86%" }}>
      {own ? null : <Avatar name={m.author.name} size={36} />}
      <Pressable disabled={gone} accessibilityRole="button" accessibilityLabel={`${m.author.name}, ${clock(m.createdAt)}. ${gone ? "Message removed" : m.body}`} accessibilityHint="Opens reply, react and report" onPress={onPress} onLongPress={onPress}
        style={{ flexShrink: 1, backgroundColor: gone ? c.press : bg, borderRadius: 20, borderTopLeftRadius: own ? 20 : 6, borderTopRightRadius: own ? 6 : 20, paddingHorizontal: 15, paddingVertical: 11, gap: 4, boxShadow: c.shadow }}>
        {own ? null : <Txt kind="label" color={c.dark ? c.greenText : c.green}>{m.author.name}</Txt>}
        {m.replyTo ? <View style={{ borderLeftWidth: 3, borderLeftColor: c.gold, paddingLeft: 9 }}><Txt kind="small" bold>{m.replyTo.authorName}</Txt><Txt kind="small" soft lines={2}>{m.replyTo.snippet}</Txt></View> : null}
        <Txt soft={gone}>{gone ? (m.state === "deleted" ? "Message deleted" : "Removed by the conference") : m.body}</Txt>
        <View style={{ flexDirection: "row", gap: 7, flexWrap: "wrap", alignItems: "center" }}><Txt kind="small" soft>{clock(m.createdAt)}</Txt>{m.reactions.map((r) => <Txt key={r.key} kind="small" bold={r.mine}>{faces[r.key]} {r.count}</Txt>)}{m.reported ? <Pill>Reported</Pill> : null}</View>
      </Pressable>
    </View>
  );
}

function Actions({ m, groupId, admin, canReact, onClose, onAnswer, onReport }: { m: Message | null; groupId: string; admin: boolean; canReact: boolean; onClose: () => void; onAnswer: (m: Message) => void; onReport: (m: Message) => void }) {
  const { c } = useLook();
  const react = useDo("events", "react"), remove = useDo("events", "deleteMessage", { done: "Deleted." }), pin = useDo("events", "pinMessage");
  if (!m) return null;
  return (
    <Sheet open title={m.author.name} onClose={onClose}>
      <Txt lines={4}>{m.body}</Txt>
      {canReact ? <View style={{ flexDirection: "row", justifyContent: "space-between" }}>{reactions.map((k) => { const on = m.reactions.some((r) => r.key === k && r.mine); return <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={faceNames[k]} onPress={() => { void react.run({ groupId, messageId: m.id, reaction: k, on: !on }); onClose(); }} style={{ width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", backgroundColor: on ? c.greenSoft : c.card }}><Txt style={{ fontSize: 26, lineHeight: 34 }}>{faces[k]}</Txt></Pressable>; })}</View> : null}
      {canReact ? <Btn wide label="Answer" onPress={() => onAnswer(m)} /> : null}
      {admin ? <Btn wide label={m.pinned ? "Unpin" : "Pin for everyone"} onPress={() => { void pin.run({ groupId, messageId: m.id, pinned: !m.pinned }); onClose(); }} /> : null}
      {m.isOwn ? <Btn wide tone="red" label="Delete my message" onPress={() => { void remove.run({ groupId, messageId: m.id }); onClose(); }} /> : <Btn wide label="Report or hide" onPress={() => onReport(m)} />}
    </Sheet>
  );
}

function Settings({ open, groupId, level, onClose, onLeft }: { open: boolean; groupId: string; level: "ALL" | "ANNOUNCEMENTS" | "OFF"; onClose: () => void; onLeft: () => void }) {
  const notify = useDo("events", "groupNotify"), leave = useDo("events", "leaveGroup", { done: "You left the group." });
  const [sure, setSure] = useState(false);
  return (
    <Sheet open={open} title="Group settings" onClose={onClose}>
      <Txt kind="label">Alert me about</Txt>
      <Chips label="Alert me about" value={level} onChange={(v) => { void notify.run({ groupId, level: v }); }} options={[["ALL", "All messages"], ["ANNOUNCEMENTS", "Admins only"], ["OFF", "Nothing"]]} />
      <Btn wide tone={sure ? "red" : "plain"} label={sure ? "Yes, leave this group" : "Leave this group"} busy={leave.busy} onPress={async () => { if (!sure) { setSure(true); return; } onClose(); if (await leave.run({ groupId })) onLeft(); }} />
      {sure ? <Txt kind="small" soft>To come back, you ask to join again.</Txt> : null}
    </Sheet>
  );
}
