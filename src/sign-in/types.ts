import type { SignInWay } from "@/config";

export type SystemName = "events" | "camp";

/** What stays on the device after signing in. Kept in the phone's secure storage. */
export type Session = {
  personId: string;
  name: string;
  /** From the sign-in system. Traded for each system's own token. */
  access: string;
  /** The signed statement of who this is, when the sign-in system gives one. A system checks it before making its own session. */
  idToken: string | null;
  refresh: string | null;
  expiresAt: number;
  way: SignInWay;
  /** When the second step was last done. */
  steppedUpAt: number;
  /** The sign-in system will not renew this. The person signs in again, and their unsent work is kept. */
  ended?: true;
};

/** One way to sign in. The screens know only this, so the choice of sign-in system can change freely. */
export interface Driver {
  /** Opens the sign-in system's own page, or finishes a typed sign-in. Null means the person backed out. */
  signIn(input: { way: SignInWay; id: string; secret: string; challenge: string | null }): Promise<Session | null>;
  /** Sends a texted or emailed code. */
  sendCode?(way: "text" | "email", id: string): Promise<{ challenge: string; hint: string }>;
  /** Null means refused for good. No signal is thrown instead, so nobody is signed out by a weak connection. */
  renew(session: Session): Promise<Session | null>;
  /** A fresh second step, asked for by rosters and health screens. Null means the person backed out. */
  stepUp(session: Session, code: string): Promise<Session | null>;
  /** How the app asks for the second step. */
  stepUpKind: "button" | "code";
  /** The token one system accepts from this person. */
  systemToken(session: Session, system: SystemName, fresh: boolean): Promise<string | null>;
  signOut(session: Session): Promise<void>;
}
