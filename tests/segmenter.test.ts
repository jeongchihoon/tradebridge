import { describe, expect, it, vi } from "vitest";
import { DeltaSegmenter } from "@/features/translation/segmenter";

describe("DeltaSegmenter", () => {
  it("finalizes after a quiet period and reports lag", () => {
    vi.useFakeTimers();
    let t = 0;
    const finals: [string, string][] = [];
    const s = new DeltaSegmenter(() => {}, (a, b) => finals.push([a, b]), 1000, () => t);
    s.input("최소 주문 "); s.input("수량은 1,500개");
    t = 2500;
    expect(s.lagMs()).toBe(2500);
    s.output("The MOQ is 1,500");
    expect(s.lagMs()).toBe(0);
    vi.advanceTimersByTime(1001);
    expect(finals).toEqual([["최소 주문 수량은 1,500개", "The MOQ is 1,500"]]);
    vi.useRealTimers();
  });
});
