"use client";
/**
 * Specialist (accuracy-first) interpreting for cosmetics B2B meetings:
 *   counterpart's ORIGINAL mic track
 *     → OpenAI realtime TRANSCRIPTION (WebRTC) primed with cosmetics/trade + meeting vocabulary
 *     → per-utterance translation (/api/translation/specialist/translate: interpreter instruction, glossary,
 *       recent context, mis-hearing repair, numbers kept exactly)
 *     → speech synthesis (/api/translation/specialist/speech), played LOCALLY only.
 * Slower than gpt-realtime-translate (translation starts after the speaker pauses) but domain-accurate.
 * The spoken language is detected per utterance, so either side may speak Korean or English.
 * Same TranslationProvider interface as the other providers (one instance = counterpart → me).
 */
import { Emitter } from "@/features/video/types";
import { interpretationDebug } from "@/features/video/interpretation-debug";
import type { StartOptions, TranslationEvents, TranslationProvider } from "./provider-types";

const CALLS_URL = "https://api.openai.com/v1/realtime/calls";
const MAX_RETRIES = 3;
const DELAY_THRESHOLD_MS = 6000;
const HISTORY = 4;

export class SpecialistInterpretingProvider implements TranslationProvider {
  readonly kind = "PIPELINE_ASR_MT_TTS" as const;
  private ev = new Emitter<TranslationEvents>();
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private opts: StartOptions | null = null;
  private retries = 0;
  private stopped = false;
  /** Set after the final utterance has drained; stop() still lets the last one be translated and saved. */
  private closed = false;
  private startedAt = 0;
  private abort = new AbortController();
  private partial = "";
  private queue: Promise<void> = Promise.resolve();
  private playback: Promise<void> = Promise.resolve();
  private history: { speaker: string; text: string }[] = [];
  private audioCtx: AudioContext | null = null;
  private dest: MediaStreamAudioDestinationNode | null = null;

  on<K extends keyof TranslationEvents>(e: K, cb: TranslationEvents[K]) { return this.ev.on(e, cb); }

  async start(o: StartOptions) {
    if (!o.inputTrack) { this.ev.emit("state", "ERROR", "Counterpart audio track not available yet"); return; }
    this.opts = o;
    this.stopped = false;
    this.closed = false;
    this.startedAt = Date.now();
    // Translated speech goes through a local-only stream (never published, never re-translated).
    this.audioCtx = new AudioContext();
    void this.audioCtx.resume();
    this.dest = this.audioCtx.createMediaStreamDestination();
    this.ev.emit("audio", this.dest.stream.getAudioTracks()[0]);
    await this.connect();
  }

