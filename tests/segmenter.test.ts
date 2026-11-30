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

  it.each(["input", "output"] as const)("keeps a delayed %s counterpart in the same segment", (first) => {
    vi.useFakeTimers();
    try {
      const onFinal = vi.fn();
      const s = new DeltaSegmenter(() => {}, onFinal);
      const second = first === "input" ? "output" : "input";
      const text = { input: "천오백 개", output: "1,500 units" };
      s[first](text[first]);
      vi.advanceTimersByTime(2400);
      expect(onFinal).not.toHaveBeenCalled();
      s[second](text[second]);
      vi.advanceTimersByTime(1199);
      expect(onFinal).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(onFinal).toHaveBeenCalledExactlyOnceWith(text.input, text.output);
    } finally {
      vi.useRealTimers();
    }
  });
});
