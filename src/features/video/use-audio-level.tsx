"use client";
import * as React from "react";

/**
 * Live loudness (0..1) of a microphone track, sampled 5x a second. Used to show that the chosen microphone
 * really picks up sound: with "default microphone" the browser sometimes opens a silent device (a dock, a
 * webcam mic, a virtual device) while the person talks into an external mic, and nobody hears them.
 */
export function useAudioLevel(track: MediaStreamTrack | null | undefined) {
  const [level, setLevel] = React.useState(0);
  React.useEffect(() => {
    if (!track || track.kind !== "audio" || typeof AudioContext === "undefined") return;
    const ctx = new AudioContext();
    const src = ctx.createMediaStreamSource(new MediaStream([track]));
    const an = ctx.createAnalyser();
    an.fftSize = 1024;
    src.connect(an);
    const buf = new Float32Array(an.fftSize);
    const t = setInterval(() => {
      if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
      an.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      // RMS → rough 0..1 scale (normal speech ≈ 0.3–0.8 on a laptop mic).
      setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 8));
    }, 200);
    return () => { clearInterval(t); src.disconnect(); void ctx.close().catch(() => undefined); };
  }, [track]);
  return track ? level : 0;
}

/**
 * True when an enabled microphone has picked up NO sound at all for `ms` since it was opened. A working mic
 * catches at least some voice or room noise; a wrong/dead device stays silent. Once any sound arrives it never
 * warns again for that track (someone just listening quietly is not a problem).
 */
export function useSilentFor(level: number, active: boolean, ms: number, track: MediaStreamTrack | null | undefined) {
  const start = React.useRef(0);
  const heard = React.useRef(false);
  const [state, setState] = React.useState<{ track: MediaStreamTrack | null | undefined; silent: boolean }>({ track: null, silent: false });
  React.useEffect(() => { start.current = Date.now(); heard.current = false; }, [track, active]);
  React.useEffect(() => { if (level > 0.03) heard.current = true; }, [level]);
  // A dead mic reports the same 0 every time (no re-render), so check on a timer.
  React.useEffect(() => {
    if (!active || !track) return;
    const t = setInterval(() => setState({ track, silent: !heard.current && Date.now() - start.current >= ms }), 1000);
    return () => clearInterval(t);
  }, [active, ms, track]);
  return active && !!track && state.track === track && state.silent;
}

export function LevelBar({ level, className }: { level: number; className?: string }) {
  return (
    <span className={className} aria-hidden>
      <span className="block h-full rounded-full bg-emerald-400 transition-[width] duration-150" style={{ width: `${Math.round(level * 100)}%` }} />
    </span>
  );
}
