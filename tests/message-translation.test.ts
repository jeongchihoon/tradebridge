import { describe, expect, it, vi } from "vitest";
import { makeWorld } from "./helpers";
import * as room from "@/lib/services/room";
import { needsTranslation, pickVersion } from "@/features/meetings/message-lang";

describe("message language (pure)", () => {
  it("translates only when the reader's language differs", () => {
    expect(needsTranslation("샘플 보내 드릴게요", "en")).toBe(true);
    expect(needsTranslation("We'll send samples", "en")).toBe(false);
    expect(needsTranslation("We'll send samples", "ko")).toBe(true);
    expect(needsTranslation("샘플 보내 드릴게요", "ko")).toBe(false);
  });

  it("each side reads its own language; the other version stays available", () => {
    const fromExporter = { body: "샘플 보내 드릴게요", translation: { lang: "en", text: "We'll send samples." } };
    expect(pickVersion(fromExporter, "BUYER")).toMatchObject({ text: "We'll send samples.", other: "샘플 보내 드릴게요", translated: true });
    expect(pickVersion(fromExporter, "EXPORTER")).toMatchObject({ text: "샘플 보내 드릴게요", translated: false });
    const fromBuyer = { body: "Address: Toronto", translation: { lang: "ko", text: "주소: 토론토" } };
    expect(pickVersion(fromBuyer, "EXPORTER")).toMatchObject({ text: "주소: 토론토", other: "Address: Toronto" });
    expect(pickVersion(fromBuyer, "BUYER").text).toBe("Address: Toronto");
    expect(pickVersion({ body: "hi", translation: null }, "EXPORTER")).toMatchObject({ text: "hi", other: null });
  });
});

describe("sending messages with translation", () => {
  it("translates Korean for the buyer and English for the exporter, and notifies in the reader's language", async () => {
    const w = makeWorld();
    const m = w.store.read().meetings.find((x) => x.status === "COMPLETED")!;
    const translate = vi.fn(async (text: string, lang: string) => (lang === "ko" ? "주소는 토론토입니다" : "We will send samples next week."));
    const ex = { ...w.exporter(), requestTranslator: { translate } };
    const by = { ...w.buyer(), requestTranslator: { translate } };
    const a = await room.sendMessage(ex, { meetingId: m.id, body: "다음 주에 샘플 보내 드릴게요" });
    expect(a.translation).toEqual({ lang: "en", text: "We will send samples next week." });
    const b = await room.sendMessage(by, { meetingId: m.id, body: "The address is Toronto" });
    expect(b.translation).toEqual({ lang: "ko", text: "주소는 토론토입니다" });
    const toBuyer = (await w.repos.notifications.list({ recipientRole: "BUYER", recipientId: m.buyerId })).find((n) => n.title.en === "New message")!;
    expect(toBuyer.body.en).toBe("We will send samples next week.");
    const toExporter = (await w.repos.notifications.list({ recipientRole: "EXPORTER", recipientId: m.companyId })).find((n) => n.title.ko === "새 메시지")!;
    expect(toExporter.body.ko).toBe("주소는 토론토입니다");
  });

  it("still sends the original when translation fails or is not configured", async () => {
    const w = makeWorld();
    const m = w.store.read().meetings.find((x) => x.status === "COMPLETED")!;
    const ex = { ...w.exporter(), requestTranslator: { translate: vi.fn().mockRejectedValue(new Error("down")) } };
    const a = await room.sendMessage(ex, { meetingId: m.id, body: "견적 확인 부탁드립니다" });
    expect(a.body).toBe("견적 확인 부탁드립니다");
    expect(a.translation).toBeNull();
    const plain = await room.sendMessage(w.exporter(), { meetingId: m.id, body: "감사합니다" });
    expect(plain.translation).toBeNull();
  });
});
