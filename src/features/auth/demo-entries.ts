/** One-click DEMO entries, also reachable as /login?demo=<key>. Read only in DEMO mode (LIVE ignores the parameter). */
export type DemoEntry = "seller" | "buyer" | "new-seller" | "new-buyer" | "admin";
export const DEMO_ENTRIES: DemoEntry[] = ["seller", "buyer", "new-seller", "new-buyer", "admin"];
export const isDemoEntry = (v: unknown): v is DemoEntry => typeof v === "string" && (DEMO_ENTRIES as string[]).includes(v);
