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
 * Lines in the wrong language for this speaker (the other person's voice leaking into this mic, or a guess) are
 * dropped. Long translations are spoken in short pieces (same voice), which starts the voice sooner.
 * Same TranslationProvider interface as the other providers (one instance = counterpart → me).
 */
import { Emitter } from "@/features/video/types";
import { interpretationDebug } from "@/features/video/interpretation-debug";
import { isEchoOf, isLikelyPhantom, isLikelyVocabularyDump, isOtherLanguage, speechParts } from "./specialist-vocab";
import type { StartOptions, TranslationEvents, TranslationProvider } from "./provider-types";

const CALLS_URL = "https://api.openai.com/v1/realtime/calls";
const MAX_RETRIES = 3;
const DELAY_THRESHOLD_MS = 6000;
const HISTORY = 4;
const REQUEST_TIMEOUT_MS = 15000;
const STOP_TIMEOUT_MS = 12000;
const ECHO_WINDOW_MS = 30000;
const SPEECH_TIMEOUT_MS = 30000;
/** OpenAI speech "pcm" format: 24 kHz, 16-bit little-endian, mono. */
const PCM_RATE = 24000;

type First = { sourceLang: "ko" | "en"; translation: string };
type Full = First & { correctedSource: string };
type Pending = { first: Promise<First>; full: Promise<Full> };

type SpeechStream = { chunks: Float32Array[]; done: boolean; failed: boolean; wake: (() => void) | null };

function pcm16ToFloat(bytes: Uint8Array): Float32Array {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = new Float32Array(bytes.byteLength / 2);
  for (let i = 0; i < out.length; i++) out[i] = view.getInt16(i * 2, true) / 32768;
  return out;
}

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
  /** Scheduled pieces of translated speech (streamed PCM). */
  private sources = new Set<AudioBufferSourceNode>();
  private spokenAt = 0;
  private ended = new Set<() => void>();
  private history: { speaker: string; text: string }[] = [];
  private audioCtx: AudioContext | null = null;
  private dest: MediaStreamAudioDestinationNode | null = null;
  private echoRefs: { text: string; at: number }[] = [];
  private captionSeq = 0;
  /** Sentences recognized but not yet translated (drives the "translating" label). */
  private inFlight = 0;

  private setActivity(a: "idle" | "speaking" | "translating") {
    if (this.opts) this.ev.emit("activity", this.opts.speakerRole, a);
  }
  private doneOne() {
    this.inFlight = Math.max(0, this.inFlight - 1);
    if (!this.inFlight) this.setActivity("idle");
  }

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
        this.spokenAt = Date.now();
        this.ev.emit("state", "TRANSLATING");
        this.setActivity("speaking");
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
          if (heard.length >= 2 && !isLikelyPhantom(heard) && !this.isEcho(heard) && this.opts && !isOtherLanguage(heard, this.opts.sourceLang)) {
            this.captionSeq++;
            this.ev.emit("caption", { speakerRole: this.opts.speakerRole, sourceLang: this.opts.sourceLang, source: heard, translated: "", final: false });
          }
        }
        break;
      case "conversation.item.input_audio_transcription.completed": {
        const text = typeof ev.transcript === "string" ? ev.transcript.trim() : this.partial.trim();
        this.partial = "";
        const discard = this.discardCurrentUtterance || isLikelyVocabularyDump(text) || isLikelyPhantom(text) || this.isEcho(text)
          || (!!this.opts && isOtherLanguage(text, this.opts.sourceLang));
        this.discardCurrentUtterance = false;
        if (discard) {
          this.ev.emit("caption", null);
          this.ev.emit("state", "CONNECTED");
          this.setActivity(this.inFlight ? "translating" : "idle");
          interpretationDebug("translation", "discarded non-speech or echo", { length: text.length });
          break;
        }
        interpretationDebug("translation", "utterance recognized", { length: text.length });
        if (!text) { this.setActivity(this.inFlight ? "translating" : "idle"); break; }
        this.inFlight++;
        this.setActivity("translating");
        // Translate at once (sentences overlap); captions, transcript and voice still come out in speaking order.
        // Context for the translator: what was just heard, including sentences still being translated
        // (a trailing piece like "Serum, like that." needs the sentence right before it).
        const context = this.history.slice(-HISTORY);
        this.history.push({ speaker: this.opts?.speakerRole === "EXPORTER" ? "exporter" : "buyer", text: text.slice(-600) });
        if (this.history.length > HISTORY * 2) this.history.splice(0, this.history.length - HISTORY);
        const pending = this.translate(text, context);
        const spokenAt = this.spokenAt || Date.now();
        this.spokenAt = 0;
        this.queue = this.queue.then(() => this.process(text, pending, spokenAt)).catch(() => undefined);
        break;
      }
      case "conversation.item.input_audio_transcription.failed":
        // Speech was detected but could not be turned into text: say so instead of silently losing it.
        interpretationDebug("translation", "transcription failed");
        this.ev.emit("state", "ERROR", "말을 알아듣지 못했어요. 한 번 더 말해 주세요.");
        this.setActivity(this.inFlight ? "translating" : "idle");
        break;
      case "error":
        this.ev.emit("state", "ERROR", `${ev.error?.code ?? ""} ${ev.error?.message ?? ""}`.trim());
        break;
      default: break;
    }
  }

  /**
   * Sends one sentence for translation. The server streams two lines: the translation first (`first`), then
   * the repaired original (`full`). Captions and voice start on `first`; the transcript is saved on `full`.
   */
  private translate(text: string, context: { speaker: string; text: string }[]): Pending {
    const o = this.opts!;
    const t0 = performance.now();
    let resolveFirst!: (v: First) => void;
    const first = new Promise<First>((r) => { resolveFirst = r; });
    const full = (async () => {
      this.requests.signal.throwIfAborted();
      const res = await fetch("/api/translation/specialist/translate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        signal: AbortSignal.any([this.requests.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
        body: JSON.stringify({ meetingId: o.meetingId, text, targetLang: o.targetLang, history: context }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error?.message ?? `Translation failed (${res.status})`);
      }
      let result: Full | null = null;
      const onLine = (line: string) => {
        if (!line.trim()) return;
        const v = JSON.parse(line) as Partial<Full> & { error?: { message?: string } };
        if (v.error) throw new Error(v.error.message ?? "Translation failed");
        if (typeof v.translation === "string" && v.sourceLang) {
          resolveFirst({ sourceLang: v.sourceLang, translation: v.translation });
          if (typeof v.correctedSource === "string") result = v as Full;
        }
      };
      const reader = res.body?.getReader();
      if (reader) {
        const dec = new TextDecoder();
        let buf = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf("\n")) >= 0) { onLine(buf.slice(0, i)); buf = buf.slice(i + 1); }
        }
        onLine(buf);
      }
      if (!result) throw new Error("Translation incomplete");
      interpretationDebug("translation", "utterance translated", { ms: Math.round(performance.now() - t0) });
      return result as Full;
    })();
    // If the request fails before the first line, `first` settles through `full`.
    full.then((v) => resolveFirst(v), () => undefined);
    return { first: Promise.race([first, full]), full };
  }

  /** Emit captions, voice and saved transcript in speaking order. */
  private async process(text: string, pending: Pending, spokenAt: number) {
    const o = this.opts;
    if (!o || this.closed) return;
    const offsetMs = Math.max(0, Math.round(spokenAt - (o.clockBase ?? this.startedAt)));
    const slow = setTimeout(() => this.ev.emit("state", "DELAYED"), DELAY_THRESHOLD_MS);
    try {
      let first: First;
      try { first = await pending.first; } finally { this.doneOne(); }
      if (this.closed) return;
      // Our own voice (or the translation we played) coming back through the other side's mic: not new speech.
      if (first.translation && this.isEcho(first.translation)) {
        interpretationDebug("translation", "discarded echo after translation");
        this.ev.emit("state", "CONNECTED");
        return;
      }
      this.ev.emit("state", "CONNECTED");
      const seq = ++this.captionSeq;
      this.ev.emit("caption", { speakerRole: o.speakerRole, sourceLang: first.sourceLang, source: text, translated: first.translation, final: true });
      if (!this.stopped && first.sourceLang !== o.targetLang && first.translation) {
        // All pieces are requested at once; they play one after another, each shown as the subtitle.
        for (const part of speechParts(first.translation)) {
          const stream = this.startSpeech(part, o.targetLang);
          const show = () => this.ev.emit("subtitle", { speakerRole: o.speakerRole, text: part });
          this.playback = this.playback.then(() => this.playSpeech(stream, seq, show)).catch(() => {
            show();
            if (!this.stopped) this.ev.emit("state", "ERROR", "번역 음성을 재생하지 못했습니다. 자막과 원음을 확인해 주세요.");
            interpretationDebug("translation", "specialist speech failed");
          });
        }
      } else {
        this.ev.emit("subtitle", { speakerRole: o.speakerRole, text: first.translation || text });
      }
      let out: Full;
      try { out = await pending.full; } catch { out = { ...first, correctedSource: text }; }
      if (this.closed) return;
      const source = out.correctedSource || text;
      if (this.isEcho(source)) { interpretationDebug("translation", "discarded echo after translation"); return; }
      this.ev.emit("segment", { speakerRole: o.speakerRole, sourceLang: out.sourceLang, sourceText: source, translatedText: out.translation, offsetMs });
    } catch {
      interpretationDebug("translation", "utterance failed");
      // Keep the meeting going: show what was heard even if translation failed.
      this.ev.emit("caption", { speakerRole: o.speakerRole, sourceLang: o.sourceLang, source: text, translated: "", final: true });
      this.ev.emit("subtitle", { speakerRole: o.speakerRole, text });
      this.ev.emit("segment", { speakerRole: o.speakerRole, sourceLang: o.sourceLang, sourceText: text, translatedText: "", offsetMs });
      if (!this.stopped) this.ev.emit("state", "ERROR", "통역하지 못한 발언은 원문으로 보관합니다. 원음을 확인해 주세요.");
    } finally {
      clearTimeout(slow);
    }
  }

  /** Starts fetching speech right away; PCM arrives in pieces while earlier speech may still be playing. */
  private startSpeech(text: string, lang: "ko" | "en"): SpeechStream {
    const s: SpeechStream = { chunks: [], done: false, failed: false, wake: null };
    const kick = () => { const w = s.wake; s.wake = null; w?.(); };
    const o = this.opts!;
    void (async () => {
      try {
        const res = await fetch("/api/translation/specialist/speech", { signal: AbortSignal.any([this.speechAbort.signal, AbortSignal.timeout(SPEECH_TIMEOUT_MS)]), method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ meetingId: o.meetingId, text, lang }) });
        if (!res.ok || !res.body) throw new Error("Speech synthesis unavailable");
        const reader = res.body.getReader();
        let carry: Uint8Array | null = null;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          let bytes = value;
          if (carry) { const m = new Uint8Array(carry.length + bytes.length); m.set(carry); m.set(bytes, carry.length); bytes = m; carry = null; }
          const even = bytes.length - (bytes.length % 2);
          if (even < bytes.length) carry = bytes.slice(even);
          if (!even) continue;
          s.chunks.push(pcm16ToFloat(bytes.subarray(0, even)));
          kick();
        }
      } catch {
        s.failed = true;
      } finally {
        s.done = true;
        kick();
      }
    })();
    return s;
  }

  /** Plays a speech stream from its first piece; resolves when the last piece has finished. */
  private async playSpeech(s: SpeechStream, seq: number, onStart?: () => void) {
    const ctx = this.audioCtx;
    if (this.stopped || !ctx || !this.dest) return;
    let at = 0;
    let played = false;
    let last: AudioBufferSourceNode | null = null;
    let next = 0;
    for (;;) {
      // Group small network pieces (~0.1 s) to avoid clicks between them.
      const ready = s.chunks.slice(next);
      const samples = ready.reduce((n, c) => n + c.length, 0);
      if (samples && (samples >= PCM_RATE / 10 || s.done)) {
        next = s.chunks.length;
        const buf = ctx.createBuffer(1, samples, PCM_RATE);
        const ch = buf.getChannelData(0);
        let off = 0;
        for (const c of ready) { ch.set(c, off); off += c.length; }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.dest);
        at = Math.max(at, ctx.currentTime + 0.03);
        src.start(at);
        at += buf.duration;
        this.sources.add(src);
        src.onended = () => { this.sources.delete(src); this.ended.forEach((f) => f()); };
        last = src;
        if (!played) onStart?.();
        played = true;
      }
      if (this.stopped) return;
      if (s.done && next >= s.chunks.length) break;
      await new Promise<void>((r) => { s.wake = r; });
    }
    if (s.failed && !played) throw new Error("Speech failed");
    // Wait for the last piece to finish (stop() releases this wait too).
    const tail = last;
    if (tail) await new Promise<void>((r) => {
      const check = () => { if (!this.sources.has(tail) || this.stopped) { this.ended.delete(check); r(); } };
      this.ended.add(check);
      check();
    });
    // Clear the overlay only if nothing newer is showing.
    if (!this.stopped && this.captionSeq === seq) this.ev.emit("caption", null);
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
    for (const src of this.sources) { try { src.stop(); } catch { /* already ended */ } }
    this.sources.clear();
    [...this.ended].forEach((f) => f());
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
