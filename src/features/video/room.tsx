"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Captions, CaptionsOff, Languages, Mic, MicOff, MonitorUp, PhoneOff, Send, Video, VideoOff, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useMutate, useOp, useSession, useTx } from "@/components/providers/app-providers";
import { Badge, Card, Input, Select, Textarea } from "@/components/ui/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlay";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingRows, useFmt, RoleName } from "@/components/shared";
import { ConsentCard } from "@/features/meetings/meeting-detail";
import { TermsPanel } from "@/features/meetings/post-meeting";
import type { Locale, Meeting, Role, TranscriptSegment, TranslationIssue } from "@/types/domain";
import type { RoomParticipant, VideoConferenceProvider, VideoState } from "./types";
import { DemoVideoProvider } from "./demo-provider";
import { LiveKitVideoProvider } from "./livekit-provider";
import type { FinalSegment, LiveCaption, SpeakerActivity, TranslationProvider, TranslationState } from "@/features/translation/provider-types";
import { DemoScenarioTranslationProvider } from "@/features/translation/demo-provider";
import { scenarioFor } from "@/lib/demo/scenario";
import { OpenAIRealtimeTranslationProvider } from "@/features/translation/openai-provider";
import { bySpokenOrder } from "@/features/translation/segment-order";
import { SpecialistInterpretingProvider } from "@/features/translation/specialist-provider";
import { interpretationDebug } from "./interpretation-debug";
import { LevelBar, useAudioLevel, useSilentFor } from "./use-audio-level";
import { cn } from "@/lib/utils";

const langOf = (r: Role): Locale => (r === "BUYER" ? "en" : "ko");

export function MeetingRoomView({ id }: { id: string }) {
  const tx = useTx();
  const { actor } = useSession();
  const q = useOp("meetings.get", { id });
  const [stage, setStage] = React.useState<"prejoin" | "room">("prejoin");
  const [devices, setDevices] = React.useState<{ mic?: string; cam?: string; micOn: boolean; camOn: boolean }>({ micOn: true, camOn: true });
  if (q.isLoading) return <LoadingRows />;
  if (!q.data) return <ErrorState error={q.error} />;
  const m = q.data;
  if (actor!.role === "ADMIN") return <ErrorState error={{ message: tx({ ko: "관리자는 미팅에 입장할 수 없습니다.", en: "Admins cannot join meetings." }) }} />;
  if (!["SCHEDULED", "IN_PROGRESS"].includes(m.status)) {
    return <Card className="p-6 text-sm">{tx({ ko: "일정이 확정된 미팅만 입장할 수 있습니다.", en: "Only scheduled meetings can be joined." })} <Link className="text-accent hover:underline" href={`/app/meetings/${m.id}`}>{tx({ ko: "미팅 상세로", en: "Back to meeting" })}</Link></Card>;
  }
  return stage === "prejoin"
    ? <PreJoin meeting={m} onJoin={(d) => { setDevices(d); setStage("room"); }} />
    : <InRoom meeting={m} devices={devices} />;
}

