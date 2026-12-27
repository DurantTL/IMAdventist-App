import { describe, expect, it } from "vitest";
import { people } from "@/practice/accounts";
import { practiceEvents } from "@/practice/events";
import { alertTo, type Notice } from "@/practice/system";

type Bell = { id: string; text: string; read: boolean; link: string }[];
let n = 0;
const rid = () => `alert-rid-${++n}`;
const doneAt = new Date().toISOString();

/** A practice system, and what is new under someone's bell since `look` was last called for them. */
function bells(system: { run: (who: string, name: never, input: unknown) => unknown }) {
  const run = <T = unknown>(who: string, name: string, input: unknown = {}) => system.run(who, name as never, input) as T;
  const all = (who: string) => run<{ notices: Bell }>(who, "notices").notices;
  const known = new Set(people.flatMap((p) => all(p.id).map((x) => x.id)));
  const look = (who: string) => all(who).filter((x) => !x.read && !known.has(x.id)).map((x) => { known.add(x.id); return `${x.text} ${x.link}`; });
  /** Everyone with something new. Nobody else may hear of it. */
  const told = () => Object.fromEntries(people.map((p) => [p.id, look(p.id)] as const).filter(([, l]) => l.length));
  return { run, all, look, told };
}

describe("one alert", () => {
  it("skips whoever caused it, and moves up instead of stacking while it is unread", () => {
    const list: Notice[] = [];
    alertTo(list, "a", ["a", "b", "b"], "New messages.", "/x"); alertTo(list, "a", ["b"], "Other.", "/y"); alertTo(list, "a", ["b"], "New messages.", "/x");
    expect(list.map((x) => [x.to, x.text])).toEqual([["b", "New messages."], ["b", "Other."]]);
    list[0]!.read = true; alertTo(list, "a", ["b"], "New messages.", "/x");
    expect(list).toHaveLength(3);
  });
  it("keeps the newest hundred for each person", () => {
    const list: Notice[] = [];
    alertTo(list, null, ["c"], "Old.", "/"); for (let i = 0; i < 105; i++) alertTo(list, null, ["b"], `${i}`, "/");
    expect(list.filter((x) => x.to === "b")).toHaveLength(100); expect(list[0]!.text).toBe("104"); expect(list.some((x) => x.to === "c")).toBe(true);
  });
});

