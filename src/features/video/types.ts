/**
 * VideoConferenceProvider: DEMO (local camera preview + simulated counterpart) or LIVEKIT (real 1:1 WebRTC).
 * Original audio tracks are kept per participant so the translation layer can take ONLY the
 * counterpart's original microphone track as input (never translated audio, never our own mic).
 */
import type { Role } from "@/types/domain";

export type VideoState = "IDLE" | "CONNECTING" | "CONNECTED" | "LOCAL_ONLY" | "RECONNECTING" | "DISCONNECTED" | "ERROR";

export interface RoomParticipant {
  identity: string;
  name: string;
  role: Role | null;
  isLocal: boolean;
  simulated: boolean;
  videoTrack: MediaStreamTrack | null;
  screenTrack: MediaStreamTrack | null;
  /** ORIGINAL microphone audio (never a translated track). */
  audioTrack: MediaStreamTrack | null;
  micEnabled: boolean;
  cameraEnabled: boolean;
}

export type RoomDataMessage =
  | { type: "chat"; id: string; senderRole: Role; senderName: string; body: string; at: string }
  /** The chat message above is now stored (with its translation): refetch the list. */
  | { type: "chat-saved"; id: string }
  | { type: "segment"; segmentId: string }
  | { type: "translation-state"; role: Role; state: string }
  /** Text my device played (translation) or recognized from the other mic; the other side ignores it if it comes back. */
  | { type: "echo-ref"; text: string }
  /** The other side's interpreter is hearing me speak / translating what I said (shown under my own video). */
  | { type: "activity"; role: Role; state: "idle" | "speaking" | "translating" };

export interface VideoEvents {
  state: (s: VideoState, detail?: string) => void;
  participants: (p: RoomParticipant[]) => void;
  data: (msg: RoomDataMessage) => void;
}

export interface ConnectOptions {
  meetingId: string;
  role: Role;
  name: string;
  micDeviceId?: string;
  cameraDeviceId?: string;
  micEnabled: boolean;
  cameraEnabled: boolean;
}

export interface VideoConferenceProvider {
  readonly kind: "DEMO_LOCAL" | "LIVEKIT";
  connect(opts: ConnectOptions): Promise<void>;
  disconnect(): Promise<void>;
  setMicEnabled(on: boolean): Promise<void>;
  setCameraEnabled(on: boolean): Promise<void>;
  setScreenShare(on: boolean): Promise<boolean>;
  sendData(msg: RoomDataMessage): Promise<void>;
  /** Switch the microphone in the call without leaving (LIVE). */
  switchMic?(deviceId: string): Promise<void>;
  /** Microphone in use right now ("default" = the computer's current default). */
  activeMic?(): string | undefined;
  on<K extends keyof VideoEvents>(event: K, cb: VideoEvents[K]): () => void;
}

export class Emitter<E extends { [K in keyof E]: (...args: never[]) => void }> {
  private handlers: { [K in keyof E]?: Set<E[K]> } = {};
  on<K extends keyof E>(event: K, cb: E[K]) {
    (this.handlers[event] ??= new Set()).add(cb);
    return () => { this.handlers[event]?.delete(cb); };
  }
  emit<K extends keyof E>(event: K, ...args: Parameters<E[K]>) {
    this.handlers[event]?.forEach((h) => (h as (...a: Parameters<E[K]>) => void)(...args));
  }
  clear() { this.handlers = {}; }
}
