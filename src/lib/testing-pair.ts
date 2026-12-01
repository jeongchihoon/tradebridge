/**
 * Seed ids (did()) of the fixed test exporter company (HANUL LAB) and test buyer (Maple Glow) used by the
 * temporary test login. Plain constants so both the server and the browser can recognise the test pair.
 */
export const TEST_PAIR = { companyId: "00000001-0000-4000-8000-000000000001", buyerId: "00000002-0000-4000-8000-000000000001" } as const;

export const isTestPairActor = (a: { companyId?: string | null; buyerId?: string | null } | null | undefined) =>
  !!a && (a.companyId === TEST_PAIR.companyId || a.buyerId === TEST_PAIR.buyerId);