describe("alerts from events and clubs", () => {
  it("tell event staff about a sign-up, and the person that it went through", () => {
    const { run, told } = bells(practiceEvents());
    run("morgan", "register", { eventId: "honors", people: [{ first: "Morgan", last: "Reed", adult: true }], lodgingId: "tent", rid: rid() });
    const desk = ["New sign-ups for Honors Weekend. /office/desk/honors"];
    expect(told()).toEqual({ morgan: ["You’re registered for Honors Weekend. Your community is open. /events/honors"], taylor: desk, reese: desk, blair: desk, skyler: desk });
  });
  it("tell a group about messages, and stop when the chat is read", () => {
    const { run, told, all } = bells(practiceEvents());
    const send = (who: string) => run(who, "send", { groupId: "lounge", body: "Hello", replyToId: null, rid: rid() });
    send("dana"); send("dana");
    expect(told()).toEqual({ taylor: ["New messages in Directors lounge. /community/lounge"], skyler: ["New messages in Directors lounge. /community/lounge"] });
    const { messages } = run<{ messages: { id: string }[] }>("taylor", "conversation", { groupId: "lounge" });
    run("taylor", "readGroup", { groupId: "lounge", messageId: messages.at(-1)!.id });
    expect(all("taylor").find((x) => x.link === "/community/lounge")!.read).toBe(true);
    expect(all("skyler").find((x) => x.link === "/community/lounge")!.read).toBe(false);
  });
  it("follow each person’s choice for a group, and never come from someone they blocked", () => {
    const { run, look } = bells(practiceEvents());
    const send = (who: string) => run(who, "send", { groupId: "lounge", body: "Hello", replyToId: null, rid: rid() });
    run("skyler", "groupNotify", { groupId: "lounge", level: "ANNOUNCEMENTS" });
    send("dana"); expect(look("skyler")).toEqual([]);
    send("taylor"); expect(look("skyler")).toHaveLength(1);
    run("skyler", "groupNotify", { groupId: "lounge", level: "OFF" }); send("taylor"); expect(look("skyler")).toEqual([]);
    run("skyler", "groupNotify", { groupId: "lounge", level: "ALL" });
    const { messages } = run<{ messages: { id: string; author: { name: string } }[] }>("skyler", "conversation", { groupId: "lounge" });
    run("skyler", "block", { from: { kind: "message", groupId: "lounge", messageId: messages.findLast((m) => m.author.name === "Dana Sample")!.id } });
    send("dana"); expect(look("skyler")).toEqual([]);
  });
  it("tell staff about reports and requests, and people what came of them", () => {
    const { run, told } = bells(practiceEvents());
    const post = run<{ posts: { id: string; author: { name: string } }[] }>("alex", "feed").posts.find((p) => p.author.name === "Dana Sample")!;
    run("alex", "reportPost", { eventId: "honors", postId: post.id, reason: "SPAM", detail: "" });
    run("jamie", "acceptAgreement", { version: 1 }); run("jamie", "askToJoin", { groupId: "lounge", version: 1 });
    expect(told()).toEqual({ taylor: ["Someone asked to join a group. /office/review", "Something was reported and needs a look. /office/review"] });
    const { reports, requests } = run<{ reports: { id: string }[]; requests: { id: string }[] }>("taylor", "review");
    run("taylor", "closeReport", { reportId: reports[0]!.id, decision: "remove" }); run("taylor", "declineRequest", { requestId: requests[0]!.id });
    expect(told()).toEqual({ dana: ["A post you wrote was taken down. /community"], alex: ["Staff looked at what you reported. Thank you. /community"], jamie: ["Your request to join Directors lounge was not approved. /community"] });
  });
  it("tell someone their post was answered, and everyone going when staff post", () => {
    const { run, told } = bells(practiceEvents());
    const post = run<{ posts: { id: string; author: { name: string } }[] }>("alex", "feed").posts.find((p) => p.author.name === "Alex Placeholder")!;
    run("dana", "post", { eventId: "honors", body: "Yes, we do.", topic: "QUESTIONS", parentId: post.id, rid: rid() });
    expect(told()).toEqual({ alex: ["Someone answered your post in Honors Weekend. /community"] });
    run("dana", "post", { eventId: "honors", body: "See you there.", topic: "GENERAL", parentId: null, rid: rid() }); expect(told()).toEqual({});
    run("taylor", "post", { eventId: "honors", body: "Gates open early.", topic: "GENERAL", parentId: null, rid: rid() });
    const news = ["New post from event staff in Honors Weekend. /community"]; expect(told()).toEqual({ dana: news, alex: news });
  });
  it("tell families and teens about slips and honors, and take back a mark made by mistake", () => {
    const { run, told, look } = bells(practiceEvents());
    run("dana", "remindSlips", { clubId: "riverton-p", eventId: "honors" });
    run("alex", "markStudent", { classId: "c2", studentId: "jo", mark: "done", rid: rid() }); run("alex", "markStudent", { classId: "c1", studentId: "riley", mark: "done", rid: rid() });
    expect(told()).toEqual({ morgan: ["Knot Tying is marked done for your child. /family", "A permission slip is needed before Honors Weekend. /family"], jo: ["You finished Camping Skills I. /classes"] });
    run("alex", "markStudent", { classId: "c1", studentId: "riley", mark: "none", rid: rid() });
    expect(look("morgan")).toEqual([]); expect(JSON.stringify(run("morgan", "notices"))).not.toContain("Knot Tying");
  });
  it("tell a leader their people are checked in, and never who must see the desk", () => {
    const { run, told } = bells(practiceEvents());
    run("taylor", "deskCheckIn", { eventId: "honors", personIds: ["R-1042-1", "R-1042-2"], rid: rid(), doneAt }); run("taylor", "deskCheckIn", { eventId: "honors", personIds: ["R-1043-4"], rid: rid(), doneAt });
    expect(told()).toEqual({ dana: ["People on your sign-up are checked in at Honors Weekend. /events/passes"] });
    for (const personId of ["R-1042-1", "R-1042-2"]) run("taylor", "deskUndo", { eventId: "honors", personId });
    expect(JSON.stringify(run("dana", "notices"))).not.toContain("checked in");
  });
});
