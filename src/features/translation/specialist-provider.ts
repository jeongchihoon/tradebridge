"use client";
/**
 * Specialist (accuracy-first) interpreting for cosmetics B2B meetings:
 *   counterpart's ORIGINAL mic track
 *     → OpenAI realtime TRANSCRIPTION (WebRTC), kept separate from the translation glossary
 *     → per-utterance translation (/api/translation/specialist/translate: interpreter instruction, glossary,
 *       recent context, mis-hearing repair, numbers kept exactly)
 *     → speech synthesis (/api/translation/specialist/speech), played LOCALLY only.
 * Slower than gpt-realtime-translate (translation starts after the speaker pauses) but domain-accurate.
 * Speed: the recognized text shows while it is being heard, the translation shows as soon as it arrives, and the
 * voice follows; speech generation never holds up the next utterance's translation.
 * Phantoms: fillers / invented "subtitle credit" lines and echoes of the counterpart device's own translated
 * voice (picked up by their mic) are dropped before translation.
 * The spoken language is detected per utterance, so either side may speak Korean or English.
 * Same TranslationProvider interface as the other providers (one instance = counterpart → me).
 */
import { Emitter } from "@/features/video/types";
import { interpretationDebug } from "@/features/video/interpretation-debug";
import { isEchoOf, isLikelyPhantom, isLikelyVocabularyDump } from "./specialist-vocab";
import type { StartOptions, TranslationEvents, TranslationProvider } from "./provider-types";