function PreJoin({ meeting, onJoin }: { meeting: Meeting; onJoin: (d: { mic?: string; cam?: string; micOn: boolean; camOn: boolean }) => void }) {
  const tx = useTx();
  const { actor, config } = useSession();
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [stream, setStream] = React.useState<MediaStream | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  const [mics, setMics] = React.useState<MediaDeviceInfo[]>([]);
  const [cams, setCams] = React.useState<MediaDeviceInfo[]>([]);
  const [sel, setSel] = React.useState<{ mic?: string; cam?: string; micOn: boolean; camOn: boolean }>({ micOn: true, camOn: true });
  const start = useMutate("meetings.act", { silent: true });
  const micLevel = useAudioLevel(stream?.getAudioTracks()[0] ?? null);
  const micSilent = useSilentFor(micLevel, !!stream && sel.micOn, 6000, stream?.getAudioTracks()[0]);
  // Chrome lists the computer's current default as "Default - <name>": show that name on our default option.
  const defaultMicName = mics.find((d) => d.deviceId === "default")?.label.replace(/^(Default|기본값)\s*-\s*/i, "");

  React.useEffect(() => {
    let s: MediaStream | null = null;
    let cancelled = false;
    (async () => {
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: sel.cam ? { deviceId: { exact: sel.cam } } : true, audio: sel.mic ? { deviceId: { exact: sel.mic } } : true });
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        setStream(s); setErr(null);
        const list = await navigator.mediaDevices.enumerateDevices();
        setMics(list.filter((d) => d.kind === "audioinput")); setCams(list.filter((d) => d.kind === "videoinput"));
      } catch (e) { setErr((e as Error).message || "Camera/mic unavailable"); }
    })();
    return () => { cancelled = true; s?.getTracks().forEach((t) => t.stop()); };
  }, [sel.cam, sel.mic]);

  React.useEffect(() => { if (videoRef.current) videoRef.current.srcObject = stream; }, [stream]);
  React.useEffect(() => { stream?.getVideoTracks().forEach((t) => (t.enabled = sel.camOn)); stream?.getAudioTracks().forEach((t) => (t.enabled = sel.micOn)); }, [stream, sel.camOn, sel.micOn]);

  const join = async () => {
    stream?.getTracks().forEach((t) => t.stop());
    try { await start.mutateAsync({ id: meeting.id, action: "start" }); }
    catch (e) { toast.error((e as Error).message); return; }
    onJoin(sel);
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <h1 className="mb-3 text-xl font-semibold">{tx({ ko: "입장 전 카메라·마이크 확인", en: "Check camera & microphone" })}</h1>
        <div className="relative aspect-video overflow-hidden rounded-lg bg-absolute" data-testid="camera-preview">
          <video ref={videoRef} autoPlay playsInline muted className={cn("size-full -scale-x-100 object-cover", !sel.camOn && "invisible")} />
          {(!stream || !sel.camOn) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-white/85">
              {err ? (
                <>
                  <p className="text-[15px] font-medium">{tx({ ko: "카메라·마이크를 쓸 수 없습니다", en: "Camera and microphone are blocked" })}</p>
                  <p className="max-w-md text-sm text-white/70">{tx({ ko: "주소창 왼쪽의 자물쇠(또는 설정) 아이콘을 누르고 카메라와 마이크를 '허용'으로 바꾼 뒤 새로고침해 주세요. 다른 프로그램(줌 등)이 카메라를 쓰고 있으면 꺼 주세요.", en: "Click the lock (or settings) icon left of the address bar, set Camera and Microphone to Allow, then reload. Close other apps (e.g. Zoom) using the camera." })}</p>
                  <p className="text-xs text-white/40">{err}</p>
                </>
              ) : <p className="text-sm text-white/70">{tx({ ko: "카메라 꺼짐", en: "Camera off" })}</p>}
            </div>
          )}
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
            <Button size="icon" variant={sel.micOn ? "secondary" : "destructive"} onClick={() => setSel({ ...sel, micOn: !sel.micOn })} aria-label="mic">{sel.micOn ? <Mic /> : <MicOff />}</Button>
            <Button size="icon" variant={sel.camOn ? "secondary" : "destructive"} onClick={() => setSel({ ...sel, camOn: !sel.camOn })} aria-label="camera">{sel.camOn ? <Video /> : <VideoOff />}</Button>
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Select aria-label="microphone" value={sel.mic ?? ""} onChange={(e) => setSel({ ...sel, mic: e.target.value || undefined })}><option value="">{tx({ ko: "기본 마이크", en: "Default microphone" })}{defaultMicName ? ` (${defaultMicName})` : ""}</option>{mics.filter((d) => d.deviceId !== "default").map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || d.deviceId.slice(0, 8)}</option>)}</Select>
          <Select aria-label="camera device" value={sel.cam ?? ""} onChange={(e) => setSel({ ...sel, cam: e.target.value || undefined })}><option value="">{tx({ ko: "기본 카메라", en: "Default camera" })}</option>{cams.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || d.deviceId.slice(0, 8)}</option>)}</Select>
        </div>
        <div className="mt-3 flex items-center gap-3 text-sm" data-testid="mic-check">
          <Mic className="size-4 shrink-0 text-muted-foreground" />
          <LevelBar level={sel.micOn ? micLevel : 0} className="block h-2 w-40 overflow-hidden rounded-full bg-muted" />
          <span className="text-muted-foreground">{tx({ ko: "말해 보세요. 막대가 움직이면 상대에게 들립니다.", en: "Say something. If the bar moves, the other side can hear you.", ja: "話してみてください。バーが動けば相手に聞こえます。" })}</span>
        </div>
        {micSilent && (
          <p role="alert" className="mt-2 rounded-md bg-warning-soft p-2 text-sm text-warning" data-testid="mic-silent">
            {tx({ ko: "이 마이크에서 소리가 들어오지 않습니다. 말하면서 위의 마이크 목록에서 실제로 쓰는 마이크(예: 외부 마이크·헤드셋 이름)를 골라 보세요.", en: "No sound from this microphone. Keep talking and pick the microphone you actually use (e.g. your headset) from the list above.", ja: "このマイクから音が入っていません。話しながら、上のリストから実際に使うマイク（ヘッドセット名など）を選んでください。" })}
          </p>
        )}
        {config.mode === "demo" && <p className="mt-3 rounded-md border border-warning/40 bg-warning-soft p-2 text-xs text-warning" data-demo-mark>{tx({ ko: "DEMO: 카메라·마이크는 이 기기에서 미리보기로만 사용되며 어디에도 전송되지 않습니다. 상대방은 시뮬레이션입니다.", en: "In the trial, your camera and microphone stay on this device and nothing is sent. The other participant is simulated." })}</p>}
      </div>
      <div className="space-y-4">
        <ConsentCard m={meeting} myRole={actor!.role} />
        <Button className="w-full" size="lg" onClick={join} disabled={start.isPending} data-testid="enter-room">{tx({ ko: "미팅 입장", en: "Join meeting" })}</Button>
      </div>
    </div>
  );
}

const TSTATE_TONE: Record<TranslationState, "success" | "warning" | "danger" | "outline" | "primary"> = {
  CONNECTING: "warning", CONNECTED: "success", TRANSLATING: "primary", DELAYED: "warning", RECONNECTING: "warning", DISCONNECTED: "outline", ERROR: "danger", DISABLED: "outline",
};
const VIDEO_STATE_LABEL = {
  IDLE: { ko: "연결 대기", en: "Waiting to connect" },
  CONNECTING: { ko: "연결 중", en: "Connecting" },
  CONNECTED: { ko: "연결됨", en: "Connected" },
  LOCAL_ONLY: { ko: "체험 · 이 기기에서만 미리보기", en: "Trial · preview on this device only" },
  RECONNECTING: { ko: "다시 연결 중", en: "Reconnecting" },
  DISCONNECTED: { ko: "연결 끊김", en: "Disconnected" },
  ERROR: { ko: "연결 오류", en: "Connection error" },
} satisfies Record<VideoState, { ko: string; en: string }>;
const TRANSLATION_STATE_LABEL = {
  CONNECTING: { ko: "통역 연결 중", en: "Connecting interpreter" },
  CONNECTED: { ko: "통역 준비됨", en: "Interpreter ready" },
  TRANSLATING: { ko: "통역 중", en: "Interpreting" },
  DELAYED: { ko: "통역 지연", en: "Interpretation delayed" },
  RECONNECTING: { ko: "통역 다시 연결 중", en: "Reconnecting interpreter" },
  DISCONNECTED: { ko: "통역 연결 끊김", en: "Interpreter disconnected" },
  ERROR: { ko: "통역 연결 오류", en: "Interpreter connection error" },
  DISABLED: { ko: "통역 꺼짐", en: "Interpreter off" },
} satisfies Record<TranslationState, { ko: string; en: string }>;

