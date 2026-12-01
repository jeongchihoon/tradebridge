import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpecialistInterpretingProvider } from "@/features/translation/specialist-provider";
import type { StartOptions } from "@/features/translation/provider-types";

vi.mock("@/features/video/interpretation-debug", () => ({ interpretationDebug: vi.fn() }));

class Peer {
  static last: Peer;
  channel = { onmessage: null as ((event: { data: string }) => void) | null, close: vi.fn() };
  onconnectionstatechange = null;
  createDataChannel() { return this.channel; }
  addTrack() {}
  async createOffer() { return { sdp: "offer" }; }
  async setLocalDescription() {}
  async setRemoteDescription() {}
  getSenders() { return []; }
  close() {}
  constructor() { Peer.last = this; }
}

class Audio {
  static started = 0;
  currentTime = 0;
  createBuffer(_ch: number, length: number, rate: number) { return { duration: length / rate, getChannelData: () => new Float32Array(length) }; }
  async resume() {}
  async close() {}
  createMediaStreamDestination() { return { stream: { getAudioTracks: () => [{}] } }; }
  async decodeAudioData() { return {}; }
  createBufferSource() {
    const source = { buffer: null, connect() {}, onended: null as (() => void) | null, start() { Audio.started++; queueMicrotask(() => source.onended?.()); } };
    return source;
  }
}

const options = { meetingId: "meeting", sourceLang: "ko", targetLang: "en", speakerRole: "EXPORTER", inputTrack: { clone: () => ({}) } } as unknown as StartOptions;
const translated = () => Response.json({ sourceLang: "ko", correctedSource: "세럼은 1,500개입니다.", translation: "There are 1,500 units of serum." });
const emit = (type: string, extra: Record<string, unknown> = {}) => Peer.last.channel.onmessage?.({ data: JSON.stringify({ type, ...extra }) });
const recognize = (text = "세럼은 1,500개입니다.") => emit("conversation.item.input_audio_transcription.completed", { transcript: text });
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

function setup(translate: (init?: RequestInit) => Promise<Response> = async () => translated(), speech: () => Promise<Response> = async () => new Response(new Uint8Array([1, 2]))) {
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/session")) return Response.json({ clientSecret: "test-secret" });
    if (url.endsWith("/translate")) return translate(init);
    if (url.endsWith("/speech")) return speech();
    return new Response("answer");
  });
  vi.stubGlobal("fetch", fetcher);
  return { provider: new SpecialistInterpretingProvider(), fetcher };
}

