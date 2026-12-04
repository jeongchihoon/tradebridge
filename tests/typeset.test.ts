import { describe, expect, it } from "vitest";
import { localize, typeset } from "@/i18n/locales";

const show = (s: string) => s.replace(/ /g, "_");

describe("sentence line-break care", () => {
  it("keeps Korean dependent nouns with the next word and never leaves one word on the last line", () => {
    expect(show(typeset("나중에 바이어 화면에서 미팅을 요청할 수 있습니다.", "ko"))).toBe("나중에 바이어 화면에서 미팅을 요청할 수_있습니다.");
    expect(show(typeset("확인이 끝나면 바이어에게 브랜드가 공개됩니다.", "ko"))).toBe("확인이 끝나면 바이어에게 브랜드가_공개됩니다.");
  });
  it("joins the last two English words of each sentence", () => {
    expect(show(typeset("Optional. Skip it if none of the buyers fit.", "en"))).toBe("Optional. Skip it if none of the buyers_fit.");
  });
  it("leaves names, labels and short text untouched", () => {
    expect(typeset("SOOM LAB 체험용 브랜드", "ko")).toBe("SOOM LAB 체험용 브랜드");
    expect(typeset("저장했습니다.", "ko")).toBe("저장했습니다.");
  });
  it("applies through localize for Korean and English only", () => {
    const l = { ko: "나중에 바이어 화면에서 요청할 수 있습니다.", en: "You can request a meeting from the buyer page later.", ja: "後からバイヤー画面で依頼できます。" };
    expect(localize(l, "ko")).toContain("수 있습니다.");
    expect(localize(l, "en")).toContain("page later.");
    expect(localize(l, "ja")).toBe(l.ja);
  });
});