  private async connect() {
    const o = this.opts!;
    const signal = this.abort.signal;
    this.ev.emit("state", this.retries ? "RECONNECTING" : "CONNECTING");
    try {
      const res = await fetch("/api/translation/specialist/session", { signal, method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ meetingId: o.meetingId }) });
      const json = await res.json().catch(() => null);
      interpretationDebug("translation", "specialist session", { status: res.status });
      if (!res.ok) throw new Error(json?.error?.message ?? `Interpretation session failed (${res.status})`);
      if (signal.aborted) return;
      const pc = new RTCPeerConnection();
      this.pc = pc;
      pc.onconnectionstatechange = () => {
        if (this.stopped || this.pc !== pc) return;
        if (pc.connectionState === "connected") { this.retries = 0; this.ev.emit("state", "CONNECTED"); }
        if (pc.connectionState === "failed" || pc.connectionState === "disconnected") void this.retry(`peer ${pc.connectionState}`);
      };
      const dc = pc.createDataChannel("oai-events");
      this.dc = dc;
      dc.onmessage = (m) => this.onEvent(m.data);
      pc.addTrack(o.inputTrack!.clone()); // clone: stopping ours never stops LiveKit's track
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const sdpRes = await fetch(CALLS_URL, { signal, method: "POST", body: offer.sdp, headers: { Authorization: `Bearer ${json.clientSecret}`, "Content-Type": "application/sdp" } });
      if (!sdpRes.ok) throw new Error(`SDP exchange failed (${sdpRes.status})`);
      await pc.setRemoteDescription({ type: "answer", sdp: await sdpRes.text() });
    } catch (e) {
      if (!signal.aborted) await this.retry((e as Error).message);
    }
  }

  private onEvent(raw: string) {
    let ev: { type?: string; delta?: unknown; transcript?: unknown; error?: { code?: string; message?: string } };
    try { ev = JSON.parse(raw); } catch { return; }
    if (!ev || typeof ev.type !== "string") return;
    const o = this.opts!;
    switch (ev.type) {
      case "input_audio_buffer.speech_started":
        this.partial = "";
        this.ev.emit("state", "TRANSLATING");
        break;
      case "conversation.item.input_audio_transcription.delta":
        if (typeof ev.delta === "string" && ev.delta) {
          this.partial += ev.delta;
          this.ev.emit("caption", { speakerRole: o.speakerRole, sourceLang: o.sourceLang, source: this.partial, translated: "…", final: false });
        }
        break;
      case "conversation.item.input_audio_transcription.completed": {
        const text = typeof ev.transcript === "string" ? ev.transcript.trim() : this.partial.trim();
        this.partial = "";
        interpretationDebug("translation", "utterance recognized", { length: text.length });
        if (text) this.queue = this.queue.then(() => this.process(text)).catch(() => undefined);
        break;
      }
      case "error":
        this.ev.emit("state", "ERROR", `${ev.error?.code ?? ""} ${ev.error?.message ?? ""}`.trim());
        break;
      default: break;
    }
  }

  /** Utterances are processed in order so captions, saved transcript and speech stay in sequence. */
  private async process(text: string) {
    const o = this.opts;
    if (!o || this.closed) return;
    const t0 = performance.now();
    const slow = setTimeout(() => this.ev.emit("state", "DELAYED"), DELAY_THRESHOLD_MS);
    try {
      const res = await fetch("/api/translation/specialist/translate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meetingId: o.meetingId, text, targetLang: o.targetLang, history: this.history.slice(-HISTORY) }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? `Translation failed (${res.status})`);
      if (this.closed) return;
      const out = json as { sourceLang: "ko" | "en"; correctedSource: string; translation: string };
      interpretationDebug("translation", "utterance translated", { ms: Math.round(performance.now() - t0), sourceLang: out.sourceLang });
      this.ev.emit("caption", { speakerRole: o.speakerRole, sourceLang: out.sourceLang, source: out.correctedSource, translated: out.translation, final: true });
      this.ev.emit("segment", { speakerRole: o.speakerRole, sourceLang: out.sourceLang, sourceText: out.correctedSource || text, translatedText: out.translation, offsetMs: Date.now() - this.startedAt });
      this.history.push({ speaker: o.speakerRole === "EXPORTER" ? "exporter" : "buyer", text: out.correctedSource || text });
      if (this.history.length > HISTORY * 2) this.history.splice(0, this.history.length - HISTORY);
      this.ev.emit("state", "CONNECTED");
      if (!this.stopped && out.sourceLang !== o.targetLang && out.translation) this.playback = this.playback.then(() => this.speak(out.translation, o.targetLang)).catch(() => undefined);
    } catch (e) {
      interpretationDebug("translation", "utterance failed", { message: (e as Error).message });
      // Keep the meeting going: show what was heard even if translation failed.
      this.ev.emit("caption", { speakerRole: o.speakerRole, sourceLang: o.sourceLang, source: text, translated: "", final: true });
    } finally {
      clearTimeout(slow);
    }
  }

  private async speak(text: string, lang: "ko" | "en") {
    const o = this.opts;
    if (!o || this.stopped || !this.audioCtx || !this.dest) return;
    const res = await fetch("/api/translation/specialist/speech", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ meetingId: o.meetingId, text, lang }) });
    if (!res.ok || this.stopped) return;
    const buf = await this.audioCtx.decodeAudioData(await res.arrayBuffer());
    if (this.stopped) return;
    await new Promise<void>((resolve) => {
      const src = this.audioCtx!.createBufferSource();
      src.buffer = buf;
      src.connect(this.dest!);
      src.onended = () => resolve();
      src.start();
    });
  }

  private async retry(reason: string) {
    this.abort.abort();
    this.teardownPeer();
    if (this.stopped) return;
    if (this.retries >= MAX_RETRIES) { this.ev.emit("state", "ERROR", reason); return; }
    this.retries++;
    this.ev.emit("state", "RECONNECTING", reason);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** this.retries));
    if (!this.stopped) { this.abort = new AbortController(); await this.connect(); }
  }

  private teardownPeer() {
    if (this.pc) this.pc.onconnectionstatechange = null;
    if (this.dc) this.dc.onmessage = null;
    this.dc?.close();
    this.pc?.getSenders().forEach((s) => s.track?.stop());
    this.pc?.close();
    this.dc = null; this.pc = null;
  }

  async stop() {
    this.stopped = true;
    this.abort.abort();
    this.teardownPeer();
    await Promise.race([this.queue, new Promise((r) => setTimeout(r, 4000))]); // let the last utterance be saved
    this.closed = true;
    void this.audioCtx?.close();
    this.audioCtx = null; this.dest = null;
    this.ev.emit("state", "DISABLED");
    this.ev.clear();
  }
}
