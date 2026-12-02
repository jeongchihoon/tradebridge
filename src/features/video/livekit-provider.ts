"use client";
/**
 * LIVE video via LiveKit (1:1). The token is issued by /api/livekit/token only to approved
 * participants of the meeting. VERIFICATION: requires LIVEKIT_* credentials (not verified without keys).
 */
import { ConnectionState, Room, RoomEvent, Track, type Participant, type RemoteParticipant } from "livekit-client";
import type { Role } from "@/types/domain";
import { Emitter, type ConnectOptions, type RoomDataMessage, type RoomParticipant, type VideoConferenceProvider, type VideoEvents } from "./types";
import { interpretationDebug } from "./interpretation-debug";

export class LiveKitVideoProvider implements VideoConferenceProvider {
  readonly kind = "LIVEKIT" as const;
  private ev = new Emitter<VideoEvents>();
  private room: Room | null = null;
  private encoder = new TextEncoder();
  private decoder = new TextDecoder();
  private tokenRequest = new AbortController();

  on<K extends keyof VideoEvents>(e: K, cb: VideoEvents[K]) { return this.ev.on(e, cb); }

  async connect(o: ConnectOptions) {
    this.ev.emit("state", "CONNECTING");
    const signal = this.tokenRequest.signal;
    const res = await fetch("/api/livekit/token", { signal, method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ meetingId: o.meetingId }) });
    interpretationDebug("video", "room token request", { status: res.status });
    const json = await res.json().catch(() => null);
    if (signal.aborted) return;
    if (!res.ok) { this.ev.emit("state", "ERROR", json?.error?.message ?? `LiveKit token failed (${res.status})`); throw new Error(json?.error?.message ?? "LiveKit token failed"); }
    // Tile renders the subscribed MediaStreamTrack directly. LiveKit adaptiveStream needs
    // RemoteVideoTrack.attach(element) to observe the rendered size; without that observer
    // it can keep the remote face on a low-resolution layer. Keep the direct track path crisp.
    const room = new Room({ adaptiveStream: false, dynacast: true, audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.room = room;
    room
      .on(RoomEvent.ConnectionStateChanged, (s) => {
        interpretationDebug("video", "room state", { state: s });
        this.ev.emit("state", s === ConnectionState.Connected ? "CONNECTED" : s === ConnectionState.Reconnecting || s === ConnectionState.SignalReconnecting ? "RECONNECTING" : s === ConnectionState.Disconnected ? "DISCONNECTED" : "CONNECTING");
      })
      .on(RoomEvent.TrackSubscribed, (track) => {
        interpretationDebug("video", "remote track subscribed", { kind: track.kind, source: track.source });
        this.emitParticipants();
      })
      .on(RoomEvent.TrackUnsubscribed, () => this.emitParticipants())
      .on(RoomEvent.TrackMuted, () => this.emitParticipants())
      .on(RoomEvent.TrackUnmuted, () => this.emitParticipants())
      .on(RoomEvent.LocalTrackPublished, () => this.emitParticipants())
      .on(RoomEvent.LocalTrackUnpublished, () => this.emitParticipants())
      .on(RoomEvent.ParticipantConnected, () => this.emitParticipants())
      .on(RoomEvent.ParticipantDisconnected, () => this.emitParticipants())
      // A microphone was plugged in or out. If the one in use disappeared (USB / Bluetooth unplugged),
      // fall back to the computer's default so the other side keeps hearing us.
      .on(RoomEvent.MediaDevicesChanged, () => { void this.followMicDevice(); })
      .on(RoomEvent.DataReceived, (payload: Uint8Array) => {
        try { this.ev.emit("data", JSON.parse(this.decoder.decode(payload)) as RoomDataMessage); } catch { /* ignore malformed */ }
      });
    await room.connect(json.url, json.token);
    if (signal.aborted) return;
    await room.localParticipant.setMicrophoneEnabled(o.micEnabled, o.micDeviceId ? { deviceId: o.micDeviceId } : undefined);
    if (signal.aborted) return;
    await room.localParticipant.setCameraEnabled(o.cameraEnabled, o.cameraDeviceId ? { deviceId: o.cameraDeviceId } : undefined);
    this.emitParticipants();
  }

  async disconnect() {
    this.tokenRequest.abort();
    await this.room?.disconnect(true);
    this.room?.removeAllListeners();
    this.room = null;
    this.ev.emit("state", "DISCONNECTED");
    this.ev.clear();
  }

  async switchMic(deviceId: string) {
    await this.room?.switchActiveDevice("audioinput", deviceId);
    this.emitParticipants();
  }
  activeMic() { return this.room?.getActiveDevice("audioinput"); }
  private async followMicDevice() {
    const room = this.room;
    if (!room) return;
    const active = room.getActiveDevice("audioinput");
    const mics = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput");
    interpretationDebug("video", "microphones changed", { count: mics.length });
    if (active && active !== "default" && !mics.some((d) => d.deviceId === active)) await this.switchMic("default").catch(() => undefined);
    else this.emitParticipants();
  }

  async setMicEnabled(on: boolean) { await this.room?.localParticipant.setMicrophoneEnabled(on); this.emitParticipants(); }
  async setCameraEnabled(on: boolean) { await this.room?.localParticipant.setCameraEnabled(on); this.emitParticipants(); }
  async setScreenShare(on: boolean) {
    try { await this.room?.localParticipant.setScreenShareEnabled(on); this.emitParticipants(); return on; } catch { return false; }
  }
  async sendData(msg: RoomDataMessage) {
    await this.room?.localParticipant.publishData(this.encoder.encode(JSON.stringify(msg)), { reliable: true });
  }

  private toParticipant(p: Participant, isLocal: boolean): RoomParticipant {
    const track = (s: Track.Source) => p.getTrackPublication(s)?.track?.mediaStreamTrack ?? null;
    const muted = (s: Track.Source) => p.getTrackPublication(s)?.isMuted ?? true;
    let role: Role | null = null;
    try { role = (JSON.parse(p.metadata || "{}") as { role?: Role }).role ?? null; } catch { role = null; }
    return {
      identity: p.identity, name: p.name || p.identity, role, isLocal, simulated: false,
      videoTrack: track(Track.Source.Camera), screenTrack: track(Track.Source.ScreenShare),
      audioTrack: track(Track.Source.Microphone),
      micEnabled: !muted(Track.Source.Microphone), cameraEnabled: !muted(Track.Source.Camera),
    };
  }
  private emitParticipants() {
    if (!this.room) return;
    const remotes = [...this.room.remoteParticipants.values()] as RemoteParticipant[];
    this.ev.emit("participants", [this.toParticipant(this.room.localParticipant, true), ...remotes.map((r) => this.toParticipant(r, false))]);
  }
}
