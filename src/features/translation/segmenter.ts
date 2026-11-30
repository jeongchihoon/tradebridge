export const SEGMENT_QUIET_MS = 1200;
const UNPAIRED_QUIET_MS = 5000;

/**
 * Turns streaming transcript deltas into final segments.
 * The realtime translation API streams `session.input_transcript.delta` and
 * `session.output_transcript.delta` without documented "done" events, so a segment is
 * finalized after `quietMs` without new deltas (heuristic, tunable).
 */
export class DeltaSegmenter {
  private source = "";
  private translated = "";
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Time the oldest untranslated input arrived; null when output has caught up. */
  private pendingSince: number | null = null;
  constructor(
    private onUpdate: (source: string, translated: string) => void,
    private onFinal: (source: string, translated: string) => void,
    private quietMs = SEGMENT_QUIET_MS,
    private now: () => number = () => Date.now(),
  ) {}
  input(delta: string) { this.source += delta; this.pendingSince ??= this.now(); this.bump(); }
  output(delta: string) { this.translated += delta; this.pendingSince = null; this.bump(); }
  /** ms since input arrived without any matching output (drives the DELAYED state). */
  lagMs() { return this.pendingSince == null ? 0 : this.now() - this.pendingSince; }
  flush() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const s = this.source.trim();
    const t = this.translated.trim();
    this.source = ""; this.translated = ""; this.pendingSince = null;
    if (s || t) this.onFinal(s, t);
  }
  dispose() { if (this.timer) clearTimeout(this.timer); this.timer = null; }
  private bump() {
    this.onUpdate(this.source, this.translated);
    if (this.timer) clearTimeout(this.timer);
    // The text streams can start at different times. Give a missing side more time to arrive.
    const paired = this.source.trim() && this.translated.trim();
    this.timer = setTimeout(() => this.flush(), paired ? this.quietMs : Math.max(this.quietMs, UNPAIRED_QUIET_MS));
  }
}