const CALLS_URL = "https://api.openai.com/v1/realtime/calls";
const MAX_RETRIES = 3;
const DELAY_THRESHOLD_MS = 6000;
const HISTORY = 4;
const REQUEST_TIMEOUT_MS = 15000;
const STOP_TIMEOUT_MS = 12000;
const ECHO_WINDOW_MS = 30000;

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
  private requests = new AbortController();
  private speechAbort = new AbortController();
  private partial = "";
  private discardCurrentUtterance = false;
  private queue: Promise<void> = Promise.resolve();
  private playback: Promise<void> = Promise.resolve();
  private playingSource: AudioBufferSourceNode | null = null;
  private history: { speaker: string; text: string }[] = [];
  private audioCtx: AudioContext | null = null;
  private dest: MediaStreamAudioDestinationNode | null = null;
  private echoRefs: { text: string; at: number }[] = [];
  private captionSeq = 0;

  addEchoReference(text: string) {
    const now = Date.now();
    this.echoRefs = [...this.echoRefs.filter((r) => now - r.at < ECHO_WINDOW_MS), { text, at: now }].slice(-12);
  }
  private isEcho(text: string) {
    const now = Date.now();
    return isEchoOf(text, this.echoRefs.filter((r) => now - r.at < ECHO_WINDOW_MS).map((r) => r.text));
  }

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
    switch (ev.type) {
      case "input_audio_buffer.speech_started":
        this.partial = "";
        this.discardCurrentUtterance = false;
        if (!this.playingSource) this.ev.emit("caption", null);
        this.ev.emit("state", "TRANSLATING");
        break;
      case "conversation.item.input_audio_transcription.delta":
        if (typeof ev.delta === "string" && ev.delta) {
          this.partial += ev.delta;
          if (isLikelyVocabularyDump(this.partial)) {
            this.discardCurrentUtterance = true;
            this.ev.emit("caption", null);
            return;
          }
          if (this.discardCurrentUtterance) return;
          // Show what is being heard right away (translation follows when the speaker pauses).
          const heard = this.partial.trim();
          if (heard.length >= 2 && !isLikelyPhantom(heard) && !this.isEcho(heard) && this.opts) {
            this.captionSeq++;
            this.ev.emit("caption", { speakerRole: this.opts.speakerRole, sourceLang: this.opts.sourceLang, source: heard, translated: "", final: false });
          }
        }
        break;
      case "conversation.item.input_audio_transcription.completed": {
        const text = typeof ev.transcript === "string" ? ev.transcript.trim() : this.partial.trim();
        this.partial = "";
        const discard = this.discardCurrentUtterance || isLikelyVocabularyDump(text) || isLikelyPhantom(text) || this.isEcho(text);
        this.discardCurrentUtterance = false;
        if (discard) {
          this.ev.emit("caption", null);
          this.ev.emit("state", "CONNECTED");
          interpretationDebug("translation", "discarded non-speech or echo", { length: text.length });
          break;
        }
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

  /** Keep translated captions, saved transcript and speech in the same playback order. */
  private async process(text: string) {
    const o = this.opts;
    if (!o || this.closed) return;
    const t0 = performance.now();
    const slow = setTimeout(() => this.ev.emit("state", "DELAYED"), DELAY_THRESHOLD_MS);
    try {
      this.requests.signal.throwIfAborted();
      const res = await fetch("/api/translation/specialist/translate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        signal: AbortSignal.any([this.requests.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
        body: JSON.stringify({ meetingId: o.meetingId, text, targetLang: o.targetLang, history: this.history.slice(-HISTORY) }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? `Translation failed (${res.status})`);
      if (this.closed) return;
      const out = json as { sourceLang: "ko" | "en"; correctedSource: string; translation: string };
      interpretationDebug("translation", "utterance translated", { ms: Math.round(performance.now() - t0), sourceLang: out.sourceLang });
      this.history.push({ speaker: o.speakerRole === "EXPORTER" ? "exporter" : "buyer", text: (out.correctedSource || text).slice(-600) });
      if (this.history.length > HISTORY * 2) this.history.splice(0, this.history.length - HISTORY);
      this.ev.emit("state", "CONNECTED");
      // Caption and transcript immediately; the voice follows in order without blocking the next utterance.
      const seq = ++this.captionSeq;
      this.ev.emit("caption", { speakerRole: o.speakerRole, sourceLang: out.sourceLang, source: out.correctedSource || text, translated: out.translation, final: true });
      this.ev.emit("segment", { speakerRole: o.speakerRole, sourceLang: out.sourceLang, sourceText: out.correctedSource || text, translatedText: out.translation, offsetMs: Date.now() - this.startedAt });
      if (!this.stopped && out.sourceLang !== o.targetLang && out.translation) {
        const ready = this.prepareSpeech(out.translation, o.targetLang);
        ready.catch(() => undefined);
        this.playback = this.playback.then(async () => this.playSpeech(await ready, seq)).catch(() => {
          if (!this.stopped) this.ev.emit("state", "ERROR", "번역 음성을 재생하지 못했습니다. 자막과 원음을 확인해 주세요.");
          interpretationDebug("translation", "specialist speech failed");
        });
      }
    } catch {
      interpretationDebug("translation", "utterance failed");
      // Keep the meeting going: show what was heard even if translation failed.
      this.ev.emit("caption", { speakerRole: o.speakerRole, sourceLang: o.sourceLang, source: text, translated: "", final: true });
      this.ev.emit("segment", { speakerRole: o.speakerRole, sourceLang: o.sourceLang, sourceText: text, translatedText: "", offsetMs: Date.now() - this.startedAt });
      if (!this.stopped) this.ev.emit("state", "ERROR", "통역하지 못한 발언은 원문으로 보관합니다. 원음을 확인해 주세요.");
    } finally {
      clearTimeout(slow);
    }
  }

  private async prepareSpeech(text: string, lang: "ko" | "en") {
    const o = this.opts;
    if (!o || this.stopped || !this.audioCtx) throw new Error("Speech is unavailable");
    const res = await fetch("/api/translation/specialist/speech", { signal: AbortSignal.any([this.speechAbort.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]), method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ meetingId: o.meetingId, text, lang }) });
    if (this.stopped) throw new Error("Speech was stopped");
    if (!res.ok) throw new Error("Speech synthesis unavailable");
    return this.audioCtx.decodeAudioData(await res.arrayBuffer());
  }

  private async playSpeech(buffer: AudioBuffer, seq: number) {
    if (this.stopped || !this.audioCtx || !this.dest) return;
    await new Promise<void>((resolve) => {
      const src = this.audioCtx!.createBufferSource();
      src.buffer = buffer;
      src.connect(this.dest!);
      this.playingSource = src;
      src.onended = () => {
        if (this.playingSource === src) {
          this.playingSource = null;
          // Clear the overlay only if nothing newer is showing.
          if (this.captionSeq === seq) this.ev.emit("caption", null);
        }
        resolve();
      };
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
    this.speechAbort.abort();
    try { this.playingSource?.stop(); } catch { /* already ended */ }
    this.playingSource = null;
    // Drain recognized utterances before clearing listeners. If the service stalls,
    // abort outstanding requests and let each queued utterance emit its original text.
    const deadline = setTimeout(() => this.requests.abort(), STOP_TIMEOUT_MS);
    try { await this.queue; await this.playback; } finally { clearTimeout(deadline); }
    this.requests.abort();
    this.closed = true;
    void this.audioCtx?.close();
    this.audioCtx = null; this.dest = null;
    this.ev.emit("state", "DISABLED");
    this.ev.clear();
  }
}
