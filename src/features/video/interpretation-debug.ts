/** Logs connection and timing metadata without capturing anything said in the meeting. */
export function interpretationDebug(component: string, event: string, metadata?: Record<string, string | number | boolean | null>) {
  if (new URLSearchParams(window.location.search).get("debugInterpretation") === "1") {
    console.info(`[TradeBridge ${component}] ${event}`, metadata ?? {});
  }
}
