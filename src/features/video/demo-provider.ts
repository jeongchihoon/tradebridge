"use client";
/**
 * DEMO video: real local camera/mic preview via getUserMedia (if permitted) and a clearly
 * labelled SIMULATED counterpart tile. Nothing is sent over the network.
 */
import type { Role } from "@/types/domain";
import { Emitter, type ConnectOptions, type RoomDataMessage, type RoomParticipant, type VideoConferenceProvider, type VideoEvents } from "./types";

export class DemoVideoProvider implements VideoConferenceProvider {
  readonly kind = "DEMO_LOCAL" as const;
  private ev = new Emitter<VideoEvents>();
  private stream: MediaStream | null = null;
  private screen: MediaStream | null = null;
  private local: RoomParticipant | null = null;
  private remote: RoomParticipant | null = null;
  constructor(private counterpart: { name: string; role: Role }) {}

  on<K extends keyof VideoEvents>(e: K, cb: VideoEvents[K]) { return this.ev.on(e, cb); }

  async connect(o: ConnectOptions) {
    this.ev.emit("state", "CONNECTING");
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: o.cameraDeviceId ? { deviceId: { exact: o.cameraDeviceId } } : true,
        audio: o.micDeviceId ? { deviceId: { exact: o.micDeviceId }, echoCancellation: true } : { echoCancellation: true },
      });
    } catch {
      this.stream = null; // camera/mic denied or unavailable: continue without local media
    }
    const v = this.stream?.getVideoTracks()[0] ?? null;
    const a = this.stream?.getAudioTracks()[0] ?? null;
    if (v) v.enabled = o.cameraEnabled;
    if (a) a.enabled = o.micEnabled;
    this.local = { identity: `local-${o.role}`, name: o.name, role: o.role, isLocal: true, simulated: false, videoTrack: v, screenTrack: null, audioTrack: a, micEnabled: o.micEnabled && !!a, cameraEnabled: o.cameraEnabled && !!v };
    this.remote = { identity: "demo-counterpart", name: this.counterpart.name, role: this.counterpart.role, isLocal: false, simulated: true, videoTrack: null, screenTrack: null, audioTrack: null, micEnabled: true, cameraEnabled: false };
    this.emitParticipants();
    this.ev.emit("state", "LOCAL_ONLY", this.stream ? undefined : "no-media");
  }

  async disconnect() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.screen?.getTracks().forEach((t) => t.stop());
    this.stream = null; this.screen = null;
    this.ev.emit("state", "DISCONNECTED");
    this.ev.clear();
  }

  async setMicEnabled(on: boolean) { const t = this.stream?.getAudioTracks()[0]; if (t) t.enabled = on; if (this.local) this.local.micEnabled = on && !!t; this.emitParticipants(); }
  async setCameraEnabled(on: boolean) { const t = this.stream?.getVideoTracks()[0]; if (t) t.enabled = on; if (this.local) this.local.cameraEnabled = on && !!t; this.emitParticipants(); }

  async setScreenShare(on: boolean) {
    if (!on) { this.screen?.getTracks().forEach((t) => t.stop()); this.screen = null; if (this.local) this.local.screenTrack = null; this.emitParticipants(); return false; }
    try {
      this.screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = this.screen.getVideoTracks()[0];
      track.addEventListener("ended", () => { void this.setScreenShare(false); });
      if (this.local) this.local.screenTrack = track;
      this.emitParticipants();
      return true;
    } catch { return false; }
  }

  async sendData(msg: RoomDataMessage) { void msg; /* DEMO: chat is persisted via the local repository instead */ }

  private emitParticipants() { this.ev.emit("participants", [this.local, this.remote].filter(Boolean) as RoomParticipant[]); }
}