function InRoom({ meeting, devices }: { meeting: Meeting; devices: { mic?: string; cam?: string; micOn: boolean; camOn: boolean } }) {
  const tx = useTx();
  const f = useFmt();
  const router = useRouter();
  const qc = useQueryClient();
  const { actor, config, client } = useSession();
  const myRole = actor!.role as "EXPORTER" | "BUYER";
  const partnerRole: Role = myRole === "EXPORTER" ? "BUYER" : "EXPORTER";
  const myLang = langOf(myRole);
  const companies = useOp("companies.list");
  const buyers = useOp("buyers.list");
  const consents = useOp("consents.list", { meetingId: meeting.id }, { refetchInterval: 4000 });
  const complete = useMutate("meetings.act", { silent: true });
  const partnerName = myRole === "EXPORTER" ? buyers.data?.find((b) => b.id === meeting.buyerId)?.companyName : companies.data?.find((c) => c.id === meeting.companyId)?.brandName;
  const meetingCompany = companies.data?.find((c) => c.id === meeting.companyId);
  const firstProduct = useOp("products.list", { companyId: meeting.companyId }).data?.find((p) => meeting.productIds.includes(p.id));
  const scenarioNames = React.useMemo(() => meetingCompany && firstProduct ? {
    brand: meetingCompany.brandName, productKo: firstProduct.name, productEn: firstProduct.nameEn, ingredients: firstProduct.keyIngredients,
    moq: firstProduct.moq, unitPrice: firstProduct.unitPrice ?? null, currency: firstProduct.currency, leadTimeDays: firstProduct.leadTimeDays,
    certifications: [...meetingCompany.certifications, ...firstProduct.certifications],
  } : null, [meetingCompany, firstProduct]);
  const bothConsented = (consents.data ?? []).filter((c) => c.transcription).length >= 2;

  const [vState, setVState] = React.useState<{ s: VideoState; d?: string }>({ s: "IDLE" });
  const [participants, setParticipants] = React.useState<RoomParticipant[]>([]);
  const [mic, setMic] = React.useState(devices.micOn);
  const [cam, setCam] = React.useState(devices.camOn);
  const [sharing, setSharing] = React.useState(false);
  const [subs, setSubs] = React.useState(true);
  const [tOn, setTOn] = React.useState(false);
  const [tState, setTState] = React.useState<TranslationState>("DISABLED");
  // Specialist = cosmetics-vocabulary recognition + glossary-aware translation (accuracy first); realtime = fastest.
  const [tMode, setTMode] = React.useState<"specialist" | "realtime">("specialist");
  // The language I want to hear. Defaults to my role's language; either side may change it (e.g. a Korean-speaking buyer).
  const [listenLang, setListenLang] = React.useState<Locale>(myLang);
  const [caption, setCaption] = React.useState<LiveCaption | null>(null);
  // On-video subtitle: the piece of translation being spoken right now (two lines at most), kept on screen
  // until the next piece replaces it. The full text is in the side panel.
  const [overlay, setOverlay] = React.useState<{ speakerRole: Role; text: string } | null>(null);
  // "Speaking" / "Translating" under each person's video. Mine comes from the other side's interpreter.
  const [activity, setActivity] = React.useState<Partial<Record<Role, SpeakerActivity>>>({});
  const [segments, setSegments] = React.useState<{ seg: TranscriptSegment; issues: TranslationIssue[] }[]>([]);
  // Other person's own voice: full while there is no interpreter; muted when the interpreter turns on
  // (hearing both at once is confusing and the extra sound leaks into mics). The slider can bring it back.
  const [origVol, setOrigVol] = React.useState(1);
  const [transVol, setTransVol] = React.useState(1);
  const [elapsed, setElapsed] = React.useState(0);
  const videoP = React.useRef<VideoConferenceProvider | null>(null);
  const transP = React.useRef<TranslationProvider | null>(null);
  const origAudio = React.useRef<HTMLAudioElement>(null);
  /** The counterpart microphone track the interpreter is listening to right now. */
  const inputTrack = React.useRef<MediaStreamTrack | null>(null);
  /** Chat lines that arrived over the call (or that I just typed) before the stored list catches up. */
  const [liveChats, setLiveChats] = React.useState<LiveChat[]>([]);
  const [mics, setMics] = React.useState<MediaDeviceInfo[]>([]);
  const [micDevice, setMicDevice] = React.useState(devices.mic ?? "default");
  const transAudio = React.useRef<HTMLAudioElement>(null);
  const persistRef = React.useRef(true);
  const pendingSegments = React.useRef(new Set<Promise<void>>());

  // Video provider lifecycle
  React.useEffect(() => {
    const vp: VideoConferenceProvider = config.mode === "demo" ? new DemoVideoProvider({ name: tx({ ko: "상대방(시뮬레이션)", en: "Counterpart (simulated)" }), role: partnerRole }) : new LiveKitVideoProvider();
    videoP.current = vp;
    const offs = [
      vp.on("state", (s, d) => setVState({ s, d })),
      vp.on("participants", setParticipants),
      vp.on("data", (msg) => {
        if (msg.type === "echo-ref") { transP.current?.addEchoReference?.(msg.text); return; }
        if (msg.type === "activity") { if (msg.role === myRole) setActivity((a) => ({ ...a, [msg.role]: msg.state })); return; }
        if (msg.type === "chat") { setLiveChats((prev) => prev.some((c) => c.id === msg.id) ? prev : [...prev, msg]); return; }
        if (msg.type === "chat-saved") { void qc.invalidateQueries({ queryKey: ["messages.list"] }); return; }
        if (msg.type === "segment") for (const k of ["transcripts.list", "issues.list", "terms.list"]) void qc.invalidateQueries({ queryKey: [k] });
      }),
    ];
    let active = true;
    vp.connect({ meetingId: meeting.id, role: myRole, name: actor!.name, micDeviceId: devices.mic, cameraDeviceId: devices.cam, micEnabled: devices.micOn, cameraEnabled: devices.camOn }).catch(() => {
      if (!active) return;
      setVState({ s: "ERROR" });
      toast.error(tx({ ko: "화상회의에 연결할 수 없습니다. 카메라와 마이크 설정을 확인하고 다시 입장해 주세요.", en: "Could not connect to the call. Check your camera and microphone settings, then rejoin." }));
    });
    return () => { active = false; offs.forEach((o) => o()); void vp.disconnect(); videoP.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    const started = meeting.startedAt ? new Date(meeting.startedAt).getTime() : Date.now();
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(t);
  }, [meeting.startedAt]);

  const remote = participants.find((p) => !p.isLocal);
  const local = participants.find((p) => p.isLocal);

  // Original remote audio (LIVE only) with its own volume.
  React.useEffect(() => {
    if (!origAudio.current) return;
    origAudio.current.srcObject = remote?.audioTrack ? new MediaStream([remote.audioTrack]) : null;
  }, [remote?.audioTrack]);
  React.useEffect(() => { if (origAudio.current) origAudio.current.volume = origVol; }, [origVol]);
  React.useEffect(() => {
    if (transAudio.current) transAudio.current.volume = transVol;
    if (transP.current instanceof DemoScenarioTranslationProvider) transP.current.ttsVolume = transVol;
  }, [transVol]);

  const startTranslation = React.useCallback(async () => {
    if (!bothConsented) { toast.error(tx({ ko: "양측이 음성 처리에 동의해야 통역을 시작할 수 있습니다.", en: "Both parties must consent before interpretation starts." })); return; }
    if (videoP.current?.kind === "LIVEKIT" && !remote?.audioTrack) {
      toast.error(tx({ ko: "상대방이 입장하고 마이크를 연결한 뒤 다시 눌러 주세요.", en: "Try again after the other person joins and connects their microphone." }));
      return;
    }
    setTOn(true);
    setOrigVol(0);
    // ?demoSpeed=4 plays the scripted scenario faster (presentations, E2E tests).
    const speed = Math.min(8, Math.max(0.5, Number(new URLSearchParams(window.location.search).get("demoSpeed")) || 1));
    const tp: TranslationProvider = config.mode === "demo" ? new DemoScenarioTranslationProvider(myLang, scenarioFor(scenarioNames), speed)
      : tMode === "specialist" ? new SpecialistInterpretingProvider() : new OpenAIRealtimeTranslationProvider();
    transP.current = tp;
    if (tp instanceof DemoScenarioTranslationProvider) tp.ttsVolume = transVol;
    if (config.mode === "demo") {
      const existing = await client.call("transcripts.list", { meetingId: meeting.id });
      persistRef.current = existing.length === 0;
      if (!persistRef.current) toast.message(tx({ ko: "이미 저장된 자막이 있어 이번 재생은 저장하지 않습니다.", en: "The transcript is already stored. This replay won't be saved." }));
    }
    if (transP.current !== tp) return;
    tp.on("state", setTState);
    tp.on("caption", (c) => setCaption(c));
    // The strip shows only the other side, in my language; my own words translated for them are not for me.
    tp.on("subtitle", (s) => { if (s.speakerRole !== myRole) setOverlay(s); });
    tp.on("activity", (role, a) => {
      setActivity((prev) => ({ ...prev, [role]: a }));
      // Tell the speaker their words are being heard / translated (LIVE: they only see it from us).
      if (config.mode === "live") void videoP.current?.sendData({ type: "activity", role, state: a }).catch(() => undefined);
    });
    tp.on("audio", (track) => { if (transAudio.current) { transAudio.current.srcObject = new MediaStream([track]); } });
    const saveSegment = async (s: FinalSegment) => {
      if (!persistRef.current) {
        setSegments((prev) => [...prev, { seg: { id: `local-${prev.length}`, meetingId: meeting.id, speakerRole: s.speakerRole, sourceLang: s.sourceLang, targetLang: s.sourceLang === "ko" ? "en" : "ko", sourceText: s.sourceText, translatedText: s.translatedText, offsetMs: s.offsetMs, createdAt: "", updatedAt: "" }, issues: [] }]);
        return;
      }
      try {
        const r = await client.call("transcripts.add", { meetingId: meeting.id, ...s });
        setSegments((prev) => [...prev, { seg: r.segment, issues: r.issues }]);
        if (r.issues.length) toast.warning(r.issues[0].message[myLang]);
        interpretationDebug("room", "transcript checked", { persisted: r.persisted, issues: r.issues.length });
        if (!r.persisted) return;
        void videoP.current?.sendData({ type: "segment", segmentId: r.segment.id }).catch(() => interpretationDebug("room", "transcript notification failed"));
        void client.call("terms.extract", { meetingId: meeting.id }).then(() => qc.invalidateQueries({ queryKey: ["terms.list"] })).catch(() => interpretationDebug("room", "term extraction failed"));
      } catch {
        toast.error(tx({ ko: "자막을 처리하지 못했습니다. 연결 상태를 확인해 주세요.", en: "Could not process the subtitles. Check your connection." }));
      }
    };
    tp.on("segment", (s) => {
      if (s.translatedText && s.translatedText !== s.sourceText) void videoP.current?.sendData({ type: "echo-ref", text: s.translatedText.slice(0, 600) }).catch(() => undefined);
      const pending = pendingSegments.current;
      const save = saveSegment(s);
      pending.add(save);
      void save.finally(() => pending.delete(save));
    });
    inputTrack.current = remote?.audioTrack ?? null;
    await tp.start({ meetingId: meeting.id, inputTrack: remote?.audioTrack ?? null, sourceLang: langOf(partnerRole), targetLang: config.mode === "demo" ? myLang : listenLang, speakerRole: partnerRole, clockBase: meeting.startedAt ? new Date(meeting.startedAt).getTime() : undefined });
  }, [bothConsented, config.mode, myLang, myRole, scenarioNames, listenLang, tMode, transVol, client, meeting.id, meeting.startedAt, remote?.audioTrack, partnerRole, qc, tx]);

  const stopTranslation = React.useCallback(async () => {
    const provider = transP.current;
    transP.current = null;
    inputTrack.current = null;
    await provider?.stop();
    if (transAudio.current) transAudio.current.srcObject = null;
    setTOn(false);
    setOrigVol(1);
    setTState("DISABLED");
    setCaption(null);
    setOverlay(null);
    setActivity({});
  }, []);
  React.useEffect(() => () => { void transP.current?.stop(); }, []);

  // LIVE: the interpreter turns itself on as soon as the other person's microphone is connected (both have
  // consented), once per visit. Turning it off afterwards is respected.
  const autoStarted = React.useRef(false);
  React.useEffect(() => {
    if (config.mode !== "live" || autoStarted.current || tOn || !bothConsented || !remote?.audioTrack) return;
    autoStarted.current = true;
    void startTranslation();
  }, [config.mode, tOn, bothConsented, remote?.audioTrack, startTranslation]);

  // The other person changed microphone (external mic plugged in, Bluetooth reconnect) or rejoined: their
  // voice now arrives on a NEW track. Re-attach the interpreter to it, otherwise it keeps listening to the
  // old, silent track and nobody hears anything (original voice is muted while interpreting).
  React.useEffect(() => {
    const t = remote?.audioTrack ?? null;
    if (config.mode !== "live" || !tOn || !t || !transP.current || inputTrack.current === t) return;
    inputTrack.current = t;
    interpretationDebug("room", "counterpart microphone changed; restarting interpreter");
    void (async () => { await stopTranslation(); await startTranslation(); })();
  }, [config.mode, tOn, remote?.audioTrack, startTranslation, stopTranslation]);

  // My microphones, refreshed when one is plugged in or out.
  React.useEffect(() => {
    if (config.mode !== "live" || !navigator.mediaDevices) return;
    const load = () => navigator.mediaDevices.enumerateDevices().then((l) => {
      setMics(l.filter((d) => d.kind === "audioinput" && d.deviceId));
      const active = videoP.current?.activeMic?.();
      if (active) setMicDevice(active);
    }).catch(() => undefined);
    void load();
    navigator.mediaDevices.addEventListener("devicechange", load);
    return () => navigator.mediaDevices.removeEventListener("devicechange", load);
  }, [config.mode, vState.s]);
  const myLevel = useAudioLevel(config.mode === "live" ? local?.audioTrack : null);
  const mySilent = useSilentFor(myLevel, config.mode === "live" && mic, 20000, local?.audioTrack);
  const chooseMic = async (id: string) => {
    setMicDevice(id);
    try { await videoP.current?.switchMic?.(id); } catch { toast.error(tx({ ko: "이 마이크를 쓸 수 없습니다. 다른 마이크를 골라 주세요.", en: "This microphone can't be used. Choose another one.", ja: "このマイクは使えません。別のマイクを選んでください。" })); }
  };

  const end = async () => {
    if (!window.confirm(tx({ ko: "미팅을 종료하고 완료 처리할까요?", en: "End the meeting and mark it completed?" }))) return;
    await stopTranslation();
    await Promise.all(pendingSegments.current);
    await videoP.current?.disconnect();
    try { await complete.mutateAsync({ id: meeting.id, action: "complete" }); } catch { /* already completed by other party */ }
    router.push(`/app/meetings/${meeting.id}`);
  };

  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  return (
    <div className="-mx-4 -my-6 flex min-h-[calc(100dvh-5.5rem)] flex-col bg-absolute text-white md:-mx-8 lg:h-[calc(100dvh-5.5rem)] lg:overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-4 py-2 text-xs">
        <span className="font-medium">{partnerName ?? "…"}</span>
        <Badge tone={vState.s === "CONNECTED" ? "success" : vState.s === "LOCAL_ONLY" ? "demo" : vState.s === "ERROR" ? "danger" : "warning"} data-testid="video-state" data-demo-mark={vState.s === "LOCAL_ONLY" ? "" : undefined}>{tx(VIDEO_STATE_LABEL[vState.s])}</Badge>
        <Badge tone={TSTATE_TONE[tState]} data-testid="translation-state"><Languages className="size-3" />AI {tx(TRANSLATION_STATE_LABEL[tState])}</Badge>
        {(tState === "ERROR" || tState === "DISCONNECTED") && <span>{tx({ ko: "통역을 껐다가 다시 켜 주세요.", en: "Turn the interpreter off and then on again." })}</span>}
        {config.mode === "demo" && tOn && <Badge tone="demo" data-demo-mark>{tx({ ko: "시나리오 재생(실제 음성 인식 아님)", en: "Scripted scenario (not real speech recognition)" })}</Badge>}
        <span className="ml-auto tabular-nums">{mmss}</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="relative flex min-h-[320px] flex-1 flex-col gap-2 p-3">
          <div className="grid flex-1 gap-2 md:grid-cols-2">
            <Tile p={remote} status={activity[partnerRole]} label={partnerName ?? ""} simulatedLabel={tx({ ko: "시뮬레이션 참가자 · 실제 영상 없음", en: "Simulated participant (no real video)" })} waiting={tx({ ko: "상대방 입장 대기 중…", en: "Waiting for the other party…" })} />
            <Tile p={local} status={activity[myRole]} label={`${actor!.name} (${tx({ ko: "나", en: "me" })})`} mirror />
          </div>
          {/* Subtitle strip under the videos (never over faces): two lines at most, stays until the next piece. */}
          {subs && (
            <div className="flex h-[3.6rem] shrink-0 items-center justify-center px-4" aria-live="polite">
              {overlay && (
                <p className="line-clamp-2 max-w-3xl text-center text-[17px] leading-snug font-medium" data-testid="live-caption">
                  <span className="mr-2 text-xs font-normal text-white/60"><RoleName role={overlay.speakerRole} /></span>{overlay.text}
                </p>
              )}
            </div>
          )}
        </div>
        <aside className="flex w-full min-h-0 flex-col border-t border-white/10 bg-card text-foreground lg:w-[400px] lg:border-l lg:border-t-0">
          <SidePanel meeting={meeting} segments={segments} caption={caption} myLang={myLang} liveChats={liveChats}
            onLocalChat={(c) => setLiveChats((prev) => [...prev, c])} onChatFailed={(id) => setLiveChats((prev) => prev.filter((c) => c.id !== id))}
            onChat={(msg) => videoP.current?.sendData(msg)} />
        </aside>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 border-t border-white/10 px-3 py-3">
        <Button size="icon" variant={mic ? "secondary" : "destructive"} aria-label="mic" aria-pressed={mic} onClick={async () => { await videoP.current?.setMicEnabled(!mic); setMic(!mic); }}>{mic ? <Mic /> : <MicOff />}</Button>
        {config.mode === "live" && <LevelBar level={mic ? myLevel : 0} className="block h-1.5 w-10 overflow-hidden rounded-full bg-white/15" />}
        {config.mode === "live" && mics.length > 1 && (
          <select aria-label={tx({ ko: "마이크 선택", en: "Microphone", ja: "マイクを選択" })} value={micDevice} onChange={(e) => void chooseMic(e.target.value)} className="h-9 max-w-[10rem] truncate rounded-md bg-white/10 px-2 text-[12px] text-white [&>option]:text-black" data-testid="room-mic-select">
            {mics.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.deviceId === "default" ? tx({ ko: "기본 마이크", en: "Default microphone" }) : d.label || tx({ ko: "마이크", en: "Microphone", ja: "マイク" })}</option>)}
          </select>
        )}
        <Button size="icon" variant={cam ? "secondary" : "destructive"} aria-label="camera" aria-pressed={cam} onClick={async () => { await videoP.current?.setCameraEnabled(!cam); setCam(!cam); }}>{cam ? <Video /> : <VideoOff />}</Button>
        <Button size="icon" variant={sharing ? "default" : "secondary"} aria-label="share screen" aria-pressed={sharing} onClick={async () => setSharing(!!(await videoP.current?.setScreenShare(!sharing)))}><MonitorUp /></Button>
        {config.mode === "live" && (
          <div className="flex items-center gap-1.5 rounded-md bg-white/10 px-2 py-1 text-[12px]">
            <select aria-label={tx({ ko: "통역 방식", en: "Interpreting mode" })} title={tx({ ko: "통역을 끈 상태에서 바꿀 수 있습니다", en: "Change while the interpreter is off" })} disabled={tOn} value={tMode} onChange={(e) => setTMode(e.target.value as "specialist" | "realtime")} className="rounded bg-transparent py-0.5 text-white disabled:opacity-60 [&>option]:text-black" data-testid="interp-mode">
              <option value="specialist">{tx({ ko: "화장품 전문 통역(정확도 우선)", en: "Cosmetics specialist (accuracy)" })}</option>
              <option value="realtime">{tx({ ko: "빠른 실시간 통역", en: "Fast realtime" })}</option>
            </select>
            <span aria-hidden className="text-white/40">·</span>
            <select aria-label={tx({ ko: "내가 들을 언어", en: "Language I hear" })} disabled={tOn} value={listenLang} onChange={(e) => setListenLang(e.target.value as Locale)} className="rounded bg-transparent py-0.5 text-white disabled:opacity-60 [&>option]:text-black" data-testid="listen-lang">
              <option value="ko">{tx({ ko: "한국어로 듣기", en: "Hear in Korean" })}</option>
              <option value="en">{tx({ ko: "영어로 듣기", en: "Hear in English" })}</option>
            </select>
          </div>
        )}
        <Button variant={tOn ? "default" : "secondary"} aria-pressed={tOn} onClick={() => void (tOn ? stopTranslation() : startTranslation())} data-testid="toggle-translation"><Languages />{tx({ ko: "AI 통역", en: "AI interpreter" })} {tOn ? "ON" : "OFF"}</Button>
        <Button size="icon" variant="secondary" aria-label="subtitles" aria-pressed={subs} onClick={() => setSubs(!subs)}>{subs ? <Captions /> : <CaptionsOff />}</Button>
        <div className="flex items-center gap-2 rounded-md bg-white/10 px-2 py-1 text-[11px]">
          <Volume2 className="size-4" />
          <label className="flex items-center gap-1">{tx({ ko: "원음", en: "Original" })}<input type="range" min={0} max={1} step={0.05} value={origVol} onChange={(e) => setOrigVol(Number(e.target.value))} aria-label="original volume" className="w-16" /></label>
          <label className="flex items-center gap-1">{tx({ ko: "번역음", en: "Translated" })}<input type="range" min={0} max={1} step={0.05} value={transVol} onChange={(e) => setTransVol(Number(e.target.value))} aria-label="translated volume" className="w-16" /></label>
          <button type="button" className="rounded bg-white/10 px-1.5 py-0.5" onClick={() => { const swap = origVol > transVol; setOrigVol(swap ? 0.1 : 1); setTransVol(swap ? 1 : 0.1); }}>{tx({ ko: "전환", en: "Swap" })}</button>
        </div>
        <Button variant="destructive" onClick={end} data-testid="end-meeting"><PhoneOff />{tx({ ko: "종료", en: "End" })}</Button>
      </div>
      <audio ref={origAudio} autoPlay />
      <audio ref={transAudio} autoPlay />
      {mySilent && <p role="alert" className="bg-warning-soft px-4 py-1.5 text-center text-sm text-warning" data-testid="room-mic-silent">{tx({ ko: "내 마이크에서 소리가 들어오지 않습니다. 아래 마이크 목록에서 실제로 쓰는 마이크를 골라 주세요.", en: "No sound from your microphone. Pick the microphone you actually use from the list below.", ja: "マイクから音が入っていません。下のリストから実際に使うマイクを選んでください。" })}</p>}
      {!bothConsented && <p className="bg-warning-soft px-4 py-1.5 text-center text-xs text-warning">{tx({ ko: "양측 동의 전에는 AI 통역·자막 저장이 비활성화됩니다. 일반 화상회의는 계속 사용할 수 있습니다.", en: "AI interpretation and transcripts stay off until both parties consent. The video call continues normally." })}</p>}
      <span className="sr-only">{f.tz}</span>
    </div>
  );
}