describe("specialist interpreting reliability", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("RTCPeerConnection", Peer);
    vi.stubGlobal("AudioContext", Audio);
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("keeps the last transcript when translation takes longer than four seconds during stop", async () => {
    let release!: (response: Response) => void;
    const { provider } = setup(() => new Promise((resolve) => { release = resolve; }));
    const segment = vi.fn();
    provider.on("segment", segment);
    await provider.start(options);
    recognize();
    await settle();
    const stopping = provider.stop();
    await vi.advanceTimersByTimeAsync(4500);
    release(translated());
    await settle();
    await stopping;
    expect(segment).toHaveBeenCalledOnce();
    expect(segment.mock.calls[0][0].translatedText).toContain("1,500");
  });

  it("preserves recognized text for storage and reports a translation failure", async () => {
    const { provider } = setup(async () => new Response("unavailable", { status: 503 }));
    const segment = vi.fn();
    const state = vi.fn();
    provider.on("segment", segment);
    provider.on("state", state);
    await provider.start(options);
    recognize();
    await settle();
    expect(segment).toHaveBeenCalledWith(expect.objectContaining({ sourceText: "세럼은 1,500개입니다.", translatedText: "" }));
    expect(state).toHaveBeenCalledWith("ERROR", expect.any(String));
    await provider.stop();
  });

  it("reports a speech failure while retaining the translated transcript", async () => {
    const { provider } = setup(undefined, async () => new Response("unavailable", { status: 503 }));
    const segment = vi.fn();
    const state = vi.fn();
    provider.on("segment", segment);
    provider.on("state", state);
    await provider.start(options);
    recognize();
    await settle();
    expect(segment).toHaveBeenCalledOnce();
    expect(state).toHaveBeenCalledWith("ERROR", expect.any(String));
    await provider.stop();
  });

  it("bounds shutdown and saves queued original utterances when the translator stalls", async () => {
    const { provider, fetcher } = setup((init) => new Promise((_, reject) => {
      init!.signal!.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    }));
    const segment = vi.fn();
    provider.on("segment", segment);
    await provider.start(options);
    recognize("첫 번째 발언입니다.");
    await settle();
    recognize("두 번째 발언입니다.");
    const stopping = provider.stop();
    await vi.advanceTimersByTimeAsync(12001);
    await stopping;
    expect(segment.mock.calls.map(([s]) => s.sourceText)).toEqual(["첫 번째 발언입니다.", "두 번째 발언입니다."]);
    expect(segment.mock.calls.every(([s]) => s.translatedText === "")).toBe(true);
    // Sentences are translated as soon as they are recognized (overlapping), but still saved in speaking order.
    expect(fetcher.mock.calls.filter(([url]) => url.endsWith("/translate"))).toHaveLength(2);
  });

  it("continues with the next utterance after a failed translation", async () => {
    let calls = 0;
    const { provider } = setup(async () => ++calls === 1 ? new Response("unavailable", { status: 503 }) : translated());
    const segment = vi.fn();
    provider.on("segment", segment);
    await provider.start(options);
    recognize("첫 번째 발언입니다.");
    await settle();
    recognize();
    await settle();
    expect(segment.mock.calls.map(([s]) => s.translatedText)).toEqual(["", "There are 1,500 units of serum."]);
    await provider.stop();
  });

  it("keeps recent context within the translation API's per-entry limit", async () => {
    const long = "가".repeat(650);
    const { provider, fetcher } = setup(async () => Response.json({ sourceLang: "ko", correctedSource: long, translation: "A long utterance." }));
    await provider.start(options);
    recognize(long);
    await settle();
    recognize("다음 문장입니다.");
    await settle();
    const calls = fetcher.mock.calls as unknown as [string, RequestInit][];
    const second = calls.filter(([url]) => url.endsWith("/translate"))[1];
    const input = JSON.parse(second[1].body as string);
    expect(input.history[0].text.length).toBeLessThanOrEqual(600);
    await provider.stop();
  });

  it("starts the translated voice from streamed audio", async () => {
    Audio.started = 0;
    const { provider, fetcher } = setup(undefined, async () => new Response(new Uint8Array(4800 * 2)));
    await provider.start(options);
    recognize();
    await settle(); await vi.advanceTimersByTimeAsync(10); await settle();
    expect(fetcher.mock.calls.some(([url]) => url.endsWith("/speech"))).toBe(true);
    expect(Audio.started).toBeGreaterThan(0);
    await provider.stop();
  });

  it("ignores our own words coming back through the other side's microphone", async () => {
    const { provider, fetcher } = setup();
    const segment = vi.fn();
    provider.on("segment", segment);
    await provider.start(options);
    provider.addEchoReference("We can ship the serum by the end of March.");
    recognize("we can ship the serum by the end of March");
    await settle();
    expect(segment).not.toHaveBeenCalled();
    expect(fetcher.mock.calls.some(([url]) => url.endsWith("/translate"))).toBe(false);
    recognize();
    await settle();
    expect(segment).toHaveBeenCalledOnce();
    await provider.stop();
  });
});

describe("translator context", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("RTCPeerConnection", Peer);
    vi.stubGlobal("AudioContext", Audio);
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("sends the previous sentence even while it is still being translated", async () => {
    // Real case 2026-12-01: "Serum liked dat." was translated without "...toners or cream essence." before it.
    const { provider, fetcher } = setup(() => new Promise(() => undefined));
    await provider.start(options);
    recognize("저희는 토너나 크림, 에센스를 팔고 있습니다.");
    recognize("세럼 같은 거요.");
    await settle();
    const bodies = fetcher.mock.calls.filter(([url]) => url.endsWith("/translate")).map(([, init]) => JSON.parse(String(init!.body)));
    expect(bodies[1].history.map((h: { text: string }) => h.text)).toEqual(["저희는 토너나 크림, 에센스를 팔고 있습니다."]);
  });
});

describe("conversation order", () => {
  it("orders both sides by the server's save time, not each device's own timer", async () => {
    const { bySpokenOrder } = await import("@/features/translation/segment-order");
    // Real case 2026-12-01: the buyer's question was saved first but had a smaller offset on a later-started timer.
    const rows = [
      { id: "answer", createdAt: "2026-12-01T12:28:48Z", offsetMs: 303960 },
      { id: "question", createdAt: "2026-12-01T12:28:22Z", offsetMs: 168177 },
      { id: "perfect", createdAt: "2026-12-01T12:29:10Z", offsetMs: 216864 },
    ];
    expect(rows.sort(bySpokenOrder).map((r) => r.id)).toEqual(["question", "answer", "perfect"]);
  });
});
