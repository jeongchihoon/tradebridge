import { describe, expect, it } from "vitest";
import { GUIDES, guidesForPath, searchGuides } from "@/features/help/guides";
import { ruleAssistantProvider } from "@/lib/providers/demo";
import { askAssistant } from "@/lib/services/assistant";
import { makeWorld } from "./helpers";

describe("help guides", () => {
  it("has unique ids and every step links inside the app", () => {
    expect(new Set(GUIDES.map((g) => g.id)).size).toBe(GUIDES.length);
    for (const g of GUIDES) for (const s of g.steps) if (s.href) expect(s.href.startsWith("/app/")).toBe(true);
  });

  it("maps pages to the most specific guide", () => {
    expect(guidesForPath("/app/products/new", "EXPORTER")[0].id).toBe("product");
    expect(guidesForPath("/app/meetings/abc/room", "EXPORTER")[0].id).toBe("meeting-room");
    expect(guidesForPath("/app/meetings", "BUYER").map((g) => g.id)).toContain("respond");
    expect(guidesForPath("/app/buyers", "BUYER")).toHaveLength(0); // exporter-only page
  });

  it("finds guides from plain Korean questions", () => {
    expect(searchGuides("제품은 어떻게 등록하나요?", "EXPORTER")[0].id).toBe("product");
    expect(searchGuides("화상회의에서 통역이 안 들려요", "EXPORTER")[0].id).toBe("meeting-room");
    expect(searchGuides("견적은 어디서 보내나요", "EXPORTER")[0].id).toBe("deals");
    expect(searchGuides("처음인데 뭐부터 해요", "EXPORTER")[0].id).toBe("exporter-start");
  });

  it("DEMO helper answers with numbered steps and guide links", async () => {
    const r = await ruleAssistantProvider.answer({ question: "MOQ 입력은 어디서 해요?", history: [], role: "EXPORTER", locale: "ko", page: "/app/dashboard" });
    expect(r.guideIds[0]).toBe("product");
    expect(r.answer).toMatch(/^1\. /m);
  });

  it("service requires sign-in and returns guide titles", async () => {
    const w = makeWorld();
    const ctx = { ...w.exporter(), assistant: ruleAssistantProvider };
    const r = await askAssistant(ctx, { question: "바이어 점수가 뭐예요", page: "/app/buyers", history: [] });
    expect(r.guides[0]).toEqual({ id: "buyers", title: "바이어 탐색과 점수 읽는 법" });
    await expect(askAssistant({ ...ctx, actor: null }, { question: "x", page: "/", history: [] })).rejects.toThrow();
  });
});