function Tile({ p, label, mirror, simulatedLabel, waiting, status }: { p?: RoomParticipant; label: string; mirror?: boolean; simulatedLabel?: string; waiting?: string; status?: SpeakerActivity }) {
  const tx = useTx();
  const ref = React.useRef<HTMLVideoElement>(null);
  const track = p?.screenTrack ?? p?.videoTrack ?? null;
  React.useEffect(() => { if (ref.current) ref.current.srcObject = track ? new MediaStream([track]) : null; }, [track]);
  return (
    <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-soft-black md:aspect-auto md:min-h-[240px]">
      {track && p?.cameraEnabled !== false ? <video ref={ref} autoPlay playsInline muted className={cn("size-full object-cover", mirror && !p?.screenTrack && "-scale-x-100")} /> : (
        <div className="flex flex-col items-center gap-2 text-white/70">
          <span className="flex size-16 items-center justify-center rounded-full bg-raised-black text-xl font-semibold">{label.slice(0, 1)}</span>
          {p?.simulated && <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] text-amber-200" data-demo-mark>{simulatedLabel}</span>}
          {!p && <span className="text-xs">{waiting}</span>}
        </div>
      )}
      <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded bg-black/60 px-2 py-0.5 text-xs">
        {p && !p.micEnabled && <MicOff className="size-3" />}{label}
        {status === "speaking" && <span className="flex items-center gap-1 text-emerald-300" data-testid="tile-speaking"><Mic className="size-3" />{tx({ ko: "말하는 중", en: "Speaking", ja: "話しています" })}</span>}
        {status === "translating" && <span className="flex items-center gap-1 text-silver" data-testid="tile-translating"><Languages className="size-3" />{tx({ ko: "번역 중…", en: "Translating…", ja: "翻訳中…" })}</span>}
      </span>
      {status === "speaking" && <span className="pointer-events-none absolute inset-0 rounded-lg ring-2 ring-emerald-400/80" aria-hidden />}
    </div>
  );
}

