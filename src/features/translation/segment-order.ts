/**
 * Conversation order for saved subtitle lines. Each side's lines are saved by the OTHER person's device, and
 * the two devices' own timers start at different moments, so their offsets cannot be compared. The server's
 * save time (createdAt) is one clock for both sides; offset only breaks ties or orders unsaved local lines.
 */
export function bySpokenOrder(a: { createdAt?: string; offsetMs: number }, b: { createdAt?: string; offsetMs: number }): number {
  if (a.createdAt && b.createdAt && a.createdAt !== b.createdAt) return a.createdAt.localeCompare(b.createdAt);
  return a.offsetMs - b.offsetMs;
}
