"use client";
import Link from "next/link";
import { track, type AnalyticsEvent } from "@/lib/analytics";

/** A link that records an analytics event when clicked (used from server-rendered pages). */
export function TrackLink({ event, props, onClick, ...rest }: React.ComponentProps<typeof Link> & { event: AnalyticsEvent; props?: Record<string, string> }) {
  return <Link {...rest} onClick={(e) => { track(event, props); onClick?.(e); }} />;
}