type LiveChat = { type: "chat"; id: string; senderRole: Role; senderName: string; body: string; at: string };

function SidePanel({ meeting, segments, caption, myLang, liveChats, onLocalChat, onChatFailed, onChat }: {
  meeting: Meeting; segments: { seg: TranscriptSegment; issues: TranslationIssue[] }[]; caption: LiveCaption | null; myLang: Locale;
  liveChats: LiveChat[]; onLocalChat: (c: LiveChat) => void; onChatFailed: (id: string) => void;
  onChat: (m: LiveChat | { type: "chat-saved"; id: string }) => void;
}) {
  const qc = useQueryClient();
  const tx = useTx();
  const { actor } = useSession();
  const stored = useOp("transcripts.list", { meetingId: meeting.id });
  const storedIssues = useOp("issues.list", { meetingId: meeting.id });
  const products = useOp("products.list", { companyId: meeting.companyId });
  const messages = useOp("messages.list", { meetingId: meeting.id }, { refetchInterval: 4000 });
  const send = useMutate("messages.send", { silent: false });
  // Stored messages first; a line typed or received over the call shows at once and is replaced by its
  // stored copy (with translation) when that arrives. Matched by sender + text, each stored line used once.
  const chatLines = React.useMemo(() => {
    const stored = messages.data ?? [];
    const used = new Set<string>();
    const pending = liveChats.filter((c) => {
      const hit = stored.find((m) => !used.has(m.id) && m.senderRole === c.senderRole && m.body === c.body);
      if (hit) { used.add(hit.id); return false; }
      return true;
    });
    return [...stored.map((m) => ({ id: m.id, senderRole: m.senderRole, senderName: m.senderName, body: m.body, translation: m.translation?.text ?? null, sending: false })),
      ...pending.map((c) => ({ id: c.id, senderRole: c.senderRole, senderName: c.senderName, body: c.body, translation: null, sending: c.senderRole === actor!.role }))];
  }, [messages.data, liveChats, actor]);
  const chatRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { const el = chatRef.current; if (el) el.scrollTop = el.scrollHeight; }, [chatLines.length]);
  const submitChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    const line: LiveChat = { type: "chat", id: crypto.randomUUID(), senderRole: actor!.role, senderName: actor!.name, body: text, at: new Date().toISOString() };
    onLocalChat(line);
    void Promise.resolve(onChat(line)).catch(() => undefined); // the other side sees it right away
    setBody("");
    send.mutate({ meetingId: meeting.id, body: text }, {
      onSuccess: async () => {
        await qc.invalidateQueries({ queryKey: ["messages.list"] });
        void Promise.resolve(onChat({ type: "chat-saved", id: line.id })).catch(() => undefined);
      },
      onError: () => { onChatFailed(line.id); setBody(text); },
    });
  };
  const [body, setBody] = React.useState("");
  const memoKey = `tradebridge.memo.${meeting.id}.${actor!.userId}`;
  const [memo, setMemo] = React.useState(() => (typeof window !== "undefined" ? window.localStorage.getItem(memoKey) ?? "" : ""));
  const scrollRef = React.useRef<HTMLDivElement>(null);
  // Merge stored (both sides, e.g. partner-posted in LIVE) and local session segments, dedup by id.
  const all = React.useMemo(() => {
    const map = new Map<string, { seg: TranscriptSegment; issues: TranslationIssue[] }>();
    for (const s of stored.data ?? []) map.set(s.id, { seg: s, issues: (storedIssues.data ?? []).filter((i) => i.segmentId === s.id) });
    for (const s of segments) map.set(s.seg.id, s);
    return [...map.values()].sort((a, b) => bySpokenOrder(a.seg, b.seg));
  }, [stored.data, storedIssues.data, segments]);
  React.useEffect(() => { const el = scrollRef.current; if (el) el.scrollTop = el.scrollHeight; }, [all.length, caption?.translated]);
  const issueCount = all.reduce((a, s) => a + s.issues.length, 0);
  const mp = (products.data ?? []).filter((p) => meeting.productIds.includes(p.id));
  void myLang;
  return (
    <Tabs defaultValue="subs" className="flex h-full max-h-[70vh] min-h-0 flex-col lg:max-h-none">
      <TabsList className="m-2 grid grid-cols-5 [&>button]:px-1 [&>button]:whitespace-nowrap">
        <TabsTrigger value="subs">{tx({ ko: "자막", en: "Subs" })}{issueCount > 0 && <Badge tone="danger" className="ml-1">{issueCount}</Badge>}</TabsTrigger>
        <TabsTrigger value="terms">{tx({ ko: "조건", en: "Terms" })}</TabsTrigger>
        <TabsTrigger value="docs">{tx({ ko: "자료", en: "Docs" })}</TabsTrigger>
        <TabsTrigger value="chat">{tx({ ko: "채팅", en: "Chat" })}</TabsTrigger>
        <TabsTrigger value="memo">{tx({ ko: "메모", en: "Notes" })}</TabsTrigger>
      </TabsList>
      <TabsContent ref={scrollRef} value="subs" className="mt-0 min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-3" data-testid="subtitle-panel">
        {all.length === 0 && !caption && <p className="p-4 text-center text-xs text-muted-foreground">{tx({ ko: "AI 통역을 켜면 원문과 번역 자막이 표시됩니다.", en: "Turn on the AI interpreter to see original and translated subtitles." })}</p>}
        {all.map((s) => <LiveBubble key={s.seg.id} seg={s.seg} issues={s.issues} mine={s.seg.speakerRole === actor!.role} />)}
        {caption && !caption.final && (
          <div className="mr-8 rounded-2xl rounded-tl-sm border border-dashed bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
            <p className="mb-0.5 text-[11px]"><RoleName role={caption.speakerRole} /> · {tx({ ko: "듣는 중", en: "Listening", ja: "聞き取り中" })}</p>
            <p className="line-clamp-2">{caption.source}</p>
          </div>
        )}
      </TabsContent>
      <TabsContent value="terms" className="mt-0 min-h-0 flex-1 overflow-y-auto px-3 pb-3"><TermsPanel meetingId={meeting.id} compact /></TabsContent>
      <TabsContent value="docs" className="mt-0 min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3 text-sm">
        {mp.map((p) => (
          <Card key={p.id} className="p-3">
            <p className="font-medium">{p.nameEn}</p>
            <p className="text-xs text-muted-foreground">{p.name} · {p.volume}</p>
            <dl className="mt-2 grid grid-cols-2 gap-1 text-xs">
              <dt className="text-muted-foreground">{tx({ ko: "공급가", en: "Price" })}</dt><dd>{p.unitPrice != null ? `${p.unitPrice} ${p.currency}` : tx({ ko: "협의", en: "On request" })}</dd>
              <dt className="text-muted-foreground">MOQ</dt><dd>{p.moq.toLocaleString()}</dd>
              <dt className="text-muted-foreground">{tx({ ko: "납기", en: "Lead time" })}</dt><dd>{p.leadTimeDays}d</dd>
              <dt className="text-muted-foreground">{tx({ ko: "인증", en: "Certs" })}</dt><dd>{p.certifications.join(", ") || "-"}</dd>
            </dl>
            <p className="mt-2 text-xs">{p.keyIngredients.join(", ")}</p>
            {p.documents.map((d) => <a key={d.name} href={d.url} download={d.name} className="mt-1 block text-xs text-accent hover:underline">{d.name}</a>)}
          </Card>
        ))}
        {mp.length === 0 && <p className="text-xs text-muted-foreground">-</p>}
      </TabsContent>
      <TabsContent value="chat" className="mt-0 flex min-h-0 flex-1 flex-col px-3 pb-3">
        <div ref={chatRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto" data-testid="chat-list">
          {chatLines.map((m) => {
            const mine = m.senderRole === actor!.role;
            return (
              <div key={m.id} className={cn("max-w-[85%] rounded-md px-2.5 py-1.5 text-[15px]", mine ? "ml-auto bg-primary text-primary-foreground" : "bg-muted")} data-testid="chat-line">
                <p className="text-[11px] opacity-70">{mine ? tx({ ko: "나", en: "You", ja: "自分" }) : myLang !== "ko" && /[가-힣]/.test(m.senderName) ? <RoleName role={m.senderRole} /> : m.senderName}{m.sending && ` · ${tx({ ko: "보내는 중", en: "Sending", ja: "送信中" })}`}</p>
                {!mine && m.translation ? <>{m.translation}<p className="mt-0.5 text-[12px] opacity-70">{m.body}</p></> : m.body}
              </div>
            );
          })}
        </div>
        <form className="mt-2 flex gap-2" onSubmit={submitChat}>
          <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder={tx({ ko: "메시지 입력", en: "Message" })} aria-label="chat message" />
          <Button size="icon" type="submit" aria-label="send"><Send /></Button>
        </form>
      </TabsContent>
      <TabsContent value="memo" className="mt-0 flex-1 px-3 pb-3">
        <Textarea rows={12} value={memo} onChange={(e) => { setMemo(e.target.value); try { window.localStorage.setItem(memoKey, e.target.value); } catch { /* storage full */ } }} placeholder={tx({ ko: "나만 보는 미팅 메모(이 브라우저에만 저장)", en: "Private notes (saved in this browser only)" })} />
      </TabsContent>
    </Tabs>
  );
}

