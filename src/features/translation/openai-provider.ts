"use client";
/**
 * LIVE interpretation with OpenAI Realtime Translation (gpt-realtime-translate) over WebRTC.
 * Per OpenAI docs (developers.openai.com/api/docs/guides/realtime-translation):
 *   1. server mints a client secret: POST /v1/realtime/translations/client_secrets
 *      body { session: { model, audio: { input: { transcription, noise_reduction }, output: { language } } } }
 *   2. browser: RTCPeerConnection + data channel "oai-events", add the INPUT audio track,
 *      POST offer SDP to /v1/realtime/translations/calls (Bearer client secret, application/sdp)
 *   3. translated audio arrives as a remote track; transcripts arrive as
 *      session.input_transcript.delta / session.output_transcript.delta events.
 * The model does NOT accept custom prompts or glossaries; domain accuracy is enforced by the
 * separate verification pipeline (src/features/translation/verify.ts).
 *
 * One instance = one direction: counterpart's ORIGINAL mic track → my language.
 * The translated track is only played locally (never published to LiveKit, never fed back).
 * VERIFICATION: requires OPENAI_API_KEY (not verified without keys).
 */
import { Emitter } from "@/features/video/types";
import type { StartOptions, TranslationEvents, TranslationProvider } from "./provider-types";
import { DeltaSegmenter } from "./segmenter";

const CALLS_URL = "https://api.openai.com/v1/realtime/translations/calls";
const MAX_RETRIES = 3;
const DELAY_THRESHOLD_MS = 3500;

export class OpenAIRealtimeTranslationProvider implements TranslationProvider {
  readonly kind = "OPENAI_REALTIME_TRANSLATE" as const;
  private ev = new Emitter<TranslationEvents>();
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private seg: DeltaSegmenter | null = null;
  private lagTimer: ReturnType<typeof setInterval> | null = null;
  private opts: StartOptions | null = null;
  private retries = 0;
  private stopped = false;
  private startedAt = 0;

  on<K extends keyof TranslationEvents>(e: K, cb: TranslationEvents[K]) { return this.ev.on(e, cb); }

  async start(o: StartOptions) {
    if (!o.inputTrack) { this.ev.emit("state", "ERROR", "Counterpart audio track not available yet"); return; }
    this.opts = o;
    this.stopped = false;
    this.startedAt = Date.now();
    this.seg = new DeltaSegmenter(
      (source, translated) => this.ev.emit("caption", { speakerRole: o.speakerRole, sourceLang: o.sourceLang, source, translated, final: false }),
      (source, translated) => {
        this.ev.emit("caption", { speakerRole: o.speakerRole, sourceLang: o.sourceLang, source, translated, final: true });
        if (source) this.ev.emit("segment", { speakerRole: o.speakerRole, sourceLang: o.sourceLang, sourceText: source, translatedText: translated, offsetMs: Date.now() - this.startedAt });
      },
    );
    this.lagTimer = setInterval(() => { if (this.seg && this.seg.lagMs() > DELAY_THRESHOLD_MS) this.ev.emit("state", "DELAYED"); }, 1000);
    await this.connect();
  }

  private async connect() {
    const o = this.opts!;
    this.ev.emit("state", this.retries ? "RECONNECTING" : "CONNECTING");
    try {
      const res = await fetch("/api/translation/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ meetingId: o.meetingId, targetLang: o.targetLang }) });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? `Translation session failed (${res.status})`);
      const secret: string = json.clientSecret;

      const pc = new RTCPeerConnection();
      this.pc = pc;
      pc.ontrack = (e) => { if (e.track.kind === "audio") this.ev.emit("audio", e.track); };
      pc.onconnectionstatechange = () => {
        if (this.stopped) return;
        if (pc.connectionState === "connected") { this.retries = 0; this.ev.emit("state", "CONNECTED"); }
        if (pc.connectionState === "failed" || pc.connectionState === "disconnected") void this.retry(`peer ${pc.connectionState}`);
      };
      const dc = pc.createDataChannel("oai-events");
      this.dc = dc;
      dc.onmessage = (m) => this.onEvent(m.data);
      // Only the counterpart's ORIGINAL track is sent. We clone it so stopping our sender never stops LiveKit's track.
      pc.addTrack(o.inputTrack!.clone());
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const sdpRes = await fetch(CALLS_URL, { method: "POST", body: offer.sdp, headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/sdp" } });
      if (!sdpRes.ok) throw new Error(`SDP exchange failed (${sdpRes.status})`);
      await pc.setRemoteDescription({ type: "answer", sdp: await sdpRes.text() });
    } catch (e) {
      await this.retry((e as Error).message);
    }
  }

  private onEvent(raw: string) {
    let ev: { type?: string; delta?: string; error?: { code?: string; message?: string } };
    try { ev = JSON.parse(raw); } catch { return; }
    switch (ev.type) {
      case "session.input_transcript.delta": this.ev.emit("state", "TRANSLATING"); this.seg?.input(ev.delta ?? ""); break;
      case "session.output_transcript.delta": this.ev.emit("state", "TRANSLATING"); this.seg?.output(ev.delta ?? ""); break;
      case "session.closed": this.seg?.flush(); this.ev.emit("state", "DISCONNECTED"); break;
      case "error": this.ev.emit("state", "ERROR", `${ev.error?.code ?? ""} ${ev.error?.message ?? ""}`.trim()); break;
      default: break;
    }
  }

  private async retry(reason: string) {
    this.teardownPeer();
    if (this.stopped) return;
    if (this.retries >= MAX_RETRIES) { this.ev.emit("state", "ERROR", reason); return; }
    this.retries++;
    this.ev.emit("state", "RECONNECTING", reason);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** this.retries));
    if (!this.stopped) await this.connect();
  }

  private teardownPeer() {
    try { if (this.dc?.readyState === "open") this.dc.send(JSON.stringify({ type: "session.close" })); } catch { /* ignore */ }
    this.dc?.close();
    this.pc?.getSenders().forEach((s) => s.track?.stop()); // stops only our clone
    this.pc?.close();
    this.dc = null; this.pc = null;
  }

  async stop() {
    this.stopped = true;
    this.seg?.flush();
    this.seg?.dispose();
    if (this.lagTimer) clearInterval(this.lagTimer);
    this.teardownPeer();
    this.ev.emit("state", "DISABLED");
    this.ev.clear();
  }
}
