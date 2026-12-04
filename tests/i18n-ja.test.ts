import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { JA } from "@/i18n/ja";
import { intlLocale, localize, toJa } from "@/i18n/locales";
import { GUIDES, pick } from "@/features/help/guides";
import { label, CATEGORY_LABELS, countryName } from "@/config/catalog";

/** Screens a buyer sees. New English text on these screens needs Japanese in src/i18n/ja.ts (or `ja:` at the call site). */
const BUYER_SCREENS = [
  "src/components/layout/app-shell.tsx",
  "src/components/shared/index.tsx",
  "src/components/ui/fields.tsx",
  "src/components/ui/media.tsx",
  "src/config/catalog.ts",
  "src/config/request-languages.ts",
  "src/features/auth/local-test-login.tsx",
  "src/features/auth/login-view.tsx",
  "src/features/auth/signup-view.tsx",
  "src/features/buyers/buyer-profile.tsx",
  "src/features/buyers/demand-manager.tsx",
  "src/features/dashboard/buyer-dashboard.tsx",
  "src/features/dashboard/home-parts.tsx",
  "src/features/meetings/meeting-composer.tsx",
  "src/features/verification/company-check.tsx",
  "src/features/onboarding/buyer-steps.tsx",
  "src/features/onboarding/kit.tsx",
  "src/features/onboarding/step-kit.tsx",
  "src/features/partners/brand-detail.tsx",
  "src/features/partners/brand-explorer.tsx",
  "src/features/partners/profile-cards.tsx",
  "src/features/deals/deal-board.tsx",
  "src/features/deals/deal-detail.tsx",
  "src/features/help/help-center.tsx",
  "src/features/help/help-panel.tsx",
  "src/features/marketplace/marketplace.tsx",
  "src/features/marketplace/product-card.tsx",
  "src/features/marketplace/product-detail.tsx",
  "src/features/meetings/feedback-card.tsx",
  "src/features/meetings/meeting-detail.tsx",
  "src/features/meetings/meeting-list.tsx",
  "src/features/meetings/messages-card.tsx",
  "src/features/meetings/post-meeting.tsx",
  "src/features/meetings/request-dialog.tsx",
  "src/features/meetings/request-message.tsx",
  "src/features/notifications/notifications-view.tsx",
  "src/features/onboarding/onboarding-view.tsx",
  "src/features/profiles/autofill-dialog.tsx",
  "src/features/profiles/match-fields.tsx",
  "src/features/profiles/verification.tsx",
  "src/features/rewards/rewards-view.tsx",
  "src/features/settings/settings-view.tsx",
  "src/features/help/tour-player.tsx",
  "src/features/video/room.tsx",
];

const EN = /\ben:\s*("(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`)(\s*,\s*ja:)?/g;

describe("Japanese buyer screens", () => {
  it("has Japanese for every English text on buyer screens", () => {
    const missing: string[] = [];
    for (const file of BUYER_SCREENS) {
      for (const m of readFileSync(file, "utf8").matchAll(EN)) {
        if (m[2]) continue; // ja written at the call site
        const raw = m[1];
        if (raw.startsWith("`") && raw.includes("${")) { missing.push(`${file}: ${raw.slice(0, 60)} (add ja: at the call site)`); continue; }
        const en = raw.startsWith("`") ? raw.slice(1, -1) : (JSON.parse(raw) as string);
        if (en && JA[en] === undefined) missing.push(`${file}: ${en}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("translates every buyer help guide", () => {
    const missing: string[] = [];
    for (const g of GUIDES.filter((x) => x.roles.includes("BUYER"))) {
      const texts = [g.title, g.summary, ...g.steps.flatMap((s) => [s.title, s.body, ...(s.action ? [s.action] : [])]), ...(g.tips ?? [])];
      for (const t of texts) if (JA[t.en] === undefined) missing.push(`${g.id}: ${t.en}`);
    }
    expect(missing).toEqual([]);
    expect(pick(GUIDES.find((g) => g.id === "browse")!.title, "ja")).toBe("商品を探す");
  });

  it("picks the right language and falls back to English", () => {
    expect(localize({ ko: "저장", en: "Save" }, "ja")).toBe("保存");
    expect(localize({ ko: "저장", en: "Save" }, "ko")).toBe("저장");
    expect(localize({ ko: "저장", en: "Save" }, "en")).toBe("Save");
    expect(localize({ ko: "x", en: "Not in the dictionary", ja: "直接指定" }, "ja")).toBe("直接指定");
    expect(localize({ ko: "x", en: "Not in the dictionary" }, "ja")).toBe("Not in the dictionary");
    expect(label(CATEGORY_LABELS.SKINCARE, "ja")).toBe("スキンケア");
    expect(countryName("JP", "ja")).toBe("日本");
    expect(countryName("ZZ", "ja")).toBe("ZZ");
  });

  it("translates server sentences that contain names and numbers", () => {
    expect(toJa("Glow Lab requested a meeting.")).toBe("Glow Labから商談依頼が届きました。");
    expect(toJa("We think Sunny Cosmetics could fit your sourcing needs.")).toBe("Sunny Cosmeticsは貴社の仕入れニーズに合う可能性があります。");
    expect(toJa("Calm Cream sample × 20")).toBe("Calm Cream サンプル × 20");
  });

  it("formats dates and numbers the Japanese way", () => {
    expect(intlLocale("ja")).toBe("ja-JP");
    expect(new Intl.DateTimeFormat(intlLocale("ja"), { dateStyle: "medium", timeZone: "Asia/Tokyo" }).format(new Date("2026-12-01T03:00:00Z"))).toBe("2026/12/01");
  });
});