/**
 * One subtitle line in the side panel, as a chat bubble: the other person on the left, me on the right.
 * The text in MY language is the big line (their translation, or my own words); the other language is a
 * small line under it. Long lines are folded to four lines with "more".
 */
function LiveBubble({ seg, issues, mine }: { seg: TranscriptSegment; issues: TranslationIssue[]; mine: boolean }) {
  const tx = useTx();
  const [open, setOpen] = React.useState(false);
  const main = mine ? seg.sourceText : (seg.correctedText || seg.translatedText || seg.sourceText);
  const other = mine ? (seg.correctedText || seg.translatedText) : seg.sourceText;
  const long = main.length > 160;
  const live = issues.filter((i) => i.status !== "DISMISSED");
  const mmss = `${Math.floor(seg.offsetMs / 60000)}:${String(Math.floor(seg.offsetMs / 1000) % 60).padStart(2, "0")}`;
  return (
    <div className={cn("flex flex-col", mine ? "items-end pl-8" : "items-start pr-8")} data-testid="segment">
      <p className="mb-0.5 px-1 text-[11px] text-muted-foreground"><RoleName role={seg.speakerRole} /> · {mmss}</p>
      <div className={cn("max-w-full rounded-2xl px-3 py-2", mine ? "rounded-tr-sm bg-primary-soft" : "rounded-tl-sm bg-muted", live.length > 0 && "ring-1 ring-danger/50")}>
        <p className={cn("whitespace-pre-wrap text-[15px] leading-snug", !open && long && "line-clamp-4")}>{main}</p>
        {other && other !== main && <p className={cn("mt-1 text-xs text-muted-foreground", !open && "line-clamp-1")}>{other}</p>}
        {(long || (other && other.length > 60)) && (
          <button type="button" onClick={() => setOpen(!open)} className="mt-1 text-xs font-medium text-primary">{open ? tx({ ko: "접기", en: "Less", ja: "閉じる" }) : tx({ ko: "더보기", en: "More", ja: "もっと見る" })}</button>
        )}
        {live.map((i) => (
          <p key={i.id} className="mt-1.5 rounded bg-danger-soft px-2 py-1 text-xs text-danger" data-testid="issue">
            <span className="block font-medium">{tx(i.message)}</span>
            <span className="block text-danger/80">{i.sourceValue} → {i.translatedValue}{i.suggestion ? ` (${tx({ ko: "제안", en: "Suggest", ja: "提案" })}: ${i.suggestion})` : ""}</span>
          </p>
        ))}
      </div>
    </div>
  );
}
