"use client";
/**
 * DEMO interpretation: replays the predefined KO↔EN scenario as streaming captions.
 * Optional translated "voice" uses the browser's built-in speechSynthesis (local TTS, no API).
 * This is a simulation — no speech recognition or translation is performed.
 */
import { Emitter } from "@/features/video/types";
import { DEMO_SCENARIO, type ScenarioLine } from "@/lib/demo/scenario";
import type { Locale } from "@/types/domain";
import type { StartOptions, TranslationEvents, TranslationProvider } from "./provider-types";

export class DemoScenarioTranslationProvider implements TranslationProvider {
  readonly kind = "DEMO_SCENARIO" as const;
  private ev = new Emitter<TranslationEvents>();
  private timers: ReturnType<typeof setTimeout>[] = [];
  private stopped = false;
  private startedAt = 0;
  public ttsVolume = 0.8;
  public ttsEnabled = true;
  constructor(private myLang: Locale, private lines: ScenarioLine[] = DEMO_SCENARIO, private speed = 1) {}

  on<K extends keyof TranslationEvents>(e: K, cb: TranslationEvents[K]) { return this.ev.on(e, cb); }

  async start(_o: StartOptions) {
    this.stopped = false;
    this.startedAt = Date.now();
    this.ev.emit("state", "CONNECTING");
    this.later(() => this.ev.emit("state", "CONNECTED"), 400);
    let t = 900;
    for (const line of this.lines) {
      const typeMs = Math.min(1800, 30 * line.source.length) / this.speed;
      const at = t;
      this.later(() => { this.ev.emit("state", "TRANSLATING"); this.ev.emit("activity", line.speaker, "speaking"); }, at);
      this.later(() => this.ev.emit("activity", line.speaker, "translating"), at + typeMs * 0.8);
      // stream source then translation as deltas
      const steps = 6;
      for (let i = 1; i <= steps; i++) {
        this.later(() => this.ev.emit("caption", {
          speakerRole: line.speaker, sourceLang: line.lang,
          source: line.source.slice(0, Math.ceil((line.source.length * i) / steps)),
          translated: i > 2 ? line.translated.slice(0, Math.ceil((line.translated.length * (i - 2)) / (steps - 2))) : "",
          final: false,
        }), at + (typeMs * i) / steps);
      }
      this.later(() => {
        this.ev.emit("caption", { speakerRole: line.speaker, sourceLang: line.lang, source: line.source, translated: line.translated, final: true });
        this.ev.emit("activity", line.speaker, "idle");
        this.ev.emit("subtitle", { speakerRole: line.speaker, text: line.translated });
        this.ev.emit("segment", { speakerRole: line.speaker, sourceLang: line.lang, sourceText: line.source, translatedText: line.translated, offsetMs: Date.now() - this.startedAt });
        this.speak(line);
        this.ev.emit("state", "CONNECTED");
      }, at + typeMs + 200);
      t = at + typeMs + 200 + line.pauseMs / this.speed;
    }
    this.later(() => this.ev.emit("state", "DISCONNECTED", "scenario-finished"), t + 300);
  }

  async stop() {
    this.stopped = true;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    this.ev.emit("state", "DISABLED");
    this.ev.clear();
  }

  private speak(line: ScenarioLine) {
    // Only the counterpart's speech is voiced, in MY language (never my own words).
    const targetLang: Locale = line.lang === "ko" ? "en" : "ko";
    if (!this.ttsEnabled || targetLang !== this.myLang || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(line.translated);
    u.lang = targetLang === "ko" ? "ko-KR" : "en-US";
    u.volume = this.ttsVolume;
    window.speechSynthesis.speak(u);
  }

  private later(fn: () => void, ms: number) { this.timers.push(setTimeout(() => { if (!this.stopped) fn(); }, ms)); }
}
