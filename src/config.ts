/**
 * Settings built into the app. Every one is public: a phone app cannot keep a secret, so never put a
 * key or password here. Change them in eas.json or a local .env file (see docs/CONNECTING.md).
 */
export type SignInWay = "practice" | "browser" | "password" | "text" | "email";
export type Area = "events" | "community" | "family" | "club" | "clubs" | "classes" | "camp" | "campStaff" | "office";

const env = {
  data: process.env.EXPO_PUBLIC_DATA,
  events: process.env.EXPO_PUBLIC_EVENTS_URL,
  camp: process.env.EXPO_PUBLIC_CAMP_URL,
  signIn: process.env.EXPO_PUBLIC_SIGN_IN,
  issuer: process.env.EXPO_PUBLIC_SIGN_IN_ISSUER,
  client: process.env.EXPO_PUBLIC_SIGN_IN_CLIENT,
  acr: process.env.EXPO_PUBLIC_STEP_ACR,
  areas: process.env.EXPO_PUBLIC_AREAS,
  privacy: process.env.EXPO_PUBLIC_PRIVACY_URL,
  terms: process.env.EXPO_PUBLIC_TERMS_URL,
  health: process.env.EXPO_PUBLIC_KEEP_HEALTH_ON_DEVICE,
};
const list = <T extends string>(v: string | undefined, all: readonly T[], fallback: readonly T[]) => {
  const wanted = v?.split(",").map((x) => x.trim()).filter((x): x is T => (all as readonly string[]).includes(x));
  return wanted?.length ? wanted : [...fallback];
};
const areas = ["events", "community", "family", "club", "clubs", "classes", "camp", "campStaff", "office"] as const;
const practice = env.data !== "live";
const ways = list<SignInWay>(env.signIn, ["practice", "browser", "password", "text", "email"], practice ? ["practice"] : ["browser"]);

export const config = {
  /** Made-up people and data that never leave the device. The default, so nothing real is reached by accident. */
  practice,
  eventsUrl: env.events ?? "",
  campUrl: env.camp ?? "",
  /** The sign-in choice is still open. The screen offers whatever is listed, in this order. */
  signIn: practice ? (["practice"] as SignInWay[]) : ways.filter((w) => w !== "practice"),
  issuer: env.issuer ?? "",
  clientId: env.client ?? "imadventist-app",
  /** The name (`acr`) the sign-in system gives a sign-in that finished the second step. */
  stepAcr: env.acr ?? "urn:imsda:acr:2step",
  /** Lets a release open area by area without a different app. */
  areas: new Set<Area>(list<Area>(env.areas, areas, areas)),
  privacyUrl: env.privacy ?? "",
  termsUrl: env.terms ?? "",
  /** Real health details kept on a tablet need an approved rule first. Off means unsent health work is held in memory only. */
  keepHealthOnDevice: practice || env.health === "approved",
  version: "0.1.0",
};
